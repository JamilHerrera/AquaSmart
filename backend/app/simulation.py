"""Single process-local simulator with bounded memory and atomic snapshots."""
import asyncio
from copy import deepcopy
from datetime import datetime, timezone, timedelta
from functools import lru_cache
import math
from threading import RLock
from uuid import uuid4
from starlette.concurrency import run_in_threadpool
from app.anomaly_rules import AnomalyRules, RuleSettings
from app.demo_seed import load_demo_seed
from app.incident_reports import IncidentReports, sanitize_photo
from app.water_balance import balance_interval

INTERVAL_SECONDS = 2
MAX_READINGS_PER_SENSOR = 120
MAX_SIMULATION_ALERTS = 100


class Simulation:
    def __init__(self, rules=None, clock=None):
        self.settings = rules or RuleSettings()
        self._clock = clock or (lambda: datetime.now(timezone.utc))
        self._lock = RLock()
        self.reports = IncidentReports()
        self.reset()

    def reset(self):
        with self._lock:
            self._data = deepcopy(load_demo_seed())
            self.running, self._started = False, False
            self.scenario, self.tick_count = "normal", 0
            self.last_tick, self.last_error = None, None
            self._measurement_time = None
            self._last_seen, self._levels = {}, {}
            self._rules = AnomalyRules(self.settings)
            return self.status()

    def status(self):
        with self._lock:
            return {"running": self.running, "scenario": self.scenario, "tick_count": self.tick_count,
                    "interval_seconds": INTERVAL_SECONDS, "last_tick": self.last_tick,
                    "max_readings_per_sensor": MAX_READINGS_PER_SENSOR,
                    "rules": self.settings.model_dump(), "last_error": self.last_error}

    def create_report(self, command, idempotency_key=None):
        # Image CPU work precedes the lock. Only a completed, validated photo can be stored.
        photo = sanitize_photo(command.photo_base64)
        with self._lock:
            return self.reports.create(command, self._data, photo, idempotency_key)

    def report_detail(self, identifier):
        with self._lock:
            return self.reports.detail(identifier, self._data)

    def change_report_status(self, identifier, command):
        with self._lock:
            return self.reports.change_status(identifier, command, self._data)

    def report_photo(self, identifier):
        with self._lock:
            return self.reports.photos.get(identifier)

    def check_storage(self):
        # Storage creates and closes its own connection in this calling thread.
        self.reports.storage.ping()

    def start(self, scenario):
        if scenario not in ("normal", "low_level", "leak", "offline"):
            raise ValueError("Unknown simulation scenario")
        with self._lock:
            if self.running and scenario == self.scenario:
                return self.status()
            now = self._clock()
            if not self._started or scenario != self.scenario:
                self._levels = {tank["id"]: 65.0 for tank in self._data["tanks"]}
                if scenario == "low_level":
                    self._levels[self._data["tanks"][0]["id"]] = 12.0
                self._rules = AnomalyRules(self.settings)
            if not self._started:
                for alert in self._data["alerts"]:
                    alert["origin"], alert["closed_at"] = "historical", now
            self._last_seen = {sensor["id"]: now for sensor in self._data["sensors"]}
            self.last_tick, self.scenario = now, scenario
            self.running = self._started = True
            self.last_error = None
            self._tick(now)
            return self.status()

    def pause(self):
        with self._lock:
            self.running = False
            return self.status()

    def tick(self):
        with self._lock:
            if self.running:
                self._tick(self._clock())

    def _tick(self, now):
        if self._measurement_time is not None and now <= self._measurement_time:
            now = self._measurement_time + timedelta(microseconds=1)
        elapsed = max(0, (now - self.last_tick).total_seconds())
        latest = {}
        for index, tank in enumerate(self._data["tanks"]):
            inlet = 12 + math.sin(self.tick_count / 3 + index) * .6
            outlet = (32 if self.scenario == "leak" and index == 1 else 10) + math.sin(self.tick_count / 4) * .4
            # L/min → m³ → percentage of tank capacity. Scenario changes set initial conditions.
            self._levels[tank["id"]], inlet, outlet = balance_interval(
                self._levels[tank["id"]], tank["capacity_m3"], inlet, outlet, elapsed)
            for sensor in self._data["sensors"]:
                if sensor["tank_id"] != tank["id"] or sensor["status"] != "enabled":
                    continue
                if self.scenario == "offline" and index == 2 and sensor["flow_role"] == "outlet":
                    continue
                value = self._levels[tank["id"]] if sensor["measurement_kind"] == "level" else (
                    inlet if sensor["flow_role"] == "inlet" else outlet)
                self._data["sensor_readings"].append({"id": uuid4(), "sensor_id": sensor["id"],
                    "value": round(value, 3), "measured_at": now, "received_at": now,
                    "source": "simulated", "origin": "simulation"})
                self._last_seen[sensor["id"]] = now
        groups = {}
        for reading in self._data["sensor_readings"]:
            groups.setdefault(reading["sensor_id"], []).append(reading)
            latest[reading["sensor_id"]] = reading
        self._data["sensor_readings"] = [reading for rows in groups.values() for reading in rows[-MAX_READINGS_PER_SENSOR:]]
        self._sync_alerts(self._rules.evaluate(self._data["sensors"], latest, self._last_seen, now), latest, now)
        self.tick_count += 1
        self.last_tick = now
        self._measurement_time = now

    def _sync_alerts(self, violations, readings, now):
        wanted = {(item.sensor_id, item.rule_code): item for item in violations}
        active = {(alert["sensor_id"], alert["rule_code"]): alert for alert in self._data["alerts"]
                  if alert.get("origin") == "simulation" and alert["closed_at"] is None}
        for key, alert in active.items():
            if key not in wanted:
                alert["closed_at"] = now
        for key, item in wanted.items():
            if key not in active:
                self._data["alerts"].append({"id": uuid4(), "sensor_id": item.sensor_id,
                    "reading_id": readings.get(item.sensor_id, {}).get("id"), "rule_code": item.rule_code,
                    "severity": item.severity, "message": item.message, "opened_at": now,
                    "closed_at": None, "source": "simulated", "origin": "simulation"})
        historical = [item for item in self._data["alerts"] if item.get("origin") != "simulation"]
        generated = [item for item in self._data["alerts"] if item.get("origin") == "simulation"]
        open_alerts = [item for item in generated if item["closed_at"] is None]
        closed = [item for item in generated if item["closed_at"] is not None]
        keep = max(0, MAX_SIMULATION_ALERTS - len(open_alerts))
        self._data["alerts"] = historical + (closed[-keep:] if keep else []) + open_alerts

    def snapshot(self):
        with self._lock:
            data = deepcopy(self._data)
            self.reports.apply(data)
            measured = {reading["sensor_id"] for reading in data["sensor_readings"] if reading.get("origin") == "simulation"}
            for sensor in data["sensors"]:
                sensor["telemetry_status"] = "historical" if not self._started else (
                    "offline" if (self.last_tick - self._last_seen[sensor["id"]]).total_seconds()
                    >= self.settings.offline_seconds else "online" if sensor["id"] in measured else "pending")
            return data

    def fail_safely(self):
        with self._lock:
            self.running = False
            self.last_error = "Simulation paused after a cycle failure"


@lru_cache(maxsize=1)
def get_simulation():
    return Simulation(RuleSettings.from_environment())


async def simulation_worker():
    while True:
        await asyncio.sleep(INTERVAL_SECONDS)
        simulation = await run_in_threadpool(get_simulation)
        try:
            await run_in_threadpool(simulation.tick)
        except Exception:
            await run_in_threadpool(simulation.fail_safely)
