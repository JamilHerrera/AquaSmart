"""Durable idempotency with real SQLite, concurrent HTTP and process restart."""
import asyncio
from concurrent.futures import ThreadPoolExecutor
import socket
import sqlite3
from uuid import uuid4

import httpx
import pytest

from app.main import app
from app.incident_storage import IncidentStorage
from app.incident_reports import ReportCreate
from app.simulation import get_simulation
from test_incident_reporting import api, payload
from test_incident_persistence import command, http, isolated_server


def test_same_key_replays_report_photo_and_current_status_after_cache_reload(api):
    client, engine = api
    key = {"Idempotency-Key": str(uuid4())}
    body = payload(engine)
    created = client.post("/monitoring/incidents", json=body, headers=key)
    assert created.status_code == 201
    assert client.post("/monitoring/incidents", json=body, headers=key).json() == created.json()
    identifier = created.json()["id"]
    photo = client.get(f"/monitoring/incidents/{identifier}/photo").content
    client.patch(f"/monitoring/incidents/{identifier}/status", json={"status": "in_progress", "expected_status": "open"})
    get_simulation.cache_clear()
    replay = client.post("/monitoring/incidents", json=body, headers=key).json()
    assert replay["id"] == identifier and replay["status"] == "in_progress"
    assert len(replay["history"]) == 2
    assert client.get(f"/monitoring/incidents/{identifier}/photo").content == photo
    with sqlite3.connect(engine.reports.storage.path) as db:
        assert db.execute("SELECT count(*) FROM reports").fetchone()[0] == 1
        assert db.execute("SELECT count(*) FROM report_requests").fetchone()[0] == 1


@pytest.mark.parametrize("field,value", [("title", "Otro reporte sintético"), ("photo_base64", None)])
def test_same_key_with_different_content_is_a_safe_conflict(api, field, value):
    client, engine = api
    headers = {"Idempotency-Key": str(uuid4())}
    body = payload(engine)
    assert client.post("/monitoring/incidents", json=body, headers=headers).status_code == 201
    response = client.post("/monitoring/incidents", json={**body, field: value}, headers=headers)
    assert response.status_code == 409
    assert headers["Idempotency-Key"] not in response.text
    assert body["photo_base64"] not in response.text
    assert len(engine.reports.reports) == 1


def test_replay_survives_lost_alert_context_and_capacity_limit(api):
    client, engine = api
    engine.start("low_level")
    body = payload(engine, photo=False)
    body["alert_id"] = str(next(a for a in engine.snapshot()["alerts"] if a["closed_at"] is None)["id"])
    headers = {"Idempotency-Key": str(uuid4())}
    created = client.post("/monitoring/incidents", json=body, headers=headers).json()
    engine.reset()
    for _ in range(19):
        assert client.post("/monitoring/incidents", json=payload(engine, photo=False)).status_code == 201
    assert client.post("/monitoring/incidents", json=body, headers=headers).json()["id"] == created["id"]
    assert client.post("/monitoring/incidents", json=payload(engine, photo=False), headers={"Idempotency-Key": str(uuid4())}).status_code == 409


def test_clients_without_keys_keep_the_previous_creation_contract(api):
    client, engine = api
    first = client.post("/monitoring/incidents", json=payload(engine)).json()
    second = client.post("/monitoring/incidents", json=payload(engine)).json()
    assert first["id"] != second["id"]


@pytest.mark.parametrize("key", ["", "invalid-key", "x" * 500])
def test_invalid_keys_are_rejected_without_echoing_them(api, key):
    client, engine = api
    response = client.post("/monitoring/incidents", json=payload(engine), headers={"Idempotency-Key": key})
    assert response.status_code == 400
    assert not engine.reports.reports


def test_concurrent_identical_requests_commit_only_one_report_photo_and_event(api):
    _, engine = api
    body, key = payload(engine), str(uuid4())

    async def exercise():
        transport = httpx.ASGITransport(app=app, client=("127.0.0.1", 1))
        async with httpx.AsyncClient(transport=transport, base_url="http://isolated") as client:
            return await asyncio.gather(*(client.post("/monitoring/incidents", json=body, headers={"Idempotency-Key": key}) for _ in range(8)))

    responses = asyncio.run(exercise())
    assert all(r.status_code == 201 for r in responses)
    assert len({r.json()["id"] for r in responses}) == 1
    assert len(engine.reports.photos) == 1
    with sqlite3.connect(engine.reports.storage.path) as db:
        assert db.execute("SELECT count(*) FROM reports").fetchone()[0] == 1
        assert db.execute("SELECT count(*) FROM events").fetchone()[0] == 1
        assert db.execute("SELECT count(*) FROM report_requests").fetchone()[0] == 1


def test_concurrent_conflicting_requests_and_status_changes_remain_atomic(api):
    _, engine = api
    body, key = payload(engine), str(uuid4())

    async def exercise():
        transport = httpx.ASGITransport(app=app, client=("127.0.0.1", 1))
        async with httpx.AsyncClient(transport=transport, base_url="http://isolated") as client:
            responses = await asyncio.gather(*(client.post("/monitoring/incidents", json={**body, "title": title}, headers={"Idempotency-Key": key})
                                               for title in ("Primer reporte sintético", "Segundo reporte sintético")))
            assert sorted(r.status_code for r in responses) == [201, 409]
            identifier = next(r.json()["id"] for r in responses if r.status_code == 201)
            updates = await asyncio.gather(*(client.patch(f"/monitoring/incidents/{identifier}/status", json={"status": "in_progress", "expected_status": "open"}) for _ in range(4)))
            assert sorted(r.status_code for r in updates) == [200, 409, 409, 409]
            assert len((await client.get(f"/monitoring/incidents/{identifier}")).json()["history"]) == 2

    asyncio.run(exercise())


def test_failed_idempotency_insert_rolls_back_report_photo_and_event(api):
    client, engine = api
    with sqlite3.connect(engine.reports.storage.path) as db:
        db.execute("CREATE TRIGGER fail_key BEFORE INSERT ON report_requests BEGIN SELECT RAISE(ABORT,'FAKE-internal-detail'); END")
    headers = {"Idempotency-Key": str(uuid4())}
    response = client.post("/monitoring/incidents", json=payload(engine), headers=headers)
    assert response.status_code == 503 and "FAKE-internal" not in response.text
    assert not engine.reports.reports and not engine.reports.photos
    with sqlite3.connect(engine.reports.storage.path) as db:
        for table in ("reports", "events", "report_requests"):
            assert db.execute(f"SELECT count(*) FROM {table}").fetchone()[0] == 0
        db.execute("DROP TRIGGER fail_key")
    assert client.post("/monitoring/incidents", json=payload(engine), headers=headers).status_code == 201


def test_idempotency_is_enforced_across_separate_sqlite_connections(api):
    _, engine = api
    key, hash_value = uuid4(), "a" * 64
    body = ReportCreate.model_validate(payload(engine, photo=False))
    # The public engine creates one valid report fixture without an idempotency key.
    created = engine.create_report(body)
    report = next(iter(engine.reports.reports.values()))
    event = engine.reports.changes[report["id"]][0]
    # A separate temporary file tests competing connections without the engine lock.
    storage = IncidentStorage(engine.reports.storage.path.parent / "connection-race.sqlite3")

    def create(_):
        candidate = {**report, "id": uuid4()}
        return storage.create(candidate, None, event, 20, key, hash_value)

    with ThreadPoolExecutor(max_workers=4) as workers:
        identifiers = list(workers.map(create, range(4)))
    assert len(set(identifiers)) == 1
    assert len(storage.load()[0]) == 1
    assert created["id"] == report["id"]


def test_real_restart_replays_original_report_after_response_is_discarded(tmp_path):
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    directory, key = tmp_path / ".aquasmart", {"Idempotency-Key": str(uuid4())}
    with isolated_server(directory, port):
        body = command(http(port, "/monitoring/overview"))
        http(port, "/monitoring/incidents", body, headers=key)  # Discard original response.
        created = http(port, "/monitoring/incidents", body, headers=key)
        photo = http(port, f"/monitoring/incidents/{created['id']}/photo")
    with isolated_server(directory, port):
        replay = http(port, "/monitoring/incidents", body, headers=key)
        assert replay == created
        assert http(port, f"/monitoring/incidents/{created['id']}/photo") == photo
        assert len(http(port, "/monitoring/incidents")) == 4
