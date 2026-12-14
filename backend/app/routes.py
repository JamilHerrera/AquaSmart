"""Protected local monitoring API; /health remains independent."""
import os
import sqlite3
from secrets import compare_digest
from typing import Annotated
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import AwareDatetime, BaseModel, model_validator

from app.local_repository import LocalMonitoringRepository
from app.schemas import Alert, DatabaseHealth, History, Incident, MapPoint, Overview, Sector, Sensor, Summary, Tank
from app.service import MonitoringService, ResourceNotFound
from app.simulation import get_simulation

bearer = HTTPBearer(auto_error=False)


def require_monitoring_access(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    source = os.environ.get("AQUASMART_DATA_SOURCE", "disabled")
    if source == "local":
        return
    if source != "disabled":
        # Auth + Data API is a later phase. Never reuse the demo bypass remotely.
        raise HTTPException(503, "Remote monitoring unavailable")
    expected = os.environ.get("AQUASMART_MONITORING_TOKEN", "")
    if len(expected) < 32 or not expected.isascii() or expected.startswith("REPLACE_"):
        raise HTTPException(503, "Monitoring unavailable")
    if credentials is None or not compare_digest(credentials.credentials.encode(), expected.encode()):
        raise HTTPException(401, "Unauthorized", headers={"WWW-Authenticate": "Bearer"})


router = APIRouter(prefix="/monitoring", tags=["monitoring"], dependencies=[Depends(require_monitoring_access)])


def get_repository(response: Response):
    if os.environ.get("AQUASMART_DATA_SOURCE", "disabled") != "local":
        raise HTTPException(503, "Database unavailable")
    try:
        repository = LocalMonitoringRepository()
    except (ValueError, OSError, sqlite3.Error):
        raise HTTPException(503, "Local demo unavailable") from None
    response.headers["X-AquaSmart-Source"] = "local"
    yield repository


def get_service(repository: Annotated[LocalMonitoringRepository, Depends(get_repository)]):
    return MonitoringService(repository)


Service = Annotated[MonitoringService, Depends(get_service)]


def get_overview(service: Service):
    try:
        data = service.overview()
        data.incident_storage = "sqlite"
        return data
    except ResourceNotFound:
        raise HTTPException(404, "Demo residential not found") from None


OverviewDependency = Annotated[Overview, Depends(get_overview)]


@router.get("/overview", response_model=Overview)
def overview(data: OverviewDependency):
    return data


@router.get("/summary", response_model=Summary)
def summary(data: OverviewDependency):
    return data.summary


@router.get("/sectors", response_model=list[Sector])
def sectors(data: OverviewDependency):
    return data.sectors


@router.get("/tanks", response_model=list[Tank])
def tanks(data: OverviewDependency):
    return data.tanks


@router.get("/sensors", response_model=list[Sensor])
def sensors(data: OverviewDependency):
    return data.sensors


@router.get("/incidents", response_model=list[Incident])
def incidents(data: OverviewDependency):
    return data.incidents


@router.get("/alerts", response_model=list[Alert])
def alerts(data: OverviewDependency):
    return data.alerts


@router.get("/map", response_model=list[MapPoint])
def map_points(data: OverviewDependency):
    return data.map_points


class HistoryParameters(BaseModel):
    start: AwareDatetime | None = None
    end: AwareDatetime | None = None
    limit: Annotated[int, Query(ge=1, le=200)] = 100
    offset: Annotated[int, Query(ge=0, le=10000)] = 0

    @model_validator(mode="after")
    def ordered_range(self):
        if self.start is not None and self.end is not None and self.start > self.end:
            raise ValueError("start must not exceed end")
        return self


@router.get("/sensors/{sensor_id}/readings", response_model=History)
def history(sensor_id: UUID, parameters: Annotated[HistoryParameters, Query()], service: Service):
    try:
        return service.history(sensor_id, parameters.start, parameters.end, parameters.limit, parameters.offset)
    except ResourceNotFound:
        raise HTTPException(404, "Sensor not found") from None


@router.get("/database-health", response_model=DatabaseHealth)
def database_health(repository: Annotated[LocalMonitoringRepository, Depends(get_repository)]):
    repository.ping()
    return DatabaseHealth(status="ok")


@router.get("/source-health", response_model=DatabaseHealth)
def source_health(repository: Annotated[LocalMonitoringRepository, Depends(get_repository)]):
    try:
        repository.ping_source()
    except ValueError:
        raise HTTPException(503, "Local demo unavailable") from None
    return DatabaseHealth(status="ok")


class SimulationCommand(BaseModel):
    action: Literal["start", "pause", "reset"]
    scenario: Literal["normal", "low_level", "leak", "offline"] = "normal"


def local_simulation(response: Response):
    if os.environ.get("AQUASMART_DATA_SOURCE") != "local":
        raise HTTPException(503, "Local simulation unavailable")
    response.headers["X-AquaSmart-Source"] = "local"
    return get_simulation()


@router.get("/simulation")
def simulation_status(response: Response):
    return local_simulation(response).status()


@router.post("/simulation")
def control_simulation(command: SimulationCommand, request: Request, response: Response):
    if not request.client or request.client.host not in ("127.0.0.1", "::1"):
        raise HTTPException(403, "Simulation controls require loopback access")
    origin = request.headers.get("origin")
    if origin and origin not in ("http://127.0.0.1:5173", "http://localhost:5173"):
        raise HTTPException(403, "Origin not allowed")
    simulation = local_simulation(response)
    if command.action == "start":
        return simulation.start(command.scenario)
    return simulation.pause() if command.action == "pause" else simulation.reset()
