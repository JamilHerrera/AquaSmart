"""Golden v1 fixtures: additive migration, rollback and concurrent initialization."""
import base64
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import sqlite3
from uuid import uuid4

import pytest

from app.demo_seed import load_demo_seed
from app.incident_reports import sanitize_photo
from app.incident_storage import IncidentStorage, StorageUnavailable
from app.schemas import Incident
from app.simulation import Simulation
from test_incident_reporting import photo_bytes


def legacy_database(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    seed = load_demo_seed()
    tank = seed["tanks"][0]
    identifier = uuid4()
    created = datetime(2026, 12, 10, tzinfo=timezone.utc)
    report = Incident(id=identifier, title="Reporte anterior sintético", description="Evidencia anterior a la migración aditiva.",
                      category="possible_leak", sector_id=tank["sector_id"], tank_id=tank["id"], latitude=tank["latitude"],
                      longitude=tank["longitude"], status="open", source="local_report", created_at=created,
                      updated_at=created, has_photo=True, related_alert_id=uuid4(), alert_context="Contexto sintético anterior")
    photo = sanitize_photo(base64.b64encode(photo_bytes()).decode())
    seed_incident = next(item for item in seed["incidents"] if item["status"] == "open")
    with sqlite3.connect(path) as db:
        db.execute("CREATE TABLE reports (id TEXT PRIMARY KEY, payload TEXT NOT NULL, photo BLOB CHECK(photo IS NULL OR length(photo)<=1048576))")
        db.execute("CREATE TABLE events (incident_id TEXT NOT NULL, sequence INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('open','in_progress','resolved')), created_at TEXT NOT NULL, PRIMARY KEY(incident_id, sequence))")
        db.execute("INSERT INTO reports VALUES(?,?,?)", (str(identifier), report.model_dump_json(), photo))
        db.executemany("INSERT INTO events VALUES(?,?,?,?)", [(str(identifier), 1, "open", created.isoformat()),
                       (str(identifier), 2, "in_progress", created.isoformat()), (str(seed_incident["id"]), 1, "in_progress", created.isoformat())])
        db.execute("PRAGMA user_version=1")
    return identifier, photo, seed_incident["id"]


def stored_rows(path):
    with sqlite3.connect(path) as db:
        return (db.execute("SELECT * FROM reports ORDER BY id").fetchall(),
                db.execute("SELECT * FROM events ORDER BY incident_id,sequence").fetchall())


def test_v1_migration_preserves_reports_photos_locations_context_and_seed_changes(tmp_path, monkeypatch):
    path = tmp_path / "legacy" / "incidents.sqlite3"
    identifier, photo, seed_id = legacy_database(path)
    before = stored_rows(path)
    monkeypatch.setenv("AQUASMART_LOCAL_DATA_DIR", str(path.parent))
    engine = Simulation()
    detail = engine.report_detail(identifier)
    assert detail["status"] == "in_progress" and len(detail["history"]) == 2
    assert engine.report_photo(identifier) == photo
    assert engine.report_detail(seed_id)["status"] == "in_progress"
    assert len(engine.snapshot()["incidents"]) == 4
    assert stored_rows(path) == before
    IncidentStorage(path)  # Already-v2 initialization is repeatable.
    with sqlite3.connect(path) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 2
        assert db.execute("SELECT count(*) FROM report_requests").fetchone()[0] == 0
    assert stored_rows(path) == before


def test_failed_migration_rolls_back_ddl_and_preserves_v1_data(tmp_path, monkeypatch):
    import app.incident_storage as module
    path = tmp_path / "legacy" / "incidents.sqlite3"
    legacy_database(path)
    before = stored_rows(path)
    connect = sqlite3.connect

    class FailingConnection(sqlite3.Connection):
        def execute(self, sql, *args, **kwargs):
            result = super().execute(sql, *args, **kwargs)
            if "CREATE TABLE report_requests" in sql:
                raise sqlite3.OperationalError("FAKE-private-migration-detail")
            return result

    with monkeypatch.context() as patch:
        patch.setattr(module.sqlite3, "connect", lambda *args, **kwargs: connect(*args, factory=FailingConnection, **kwargs))
        with pytest.raises(StorageUnavailable) as failure:
            IncidentStorage(path)
        assert "FAKE-private" not in str(failure.value)
    assert stored_rows(path) == before
    with sqlite3.connect(path) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 1
        assert db.execute("SELECT name FROM sqlite_master WHERE name='report_requests'").fetchone() is None


def test_concurrent_startup_applies_v2_once_without_rewriting_legacy_data(tmp_path):
    path = tmp_path / "legacy" / "incidents.sqlite3"
    legacy_database(path)
    before = stored_rows(path)
    with ThreadPoolExecutor(max_workers=4) as workers:
        results = list(workers.map(lambda _: IncidentStorage(path), range(4)))
    assert len(results) == 4 and stored_rows(path) == before
    with sqlite3.connect(path) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 2
        assert len(db.execute("SELECT name FROM sqlite_master WHERE name='report_requests'").fetchall()) == 1
