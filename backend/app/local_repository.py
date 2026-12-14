"""Read-only public projection of the existing synthetic fixtures."""
from copy import deepcopy

from app.simulation import get_simulation
from app.schemas import Residential, Sector, Tank, Sensor, Reading, Incident, Alert

PUBLIC_MODELS = {
    "residentials": Residential, "sectors": Sector, "tanks": Tank,
    "sensors": Sensor, "sensor_readings": Reading, "incidents": Incident, "alerts": Alert,
}


class LocalMonitoringRepository:
    def __init__(self):
        self._data = get_simulation().snapshot()

    def _rows(self, table):
        fields = PUBLIC_MODELS[table].model_fields
        return [{key: deepcopy(value) for key, value in row.items() if key in fields}
                for row in self._data[table]]

    def snapshot(self):
        result = {table: self._rows(table) for table in PUBLIC_MODELS if table != "sensor_readings"}
        latest = {}
        for reading in sorted(self._rows("sensor_readings"), key=lambda row: (row["measured_at"], row["id"])):
            latest[reading["sensor_id"]] = reading
        result["readings"] = list(latest.values())
        result["incidents"].sort(key=lambda row: (-row["created_at"].timestamp(), row["id"]))
        result["alerts"].sort(key=lambda row: (-row["opened_at"].timestamp(), row["id"]))
        return result

    def sensor(self, sensor_id):
        return next((row for row in self._rows("sensors") if row["id"] == sensor_id), None)

    def history(self, sensor_id, start, end, limit, offset):
        rows = [row for row in self._rows("sensor_readings") if row["sensor_id"] == sensor_id
                and (start is None or row["measured_at"] >= start)
                and (end is None or row["measured_at"] <= end)]
        rows.sort(key=lambda row: (row["measured_at"], row["id"]), reverse=True)
        return rows[offset:offset + limit]

    def ping(self):
        get_simulation().check_storage()

    def ping_source(self):
        if not self._data.get("residentials") or any(table not in self._data for table in PUBLIC_MODELS):
            raise ValueError("Local demo unavailable")
