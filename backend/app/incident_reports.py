"""Bounded local report storage and image sanitation, coordinated by Simulation's lock."""
import base64
import binascii
from hashlib import sha256
from copy import deepcopy
from datetime import datetime, timezone
from io import BytesIO
import warnings
from uuid import UUID, uuid4

from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.incident_storage import IncidentStorage, StorageConflict

MAX_PHOTO_BYTES = 2 * 1024 * 1024
MAX_STORED_PHOTO_BYTES = 1024 * 1024
MAX_LOCAL_REPORTS = 20


class ReportCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(min_length=5, max_length=100)
    description: str = Field(min_length=10, max_length=1000)
    category: str = Field(pattern=r"^(possible_leak|no_water|infrastructure_damage|overflow|other)$")
    sector_id: UUID
    tank_id: UUID | None = None
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)
    alert_id: UUID | None = None
    photo_base64: str | None = None

    @field_validator("title", "description")
    @classmethod
    def clean_text(cls, value, info):
        result = " ".join(value.split())
        if len(result) < (5 if info.field_name == "title" else 10) or not all(character.isprintable() for character in result):
            raise ValueError("Invalid text")
        return result


class StatusChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: str = Field(pattern=r"^(in_progress|resolved)$")
    expected_status: str = Field(pattern=r"^(open|in_progress)$")


def sanitize_photo(encoded):
    if encoded is None:
        return None
    if len(encoded) > (MAX_PHOTO_BYTES + 2) // 3 * 4:
        raise HTTPException(413, "La imagen supera 2 MB.")
    try:
        raw = base64.b64decode(encoded, validate=True)
        if len(raw) > MAX_PHOTO_BYTES:
            raise HTTPException(413, "La imagen supera 2 MB.")
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(raw), formats=("JPEG", "PNG")) as probe:
                width, height = probe.size
                if not (0 < width <= 4096 and 0 < height <= 4096 and width * height <= 8_000_000):
                    raise HTTPException(422, "Dimensiones máximas: 4096 px por lado y 8 megapíxeles.")
                probe.verify()
            with Image.open(BytesIO(raw), formats=("JPEG", "PNG")) as image:
                oriented = ImageOps.exif_transpose(image)
                oriented.thumbnail((1600, 1600))
                rgba = oriented.convert("RGBA")
                clean = Image.new("RGB", rgba.size, "white")
                clean.paste(rgba, mask=rgba.getchannel("A"))
                output = BytesIO()
                clean.save(output, format="JPEG", quality=82, optimize=True)
        result = output.getvalue()
        if len(result) > MAX_STORED_PHOTO_BYTES:
            raise HTTPException(413, "La imagen procesada supera 1 MB.")
        return result
    except (ValueError, binascii.Error, OSError, SyntaxError, UnidentifiedImageError,
            Image.DecompressionBombWarning, Image.DecompressionBombError):
        raise HTTPException(422, "La fotografía debe ser una imagen JPEG o PNG válida y completa.") from None


class IncidentReports:
    def __init__(self, storage=None):
        self.storage = storage if storage is not None else IncidentStorage()
        self.reports, self.photos, self.changes = self.storage.load()

    def apply(self, data):
        data["incidents"].extend(deepcopy(list(self.reports.values())))
        for incident in data["incidents"]:
            events = self.changes.get(incident["id"], [])
            if events:
                incident.update(status=events[-1]["status"], updated_at=events[-1]["created_at"])
            incident["has_photo"] = incident["id"] in self.photos

    def replay_detail(self, identifier, data):
        if identifier not in self.reports:
            # A committed replay wins even if another storage connection inserted it.
            self.reports, self.photos, self.changes = self.storage.load()
        return self.detail(identifier, data)

    def create(self, command, data, photo, key=None):
        request_hash = sha256(command.model_dump_json().encode("utf-8")).hexdigest() if key is not None else None
        try:
            existing = self.storage.replay(key, request_hash)
        except StorageConflict as error:
            raise HTTPException(409, str(error)) from None
        if existing is not None:
            return self.replay_detail(existing, data)
        if len(self.reports) >= MAX_LOCAL_REPORTS:
            raise HTTPException(409, "Límite de 20 reportes persistentes. Reiniciar no libera espacio; conserva la base y revisa la guía de almacenamiento.")
        sector = next((row for row in data["sectors"] if row["id"] == command.sector_id), None)
        tank = next((row for row in data["tanks"] if row["id"] == command.tank_id), None)
        if not sector or (command.tank_id and (not tank or tank["sector_id"] != sector["id"])):
            raise HTTPException(422, "Sector y tanque no coinciden.")
        residential = data["residentials"][0]
        if abs(command.latitude - residential["latitude"]) > .02 or abs(command.longitude - residential["longitude"]) > .02:
            raise HTTPException(422, "Selecciona una ubicación dentro del área demostrativa.")
        alert_message = None
        if command.alert_id:
            alert = next((row for row in data["alerts"] if row["id"] == command.alert_id), None)
            sensor = next((row for row in data["sensors"] if alert and row["id"] == alert["sensor_id"]), None)
            if not sensor or command.tank_id != sensor["tank_id"]:
                raise HTTPException(409, "La alerta ya no está disponible o no coincide con el tanque.")
            alert_message = alert["message"]
        now, identifier = datetime.now(timezone.utc), uuid4()
        report = {"id": identifier, "title": command.title, "description": command.description,
                  "category": command.category, "sector_id": command.sector_id, "tank_id": command.tank_id,
                  "latitude": command.latitude, "longitude": command.longitude, "status": "open",
                  "source": "local_report", "created_at": now, "updated_at": now,
                  "related_alert_id": command.alert_id, "alert_context": alert_message, "has_photo": photo is not None}
        event = {"status": "open", "created_at": now}
        try:
            committed_id = self.storage.create(report, photo, event, MAX_LOCAL_REPORTS, key, request_hash)
        except StorageConflict as error:
            raise HTTPException(409, str(error)) from None
        if committed_id != identifier:
            return self.replay_detail(committed_id, data)
        # Publish only after COMMIT succeeds: failed writes cannot become ghost reports.
        self.reports[identifier] = report
        self.changes[identifier] = [event]
        if photo is not None:
            self.photos[identifier] = photo
        return self.detail(identifier, data)

    def detail(self, identifier, data):
        merged = deepcopy(data)
        self.apply(merged)
        incident = next((row for row in merged["incidents"] if row["id"] == identifier), None)
        if not incident:
            raise HTTPException(404, "Incidente no encontrado.")
        historical = [{"status": row["to_status"], "created_at": row["created_at"]}
                      for row in sorted(data["incident_events"], key=lambda row: row["sequence_number"])
                      if row["incident_id"] == identifier]
        return {**incident, "history": historical + deepcopy(self.changes.get(identifier, []))}

    def change_status(self, identifier, command, data):
        incident = self.detail(identifier, data)
        if incident["status"] != command.expected_status or {"open": "in_progress", "in_progress": "resolved"}.get(incident["status"]) != command.status:
            raise HTTPException(409, "El estado cambió o la transición no es válida. Actualiza el detalle.")
        event = {"status": command.status, "created_at": datetime.now(timezone.utc)}
        try:
            self.storage.append_event(identifier, event, command.expected_status)
        except StorageConflict as error:
            raise HTTPException(409, str(error)) from None
        self.changes.setdefault(identifier, []).append(event)
        return self.detail(identifier, data)
