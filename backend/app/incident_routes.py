"""Loopback-only report API; bounded JSON avoids adding multipart dependencies."""
import json
import os
from uuid import UUID
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool
from app.incident_reports import ReportCreate, StatusChange
from app.schemas import IncidentDetail
from app.simulation import get_simulation

router = APIRouter(prefix="/monitoring/incidents", tags=["local reports"])


def require_local(request, response):
    if os.environ.get("AQUASMART_DATA_SOURCE") != "local":
        raise HTTPException(503, "Local reports unavailable")
    if not request.client or request.client.host not in ("127.0.0.1", "::1"):
        raise HTTPException(403, "Loopback access required")
    if request.headers.get("origin") not in (None, "http://127.0.0.1:5173", "http://localhost:5173"):
        raise HTTPException(403, "Origin not allowed")
    response.headers["X-AquaSmart-Source"] = "local"
    response.headers["Cache-Control"] = "no-store"


async def read_command(request, model):
    if request.headers.get("content-type", "").split(";")[0] != "application/json":
        raise HTTPException(415, "Se requiere JSON.")
    payload = bytearray()
    async for chunk in request.stream():
        if len(payload) + len(chunk) > 3_000_000:
            raise HTTPException(413, "Solicitud demasiado grande.")
        payload.extend(chunk)
    return await run_in_threadpool(parse_command, payload, model)


def parse_command(payload, model):
    try:
        return model.model_validate(json.loads(payload))
    except (ValidationError, ValueError, UnicodeError):
        # Never echo request data, especially base64 photo bytes.
        raise HTTPException(422, "Revisa los campos obligatorios, formatos y límites del reporte.") from None


def idempotency_key(request):
    values = request.headers.getlist("idempotency-key")
    if not values:
        return None
    try:
        if len(values) != 1 or len(values[0]) != 36:
            raise ValueError()
        return UUID(values[0])
    except ValueError:
        raise HTTPException(400, "Idempotency-Key debe ser un UUID válido.") from None


def create_local_report(command, key):
    return get_simulation().create_report(command, key)


def update_local_report(identifier, command):
    return get_simulation().change_report_status(identifier, command)


@router.post("", response_model=IncidentDetail, status_code=201)
async def create_report(request: Request, response: Response):
    require_local(request, response)
    key = idempotency_key(request)
    command = await read_command(request, ReportCreate)
    return await run_in_threadpool(create_local_report, command, key)


@router.get("/{incident_id}", response_model=IncidentDetail)
def incident_detail(incident_id: UUID, request: Request, response: Response):
    require_local(request, response)
    return get_simulation().report_detail(incident_id)


@router.patch("/{incident_id}/status", response_model=IncidentDetail)
async def change_status(incident_id: UUID, request: Request, response: Response):
    require_local(request, response)
    command = await read_command(request, StatusChange)
    return await run_in_threadpool(update_local_report, incident_id, command)


@router.get("/{incident_id}/photo")
def incident_photo(incident_id: UUID, request: Request, response: Response):
    require_local(request, response)
    photo = get_simulation().report_photo(incident_id)
    if photo is None:
        raise HTTPException(404, "Fotografía no disponible.")
    return Response(photo, media_type="image/jpeg", headers={
        "X-AquaSmart-Source": "local", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
        "Content-Disposition": f'inline; filename="{incident_id}.jpg"',
    })
