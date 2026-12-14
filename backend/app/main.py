"""AquaSmart monitoring with persistent local reports and temporary IoT simulation."""
import asyncio
from contextlib import asynccontextmanager, suppress
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from app.routes import router
from app.incident_routes import router as incident_router
from app.simulation import get_simulation, simulation_worker
from app.incident_storage import StorageUnavailable


@asynccontextmanager
async def lifespan(application):
    task = None
    if os.environ.get("AQUASMART_DATA_SOURCE") == "local":
        await run_in_threadpool(get_simulation)  # Initialize once before accepting requests.
        task = asyncio.create_task(simulation_worker())
    try:
        yield
    finally:
        if task:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
            await run_in_threadpool(get_simulation().pause)


app = FastAPI(title="AquaSmart API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
    allow_credentials=False,
    expose_headers=["X-AquaSmart-Source"],
)
app.include_router(router)
app.include_router(incident_router)


@app.exception_handler(StorageUnavailable)
async def storage_unavailable(request, error):
    return JSONResponse(status_code=503, content={"detail": str(error)}, headers={"Cache-Control": "no-store"})


class HealthResponse(BaseModel):
    status: str


@app.get("/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    return HealthResponse(status="ok")
