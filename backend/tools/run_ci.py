"""One local/Actions entry point: mandatory real HTTP integration and owned cleanup."""
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
import xml.etree.ElementTree as ET

try:
    from tools.demo_launcher import DemoSession, ROOT, check_dependencies, node_tools
    from tools.windows_job import WindowsJob, join_inherited_job
except ModuleNotFoundError:
    from demo_launcher import DemoSession, ROOT, check_dependencies, node_tools
    from windows_job import WindowsJob, join_inherited_job


def run(arguments, cwd, environment, timeout=600):
    subprocess.run([str(argument) for argument in arguments], cwd=cwd, env=environment, check=True, timeout=timeout)


def isolated_ports():
    probes = [socket.socket() for _ in range(2)]
    try:
        for probe in probes:
            probe.bind(("127.0.0.1", 0))
        return tuple(probe.getsockname()[1] for probe in probes)
    finally:
        for probe in probes:
            probe.close()


def verify_backend_report(path):
    suites = ET.parse(path).getroot().iter("testsuite")
    counts = {key: 0 for key in ("tests", "failures", "errors", "skipped")}
    for suite in suites:
        for key in counts:
            counts[key] += int(suite.get(key, "0"))
    if not counts["tests"] or any(counts[key] for key in ("failures", "errors", "skipped")):
        raise RuntimeError("Backend tests must pass without omissions on Windows")


def verify_frontend_report(path):
    report = json.loads(path.read_text(encoding="utf-8"))
    tests = [test for suite in report["testResults"] for test in suite["assertionResults"]]
    integrations = [test for suite in report["testResults"] if suite["name"].replace("\\", "/").endswith("/App.integration.test.tsx") for test in suite["assertionResults"]]
    if len(integrations) < 4 or not tests or any(test["status"] != "passed" for test in tests):
        raise RuntimeError("All frontend tests and at least four real HTTP integrations must pass")


def main():
    if os.name != "nt":
        raise RuntimeError("This validation includes native Windows launcher tests")
    node, npm_cli = node_tools(ROOT)
    python = check_dependencies(ROOT)
    environment = {key: value for key, value in os.environ.items() if not key.startswith(("AQUASMART_", "VITE_"))}
    environment.update(PYTHONDONTWRITEBYTECODE="1", AQUASMART_DATA_SOURCE="disabled")
    with TemporaryDirectory(prefix="aquasmart-ci-") as directory:
        temporary = Path(directory)
        environment["AQUASMART_LOCAL_DATA_DIR"] = str(temporary / "test-data")
        backend_report = temporary / "backend.xml"
        run([python, "-B", "-m", "pytest", "backend/tests", "-q", "-p", "no:cacheprovider",
             "--basetemp", temporary / "pytest", "--junitxml", backend_report], ROOT, environment)
        verify_backend_report(backend_report)
        run([node, "--test", "database/tools/build_supabase_runner.test.mjs"], ROOT, environment)
        running = DemoSession(ROOT, python, node, ports=isolated_ports(), data_dir=temporary / "http-data")
        try:
            running.start()
            frontend_report = temporary / "frontend.json"
            live = {**environment, "VITE_LIVE_TEST": "true", "VITE_API_BASE_URL": f"http://127.0.0.1:{running.backend_port}", "VITE_MAP_TILES_ENABLED": "true"}
            run([node, npm_cli, "test", "--", "--reporter=default", "--reporter=json", f"--outputFile.json={frontend_report}"], ROOT / "frontend", live)
            verify_frontend_report(frontend_report)
        finally:
            shutdown = running.stop()
            if shutdown["forced"] or not shutdown["ports_free"] or not shutdown["owned_trees_empty"]:
                raise RuntimeError("CI services did not close cleanly")
        # Build uses the normal local URL, not the ephemeral integration server.
        run([node, npm_cli, "run", "build"], ROOT / "frontend", {**environment, "VITE_API_BASE_URL": "http://127.0.0.1:8000"})
        run(["git", "diff", "--check"], ROOT, environment)
    print("CI local completa: pruebas e integraciones obligatorias aprobadas; procesos aislados cerrados.")


def entry():
    if "--owned-run" in sys.argv:
        join_inherited_job(int(sys.argv[-1]))
        if sys.stdin.readline().strip() != "START":
            return 1
        main()
        return 0
    # Contain even test subprocesses that time out or unexpectedly leave grandchildren.
    job = WindowsJob()
    child = None
    try:
        child = job.spawn([sys.executable, "-B", str(Path(__file__).resolve()), "--owned-run"],
                          stdin=subprocess.PIPE, text=True, encoding="utf-8")
        child.stdin.write("START\n")
        child.stdin.flush()
        code = child.wait(timeout=1200)
        if job.active_count():
            print("CI: procesos residuales propios; validacion rechazada y limpieza forzada.")
            job.terminate()
            return 1
        return code
    finally:
        job.close()
        if child:
            child.wait(timeout=10)
            child.stdin.close()


if __name__ == "__main__":
    try:
        raise SystemExit(entry())
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError, KeyboardInterrupt):
        print("CI fallo; revisar el paso anterior. No publicar datos de ejecucion ni registros sin revisar.")
        raise SystemExit(1)
