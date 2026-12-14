"""Disk-backed restart, atomic failure and real isolated-process verification."""
import base64
from contextlib import contextmanager
import os
from pathlib import Path
import socket
import sqlite3
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import Request, build_opener, ProxyHandler
import json

from fastapi.testclient import TestClient
import pytest
from app.main import app
from app.simulation import get_simulation
from app.incident_storage import IncidentStorage, StorageUnavailable, default_database_path
from test_incident_reporting import photo_bytes


def command(overview):
    tank = overview["tanks"][0]
    return {"title": "Reporte persistente sintético", "description": "Ubicación y evidencia sintéticas para verificar el reinicio.",
            "category": "possible_leak", "sector_id": tank["sector_id"], "tank_id": tank["id"],
            "latitude": tank["latitude"], "longitude": tank["longitude"], "alert_id": overview["alerts"][0]["id"],
            "photo_base64": base64.b64encode(photo_bytes()).decode()}


def test_reload_restores_report_photo_and_seed_state_without_seed_duplication(monkeypatch):
    monkeypatch.setenv("AQUASMART_DATA_SOURCE", "local")
    with TestClient(app, client=("127.0.0.1", 1)) as client:
        original = client.get("/monitoring/overview").json()
        created = client.post("/monitoring/incidents", json=command(original)).json()
        identifier = created["id"]
        photo = client.get(f"/monitoring/incidents/{identifier}/photo").content
        assert client.patch(f"/monitoring/incidents/{identifier}/status", json={"status": "in_progress", "expected_status": "open"}).status_code == 200
        seed = next(item for item in original["incidents"] if item["status"] == "open")
        assert client.patch(f"/monitoring/incidents/{seed['id']}/status", json={"status": "in_progress", "expected_status": "open"}).status_code == 200
    for _ in range(2):
        get_simulation.cache_clear()
        with TestClient(app, client=("127.0.0.1", 1)) as client:
            recovered = client.get(f"/monitoring/incidents/{identifier}").json()
            assert recovered["status"] == "in_progress"
            assert [event["status"] for event in recovered["history"]] == ["open", "in_progress"]
            for field in ("latitude", "longitude", "category", "related_alert_id", "alert_context", "created_at"):
                assert recovered[field] == created[field]
            assert client.get(f"/monitoring/incidents/{identifier}/photo").content == photo
            assert client.get(f"/monitoring/incidents/{seed['id']}").json()["status"] == "in_progress"
            assert len(client.get("/monitoring/incidents").json()) == len(original["incidents"]) + 1
            assert client.post("/monitoring/simulation", json={"action": "reset"}).status_code == 200
            assert client.get(f"/monitoring/incidents/{identifier}").json()["status"] == "in_progress"
    with sqlite3.connect(default_database_path()) as db:
        assert db.execute("SELECT count(*) FROM reports").fetchone()[0] == 1


def test_failed_transactions_return_503_and_keep_committed_data(monkeypatch):
    monkeypatch.setenv("AQUASMART_DATA_SOURCE", "local")
    with TestClient(app, client=("127.0.0.1", 1)) as client:
        original = client.get("/monitoring/overview").json()
        path = default_database_path()
        with sqlite3.connect(path) as db:
            db.execute("CREATE TRIGGER fail_event BEFORE INSERT ON events BEGIN SELECT RAISE(ABORT,'FAKE-private-internal-detail'); END")
        rejected = client.post("/monitoring/incidents", json=command(original))
        assert rejected.status_code == 503 and "FAKE-private" not in rejected.text
        assert not get_simulation().reports.reports
        with sqlite3.connect(path) as db:
            assert db.execute("SELECT count(*) FROM reports").fetchone()[0] == 0
            db.execute("DROP TRIGGER fail_event")
        created = client.post("/monitoring/incidents", json=command(original)).json()
        with sqlite3.connect(path) as db:
            db.execute("CREATE TRIGGER fail_event BEFORE INSERT ON events BEGIN SELECT RAISE(ABORT,'FAKE-internal'); END")
        assert client.patch(f"/monitoring/incidents/{created['id']}/status", json={"status": "in_progress", "expected_status": "open"}).status_code == 503
        assert client.get(f"/monitoring/incidents/{created['id']}").json()["status"] == "open"
        reports, photos, changes = IncidentStorage().load()
        assert len(reports) == len(photos) == len(changes) == 1
        assert len(next(iter(changes.values()))) == 1


def test_database_lock_is_reported_without_losing_a_report(monkeypatch):
    monkeypatch.setenv("AQUASMART_DATA_SOURCE", "local")
    with TestClient(app, client=("127.0.0.1", 1)) as client:
        overview = client.get("/monitoring/overview").json()
        with sqlite3.connect(default_database_path()) as blocker:
            blocker.execute("BEGIN EXCLUSIVE")
            assert client.post("/monitoring/incidents", json=command(overview)).status_code == 503
        assert not get_simulation().reports.reports
        assert client.post("/monitoring/incidents", json=command(overview)).status_code == 201


def test_corrupt_missing_or_incompatible_database_never_falls_back_to_empty(tmp_path):
    path = tmp_path / "corrupt.sqlite3"
    path.write_bytes(b"SYNTHETIC-CORRUPTION")
    with pytest.raises(StorageUnavailable):
        IncidentStorage(path)
    assert path.read_bytes() == b"SYNTHETIC-CORRUPTION"
    valid = IncidentStorage(tmp_path / "valid.sqlite3")
    with sqlite3.connect(valid.path) as db:
        db.execute("PRAGMA user_version=99")
    with pytest.raises(StorageUnavailable):
        IncidentStorage(valid.path)
    missing = IncidentStorage(tmp_path / "missing.sqlite3")
    missing.path.unlink()
    with pytest.raises(StorageUnavailable):
        missing.load()
    assert not missing.path.exists()
    blocked_directory = tmp_path / "not-a-directory"
    blocked_directory.write_text("synthetic")
    with pytest.raises(StorageUnavailable):
        IncidentStorage(blocked_directory / "incidents.sqlite3")


@contextmanager
def isolated_server(directory, port):
    environment = os.environ.copy()
    environment.update(AQUASMART_DATA_SOURCE="local", AQUASMART_LOCAL_DATA_DIR=str(directory))
    backend = Path(__file__).resolve().parents[1]
    with (directory.parent / "isolated-server.log").open("a", encoding="utf-8") as log:
        process = subprocess.Popen([sys.executable, "-B", "-m", "uvicorn", "app.main:app", "--app-dir", str(backend), "--host", "127.0.0.1", "--port", str(port), "--workers", "1", "--no-access-log"],
                                   env=environment, stdout=log, stderr=subprocess.STDOUT)
        try:
            for _ in range(80):
                if process.poll() is not None:
                    pytest.fail("Isolated server exited; inspect its temporary log")
                try:
                    http(port, "/health")
                    break
                except (URLError, OSError):
                    time.sleep(.15)
            else:
                pytest.fail("Isolated server not ready")
            yield
        finally:
            if process.poll() is None:
                process.terminate()
                process.wait(timeout=10)


def http(port, path, payload=None, method=None, headers=None):
    opener = build_opener(ProxyHandler({}))
    request = Request(f"http://127.0.0.1:{port}{path}", data=json.dumps(payload).encode() if payload is not None else None,
                      headers={"Content-Type": "application/json", **(headers or {})}, method=method)
    with opener.open(request, timeout=3) as response:
        body = response.read()
        return body if path.endswith("/photo") else json.loads(body)


def test_real_process_restart_restores_photo_state_history_and_original_seed(tmp_path):
    # Bind an ephemeral loopback port; never stop or use the active demo on port 8000.
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    directory = tmp_path / ".aquasmart"
    with isolated_server(directory, port):
        original = http(port, "/monitoring/overview")
        http(port, "/monitoring/simulation", {"action": "start", "scenario": "low_level"})
        simulated = http(port, "/monitoring/overview")
        report = http(port, "/monitoring/incidents", command(simulated))
        identifier = report["id"]
        photo = http(port, f"/monitoring/incidents/{identifier}/photo")
        http(port, f"/monitoring/incidents/{identifier}/status", {"status": "in_progress", "expected_status": "open"}, "PATCH")
        http(port, f"/monitoring/incidents/{identifier}/status", {"status": "resolved", "expected_status": "in_progress"}, "PATCH")
        http(port, "/monitoring/simulation", {"action": "start", "scenario": "leak"})
    for _ in range(2):
        with isolated_server(directory, port):
            recovered = http(port, f"/monitoring/incidents/{identifier}")
            assert recovered["status"] == "resolved"
            assert [event["status"] for event in recovered["history"]] == ["open", "in_progress", "resolved"]
            for field in ("latitude", "longitude", "category", "related_alert_id", "alert_context"):
                assert recovered[field] == report[field]
            assert http(port, f"/monitoring/incidents/{identifier}/photo") == photo
            overview = http(port, "/monitoring/overview")
            assert overview["incident_storage"] == "sqlite"
            assert len(overview["incidents"]) == 4
            assert len({row["id"] for row in overview["incidents"]}) == 4
            assert len(overview["alerts"]) == 3
            assert report["related_alert_id"] not in {row["id"] for row in overview["alerts"]}
            assert http(port, "/monitoring/simulation")["tick_count"] == 0
            assert not http(port, "/monitoring/simulation")["running"]
            assert len(http(port, "/monitoring/sensors/40000000-0000-4000-8000-000000000011/readings?limit=200")["items"]) == 6
            http(port, "/monitoring/simulation", {"action": "reset"})
            assert http(port, f"/monitoring/incidents/{identifier}")["status"] == "resolved"
