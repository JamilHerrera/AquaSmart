"""Scenario → synthetic measurement → rules → HTTP/map, with a deterministic clock."""
import asyncio
from collections import Counter
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import pytest
from fastapi.testclient import TestClient
from app.anomaly_rules import AnomalyRules, RuleSettings
from app.demo_seed import SEED_PATH, load_demo_seed
from app.main import app
from app.simulation import Simulation, get_simulation, MAX_READINGS_PER_SENSOR


class Clock:
    def __init__(self):
        self.now = datetime(2026, 12, 11, 18, tzinfo=timezone.utc)

    def __call__(self):
        return self.now

    def advance(self, seconds=2):
        self.now += timedelta(seconds=seconds)


@pytest.fixture
def simulation():
    return Simulation(clock=Clock())


def step(simulation, count=1):
    for _ in range(count):
        simulation._clock.advance()
        simulation.tick()


def active(simulation):
    return [item for item in simulation.snapshot()["alerts"] if item["closed_at"] is None]


def test_normal_generates_coherent_readings_and_preserves_original_seed(simulation):
    before = sha256(SEED_PATH.read_bytes()).hexdigest()
    simulation.start("normal")
    assert len(simulation.snapshot()["sensor_readings"]) == 57
    assert active(simulation) == []
    assert all(item["value"] >= 0 for item in simulation.snapshot()["sensor_readings"])
    assert len(load_demo_seed()["sensor_readings"]) == 48
    assert sha256(SEED_PATH.read_bytes()).hexdigest() == before


def test_empty_leak_tank_publishes_available_flow_instead_of_requested_32(simulation):
    simulation.start("leak")
    tank_id = simulation._data["tanks"][1]["id"]
    simulation._levels[tank_id] = 0
    step(simulation)
    data = simulation.snapshot()
    sensors = {item["id"]: item for item in data["sensors"] if item["tank_id"] == tank_id}
    latest = {}
    for reading in data["sensor_readings"]:
        if reading["sensor_id"] in sensors:
            sensor = sensors[reading["sensor_id"]]
            latest[sensor["flow_role"] or "level"] = reading["value"]
    assert latest["level"] == 0
    assert latest["outlet"] == latest["inlet"] < 18


def test_low_level_deduplicates_and_recovers(simulation):
    simulation.start("low_level")
    identifier = active(simulation)[0]["id"]
    step(simulation, 8)
    assert [item["rule_code"] for item in active(simulation)] == ["low_level"]
    assert active(simulation)[0]["id"] == identifier
    simulation.start("normal")
    assert active(simulation) == []
    assert any(item["id"] == identifier and item["closed_at"] for item in simulation.snapshot()["alerts"])


def test_leak_and_persistent_imbalance_use_separate_rules(simulation):
    simulation.start("leak")
    assert {item["rule_code"] for item in active(simulation)} == {"possible_leak"}
    step(simulation, 2)
    assert {item["rule_code"] for item in active(simulation)} == {"possible_leak", "flow_imbalance"}
    step(simulation, 5)
    assert len(active(simulation)) == 2
    assert all("no confirmada" in item["message"] or "verificación humana" in item["message"] for item in active(simulation))


def test_offline_requires_timeout_and_stops_generating_for_that_sensor(simulation):
    simulation.start("offline")
    step(simulation, 2)
    assert active(simulation) == []
    step(simulation)
    assert [item["rule_code"] for item in active(simulation)] == ["sensor_offline"]
    sensor_id = active(simulation)[0]["sensor_id"]
    assert not any(row["sensor_id"] == sensor_id for row in simulation.snapshot()["sensor_readings"])
    assert next(sensor for sensor in simulation.snapshot()["sensors"] if sensor["id"] == sensor_id)["telemetry_status"] == "offline"


def test_start_is_idempotent_pause_freezes_and_reset_restores_76(simulation):
    simulation.start("low_level")
    simulation.start("low_level")
    assert simulation.tick_count == 1
    simulation.pause()
    previous = simulation.snapshot()
    step(simulation, 10)
    assert simulation.snapshot() == previous
    simulation.reset()
    assert sum(len(rows) for rows in simulation.snapshot().values()) == 76
    assert simulation.running is False and simulation.tick_count == 0


def test_memory_is_bounded_per_sensor_and_alerts(simulation):
    for index in range(230):
        simulation.start("low_level" if index % 2 else "normal")
        step(simulation)
    data = simulation.snapshot()
    assert max(Counter(row["sensor_id"] for row in data["sensor_readings"]).values()) <= MAX_READINGS_PER_SENSOR
    assert len(data["alerts"]) <= 103
    assert sum(item.get("origin") == "simulation" for item in data["alerts"]) == 100


def test_low_level_hysteresis(simulation):
    sensors = simulation.snapshot()["sensors"][:1]
    sensor_id = sensors[0]["id"]
    rules = AnomalyRules(RuleSettings())
    seen = {sensor_id: simulation._clock()}
    for value, expected in [(19, True), (22, True), (25, False), (20, False)]:
        result = rules.evaluate(sensors, {sensor_id: {"value": value}}, seen, simulation._clock())
        assert bool(result) is expected


@pytest.mark.parametrize("settings", [{"offline_seconds": 0}, {"low_level_percent": 30, "recovery_level_percent": 25}, {"outlet_threshold_lpm": float('nan')}])
def test_invalid_rules_fail_closed(settings):
    with pytest.raises(ValueError):
        RuleSettings(**settings)


@pytest.fixture
def api(monkeypatch):
    import psycopg
    monkeypatch.setenv("AQUASMART_DATA_SOURCE", "local")
    monkeypatch.setattr(psycopg, "connect", lambda **kwargs: pytest.fail("Remote access forbidden"))
    engine = get_simulation()
    engine.reset()
    monkeypatch.setattr(engine, "_clock", Clock())
    with TestClient(app, client=("127.0.0.1", 50000)) as client:
        yield client, engine
    engine.reset()


def test_full_api_scenario_to_overview_history_and_map(api):
    client, engine = api
    response = client.post("/monitoring/simulation", json={"action": "start", "scenario": "leak"})
    assert response.status_code == 200 and response.json()["running"] is True
    step(engine, 2)
    data = client.get("/monitoring/overview").json()
    assert data["summary"]["active_alerts"] == 2
    assert all(item["origin"] == "simulation" for item in data["alerts"] if item["closed_at"] is None)
    sensor_id = next(item["sensor_id"] for item in data["alerts"] if item["origin"] == "simulation")
    readings = client.get(f"/monitoring/sensors/{sensor_id}/readings").json()["items"]
    assert readings[0]["origin"] == "simulation" and readings[0]["value"] > 18
    points = client.get("/monitoring/map").json()
    assert next(point for point in points if point["id"] == sensor_id)["status"] == "warning"
    assert any(point["kind"] == "tank" and point["status"] == "warning" for point in points)
    assert client.post("/monitoring/simulation", json={"action": "reset"}).json()["running"] is False
    assert client.get("/monitoring/overview").json()["summary"]["active_alerts"] == 3


def test_simulation_controls_validate_origin_source_and_payload(api, monkeypatch):
    client, engine = api
    assert client.post("/monitoring/simulation", json={"action": "start"}, headers={"Origin": "https://example.org"}).status_code == 403
    assert client.post("/monitoring/simulation", json={"action": "start", "scenario": "invalid"}).status_code == 422
    monkeypatch.setenv("AQUASMART_DATA_SOURCE", "data_api")
    assert client.post("/monitoring/simulation", json={"action": "start"}).status_code == 503
    assert not engine.running


def test_worker_advances_without_http_polling(simulation, monkeypatch):
    import app.simulation as module
    simulation.start("offline")
    monkeypatch.setattr(module, "get_simulation", lambda: simulation)
    calls = []
    async def sleep(seconds):
        if len(calls) == 3:
            raise asyncio.CancelledError()
        calls.append(seconds)
        simulation._clock.advance(seconds)
    monkeypatch.setattr(module.asyncio, "sleep", sleep)
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(module.simulation_worker())
    assert simulation.tick_count == 4
    assert active(simulation)[0]["rule_code"] == "sensor_offline"
