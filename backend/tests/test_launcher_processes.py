"""Real Windows jobs, private pipes, isolated ports and SQLite; never use personal data."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import shutil
import socket
import sqlite3
import subprocess
import sys
import time
from urllib.request import Request, build_opener, ProxyHandler

import pytest

from tools import demo_launcher as launcher
from tools.windows_job import WindowsJob
from test_incident_persistence import command, http

pytestmark = pytest.mark.skipif(os.name != "nt", reason="Windows process ownership test")
ROOT = Path(__file__).resolve().parents[2]


def free_ports():
    probes = [socket.socket() for _ in range(2)]
    try:
        for probe in probes:
            probe.bind(("127.0.0.1", 0))
        return tuple(probe.getsockname()[1] for probe in probes)
    finally:
        for probe in probes:
            probe.close()


def until(check, timeout=10):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if check():
            return
        time.sleep(.05)
    raise AssertionError("Isolated process condition did not complete")


def junction(target, source):
    subprocess.run(["cmd.exe", "/d", "/c", "mklink", "/J", str(target), str(source)],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


@pytest.fixture
def isolated_project(tmp_path):
    root = tmp_path / "AquaSmart isolated with spaces"
    (root / "backend/tools").mkdir(parents=True)
    (root / "database/seeds").mkdir(parents=True)
    (root / "frontend/src").mkdir(parents=True)
    shutil.copytree(ROOT / "backend/app", root / "backend/app", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copy2(ROOT / "database/seeds/001_demo_data.sql", root / "database/seeds/001_demo_data.sql")
    for name in ("windows_job.py", "service_host.py", "vite_service.mjs", "demo_launcher.py"):
        shutil.copy2(ROOT / "backend/tools" / name, root / "backend/tools" / name)
    (root / "frontend/package.json").write_text('{"name":"isolated-test","type":"module"}')
    (root / "frontend/index.html").write_text('<div id="root"></div><script type="module" src="/src/main.js"></script>')
    (root / "frontend/src/main.js").write_text('document.querySelector("#root").textContent="Synthetic launcher test"')
    junction(root / "frontend/node_modules", ROOT / "frontend/node_modules")
    return root


def session(root):
    node = shutil.which("node.exe")
    assert node, "Node is required; launcher validation must not silently skip"
    return launcher.DemoSession(root, Path(sys.executable), Path(node), ports=free_ports(), data_dir=root / ".test-data")


def test_real_graceful_stop_releases_trees_ports_and_preserves_sqlite(isolated_project):
    running = session(isolated_project)
    try:
        running.start()
        created = http(running.backend_port, "/monitoring/incidents", command(http(running.backend_port, "/monitoring/overview")))
        photo = http(running.backend_port, f"/monitoring/incidents/{created['id']}/photo")
        assert all(job.active_count() > 0 for job in running.jobs.values())
    finally:
        report = running.stop()
    assert sorted(report["gradual"]) == ["backend", "frontend"]
    assert not report["forced"] and report["owned_trees_empty"] and report["ports_free"]
    with sqlite3.connect(running.data_dir / "incidents.sqlite3") as db:
        assert db.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
        assert db.execute("SELECT count(*) FROM reports").fetchone()[0] == 1
    restarted = launcher.DemoSession(isolated_project, running.python, running.node,
                                      ports=(running.backend_port, running.frontend_port), data_dir=running.data_dir)
    try:
        restarted.start()
        assert http(restarted.backend_port, f"/monitoring/incidents/{created['id']}") == created
        assert http(restarted.backend_port, f"/monitoring/incidents/{created['id']}/photo") == photo
    finally:
        assert restarted.stop()["owned_trees_empty"]


@pytest.mark.parametrize("failed_service", ["backend", "frontend"])
def test_real_startup_failure_cleans_up_and_allows_restart(isolated_project, failed_service):
    if failed_service == "backend":
        broken = isolated_project / "backend/app/main.py"
        original = broken.read_text(encoding="utf-8")
        broken.write_text("raise RuntimeError('Synthetic startup failure')", encoding="utf-8")
    else:
        broken = isolated_project / "frontend/vite.config.mjs"
        original = "export default {}"
        broken.write_text("throw new Error('Synthetic startup failure')", encoding="utf-8")
    running = session(isolated_project)
    with pytest.raises(launcher.LauncherError):
        running.start()
    assert running.shutdown_report["owned_trees_empty"] and running.shutdown_report["ports_free"]
    broken.write_text(original, encoding="utf-8")
    restarted = launcher.DemoSession(isolated_project, running.python, running.node,
                                     ports=(running.backend_port, running.frontend_port), data_dir=running.data_dir)
    try:
        restarted.start()
    finally:
        assert restarted.stop()["owned_trees_empty"]


def test_partial_service_exit_does_not_restart_or_stop_the_other(isolated_project):
    running = session(isolated_project)
    try:
        running.start()
        frontend = dict(running.processes)["frontend"]
        frontend.stdin.write("STOP\n")
        frontend.stdin.flush()
        until(lambda: frontend.poll() is not None and running.jobs["frontend"].active_count() == 0)
        assert running.status() == [("backend", True), ("frontend", False)]
        assert http(running.backend_port, "/health")["status"] == "ok"
    finally:
        report = running.stop()
    assert "frontend" in report["previously_exited"]
    assert report["gradual"] == ["backend"] and report["owned_trees_empty"]


def test_graceful_stop_waits_for_an_inflight_report_commit(isolated_project):
    main_file = isolated_project / "backend/app/main.py"
    # Instrument only the disposable copy; no test endpoint or hook is added to production.
    with main_file.open("a", encoding="utf-8") as file:
        file.write('''
from pathlib import Path
import time
from app.incident_storage import IncidentStorage
_original_create = IncidentStorage.create
def _held_create(self, *args, **kwargs):
    (self.path.parent / "request-entered").touch()
    deadline = time.monotonic() + 12
    while not (self.path.parent / "request-release").exists():
        if time.monotonic() >= deadline:
            raise RuntimeError("Synthetic request barrier timed out")
        time.sleep(.02)
    return _original_create(self, *args, **kwargs)
IncidentStorage.create = _held_create
''')
    running = session(isolated_project)
    try:
        running.start()
        body = command(http(running.backend_port, "/monitoring/overview"))
        def pending_post():
            opener = build_opener(ProxyHandler({}))
            request = Request(f"http://127.0.0.1:{running.backend_port}/monitoring/incidents", data=json.dumps(body).encode(),
                              headers={"Content-Type": "application/json"})
            with opener.open(request, timeout=15) as response:
                return response.status, json.loads(response.read())
        with ThreadPoolExecutor(max_workers=2) as workers:
            pending = workers.submit(pending_post)
            until(lambda: (running.data_dir / "request-entered").exists())
            stopping = workers.submit(running.stop, grace_timeout=10)
            until(lambda: "Shutting down" in (running.data_dir / "backend.log").read_text(encoding="utf-8", errors="replace"))
            assert not stopping.done() and not pending.done()
            (running.data_dir / "request-release").touch()
            status, created = pending.result(timeout=10)
            assert status == 201
            report = stopping.result(timeout=10)
        assert not report["forced"] and report["owned_trees_empty"] and report["ports_free"]
        with sqlite3.connect(running.data_dir / "incidents.sqlite3") as db:
            assert db.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
            assert db.execute("SELECT count(*) FROM reports WHERE id=?", (created["id"],)).fetchone()[0] == 1
            assert db.execute("SELECT count(*) FROM reports WHERE photo IS NOT NULL").fetchone()[0] == 1
    finally:
        (running.data_dir / "request-release").touch(exist_ok=True)
        running.stop()


def test_forced_job_fallback_contains_grandchildren_and_rolls_back_uncommitted_sqlite(tmp_path):
    marker, database = tmp_path / "child-ready", tmp_path / "isolated.sqlite3"
    with sqlite3.connect(database) as db:
        db.execute("CREATE TABLE probe (value INTEGER)")
    helper = tmp_path / "stalled.py"
    helper.write_text(f'''
import sys,subprocess,time,sqlite3
from pathlib import Path
sys.path.insert(0, {str(ROOT / 'backend/tools')!r})
from windows_job import join_inherited_job
join_inherited_job(int(sys.argv[-1]))
assert sys.stdin.readline().strip() == "START"
db=sqlite3.connect({str(database)!r})
db.execute("BEGIN IMMEDIATE")
db.execute("INSERT INTO probe VALUES(1)")
grandchild=subprocess.Popen([sys.executable,"-c","import time;time.sleep(120)"])
Path({str(marker)!r}).touch()
while True: time.sleep(1)
''', encoding="utf-8")
    unrelated = subprocess.Popen([sys.executable, "-c", "import sys;sys.stdin.readline()"], stdin=subprocess.PIPE, text=True)
    job = WindowsJob()
    child = job.spawn([sys.executable, "-B", str(helper)], stdin=subprocess.PIPE, text=True)
    child.stdin.write("START\n"); child.stdin.flush()
    running = launcher.DemoSession(tmp_path, Path(sys.executable), Path("unused"), ports=free_ports(), data_dir=tmp_path / "data")
    running.processes, running.jobs = [("backend", child)], {"backend": job}
    try:
        until(marker.exists)
        assert job.active_count() >= 2
        report = running.stop(grace_timeout=.2)
        assert report["forced"] == ["backend"] and report["owned_trees_empty"]
        assert unrelated.poll() is None
        with sqlite3.connect(database) as db:
            assert db.execute("SELECT count(*) FROM probe").fetchone()[0] == 0
            assert db.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
    finally:
        running.stop(grace_timeout=0)
        unrelated.stdin.write("STOP\n"); unrelated.stdin.flush()
        unrelated.wait(timeout=10); unrelated.stdin.close()


def test_real_bat_start_status_stop_uses_only_disposable_project(isolated_project):
    root = isolated_project
    shutil.copy2(ROOT / "Iniciar-AquaSmart.bat", root / "Iniciar-AquaSmart.bat")
    shutil.copy2(ROOT / "backend/requirements-dev.txt", root / "backend/requirements-dev.txt")
    shutil.copy2(ROOT / "frontend/package.json", root / "frontend/package.json")
    junction(root / "backend/.venv", ROOT / "backend/.venv")
    ports = free_ports()
    source = root / "backend/tools/demo_launcher.py"
    text = source.read_text(encoding="utf-8")
    assert text.count("PORTS = (8000, 5173)") == 1
    text = text.replace("PORTS = (8000, 5173)", f"PORTS = {ports!r}")
    # Only the disposable copy suppresses browser opening during this native BAT test.
    text = text.replace('if __name__ == "__main__":', 'webbrowser.open = lambda url: False\n\nif __name__ == "__main__":')
    source.write_text(text, encoding="utf-8")
    driver = root / "bat_driver.py"
    driver.write_text(f'''
import subprocess,sys
sys.path.insert(0,{str(ROOT / 'backend/tools')!r})
from windows_job import join_inherited_job
join_inherited_job(int(sys.argv[-1]))
assert sys.stdin.readline().strip() == "START"
raise SystemExit(subprocess.call(["cmd.exe","/d","/c","Iniciar-AquaSmart.bat"],stdin=sys.stdin))
''', encoding="utf-8")
    data_dir = root / "bat-data"
    environment = {**os.environ, "AQUASMART_LOCAL_DATA_DIR": str(data_dir), "PYTHONDONTWRITEBYTECODE": "1"}
    job = WindowsJob()
    output = root / "bat-output.log"
    with output.open("w", encoding="utf-8") as log:
        child = job.spawn([sys.executable, "-B", str(driver)], cwd=root, env=environment, stdin=subprocess.PIPE,
                          stdout=log, stderr=subprocess.STDOUT, text=True, encoding="utf-8")
        try:
            child.stdin.write("START\n"); child.stdin.flush()
            until(lambda: "AquaSmart disponible:" in output.read_text(encoding="utf-8", errors="replace"), timeout=45)
            child.stdin.write("ESTADO\nDETENER\n"); child.stdin.flush()
            until(lambda: "Procesos del lanzador detenidos" in output.read_text(encoding="utf-8", errors="replace"), timeout=25)
            child.stdin.write("\n"); child.stdin.flush()
            child.stdin.close()
            assert child.wait(timeout=10) == 0
            until(lambda: job.active_count() == 0)
            launcher.require_free_ports(ports)
            text = output.read_text(encoding="utf-8", errors="replace")
            assert "backend: en ejecucion" in text and "frontend: en ejecucion" in text
            assert "cierre gradual confirmado" in text and "FORZADO" not in text
            with sqlite3.connect(data_dir / "incidents.sqlite3") as db:
                assert db.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
        finally:
            job.close()
            child.wait(timeout=10)
            if not child.stdin.closed:
                child.stdin.close()
