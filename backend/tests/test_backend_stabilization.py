"""Threaded HTTP work and health probes, using isolated SQLite and synthetic inputs."""
import asyncio
import sqlite3
from threading import Event, get_ident

import httpx
import pytest

from app.main import app
from app.incident_storage import default_database_path
from test_incident_reporting import api, payload


@pytest.mark.parametrize("operation", ["photo", "storage", "status"])
def test_blocking_report_work_runs_off_event_loop_without_blocking_health(api, monkeypatch, operation):
    import app.simulation as module
    client, engine = api
    entered, release = Event(), Event()
    worker_threads = []
    target, name = (module, "sanitize_photo") if operation == "photo" else (engine.reports.storage, "create")
    method, path, body = "POST", "/monitoring/incidents", payload(engine)
    if operation == "status":
        identifier = client.post(path, json=body).json()["id"]
        target, name = engine.reports.storage, "append_event"
        method, path = "PATCH", f"{path}/{identifier}/status"
        body = {"status": "in_progress", "expected_status": "open"}
    original = getattr(target, name)

    def blocked(*args, **kwargs):
        worker_threads.append(get_ident())
        entered.set()
        if not release.wait(5):
            raise RuntimeError("Isolated blocking-work test timed out")
        return original(*args, **kwargs)

    monkeypatch.setattr(target, name, blocked)

    async def exercise():
        transport = httpx.ASGITransport(app=app, client=("127.0.0.1", 1))
        async with httpx.AsyncClient(transport=transport, base_url="http://isolated") as http:
            request = asyncio.create_task(http.request(method, path, json=body))
            try:
                assert await asyncio.to_thread(entered.wait, 2)
                assert not request.done()
                health = await asyncio.wait_for(http.get("/health"), 2)
                assert health.json() == {"status": "ok"}
                assert not request.done()
            finally:
                release.set()
            assert (await request).status_code == (201 if method == "POST" else 200)

    asyncio.run(exercise())
    assert worker_threads and all(identifier != get_ident() for identifier in worker_threads)


def test_worker_tick_is_not_executed_in_the_event_loop(api, monkeypatch):
    import app.simulation as module
    _, engine = api
    threads = []
    sleeps = []

    async def sleep(_seconds):
        if sleeps:
            raise asyncio.CancelledError()
        sleeps.append(True)

    monkeypatch.setattr(module, "get_simulation", lambda: engine)
    monkeypatch.setattr(module.asyncio, "sleep", sleep)
    monkeypatch.setattr(engine, "tick", lambda: threads.append(get_ident()))
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(module.simulation_worker())
    assert threads and threads[0] != get_ident()


@pytest.mark.parametrize("failure", [PermissionError, sqlite3.OperationalError])
def test_storage_failure_is_separate_from_process_and_demo_health(api, monkeypatch, failure):
    import app.incident_storage as module
    client, _ = api

    def unavailable(*args, **kwargs):
        raise failure("FAKE-private-path-or-driver-detail")

    with monkeypatch.context() as patch:
        patch.setattr(module.sqlite3, "connect", unavailable)
        assert client.get("/health").json() == {"status": "ok"}
        assert client.get("/monitoring/source-health").json() == {"status": "ok"}
        response = client.get("/monitoring/database-health")
        assert response.status_code == 503
        assert "FAKE-private" not in response.text
        assert str(default_database_path()) not in response.text
    assert client.get("/monitoring/database-health").json() == {"status": "ok"}


def test_health_checks_existing_file_and_lock_without_recreating_or_modifying_data(api, tmp_path):
    client, engine = api
    created = client.post("/monitoring/incidents", json=payload(engine)).json()
    original_path = engine.reports.storage.path
    missing = tmp_path / "missing.sqlite3"
    engine.reports.storage.path = missing
    try:
        assert client.get("/monitoring/database-health").status_code == 503
        assert not missing.exists()
        assert client.get("/monitoring/source-health").status_code == 200
    finally:
        engine.reports.storage.path = original_path
    with sqlite3.connect(original_path) as blocker:
        blocker.execute("BEGIN EXCLUSIVE")
        assert client.get("/monitoring/database-health").status_code == 503
        assert client.get("/health").status_code == 200
    assert client.get("/monitoring/database-health").status_code == 200
    assert client.get(f"/monitoring/incidents/{created['id']}").json() == created
    with sqlite3.connect(original_path) as db:
        assert db.execute("SELECT count(*) FROM reports").fetchone()[0] == 1
        assert db.execute("SELECT count(*) FROM events").fetchone()[0] == 1


def test_source_health_detects_invalid_source_and_remains_guarded(api, monkeypatch):
    client, engine = api
    with monkeypatch.context() as patch:
        snapshot = engine.snapshot()
        snapshot["residentials"] = []
        patch.setattr(engine, "snapshot", lambda: snapshot)
        assert client.get("/monitoring/source-health").status_code == 503
        assert client.get("/health").status_code == 200
    for source in ("disabled", "data_api"):
        monkeypatch.setenv("AQUASMART_DATA_SOURCE", source)
        assert client.get("/monitoring/source-health").status_code == 503


def test_health_rejects_unknown_schema_version(api):
    client, engine = api
    with sqlite3.connect(engine.reports.storage.path) as db:
        db.execute("PRAGMA user_version=99")
    try:
        assert client.get("/monitoring/database-health").status_code == 503
    finally:
        with sqlite3.connect(engine.reports.storage.path) as db:
            db.execute("PRAGMA user_version=2")


def test_local_cors_accepts_only_the_expected_idempotency_preflight(api):
    client, _ = api
    headers = {"Origin": "http://127.0.0.1:5173", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type,idempotency-key"}
    assert client.options("/monitoring/incidents", headers=headers).status_code == 200
    assert client.options("/monitoring/incidents", headers={**headers, "Origin": "https://example.org"}).status_code == 400
