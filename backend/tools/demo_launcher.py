"""Windows local-demo supervisor and initial setup, using only the standard library."""
from contextlib import contextmanager
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser

try:
    from tools.windows_job import WindowsJob
except ModuleNotFoundError:
    from windows_job import WindowsJob

ROOT = Path(__file__).resolve().parents[2]
HOST = "127.0.0.1"
PORTS = (8000, 5173)


class LauncherError(Exception):
    """A message intended for the local user; never wrap raw environment/command output."""


@contextmanager
def project_lock(root):
    import msvcrt
    folder = root / ".aquasmart"
    folder.mkdir(exist_ok=True)
    with (folder / "launcher.lock").open("a+b") as handle:
        if handle.seek(0, os.SEEK_END) == 0:
            handle.write(b"0")
            handle.flush()
        handle.seek(0)
        try:
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError:
            raise LauncherError("Ya hay un lanzador o instalador activo para esta carpeta. Usa su consola.") from None
        try:
            yield
        finally:
            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)


def capture(command, cwd):
    try:
        return subprocess.check_output(command, cwd=cwd, stderr=subprocess.DEVNULL, text=True, timeout=25).strip()
    except (OSError, subprocess.SubprocessError):
        raise LauncherError("No se pudo ejecutar una dependencia. Comprueba Python/Node y ejecuta Instalar-AquaSmart.bat.") from None


def node_tools(root):
    node = shutil.which("node.exe")
    npm = shutil.which("npm.cmd")
    if not node or not npm:
        raise LauncherError("Falta Node.js o npm en PATH. Instala Node.js 24 (>=24.13), abre una consola nueva y reintenta.")
    version = capture([node, "--version"], root).removeprefix("v").split(".")
    try:
        supported = int(version[0]) == 24 and int(version[1]) >= 13
    except (ValueError, IndexError):
        supported = False
    if not supported:
        raise LauncherError("Se requiere Node.js >=24.13 y <25, como indica frontend/package.json.")
    npm_cli = Path(npm).parent / "node_modules/npm/bin/npm-cli.js"
    if not npm_cli.is_file():
        raise LauncherError("No se encontro npm-cli.js junto a npm.cmd. Repara la instalacion de Node.js/npm.")
    return Path(node), npm_cli


def check_dependencies(root):
    python = root / "backend/.venv/Scripts/python.exe"
    if not python.is_file():
        raise LauncherError("Falta el entorno virtual. Ejecuta primero Instalar-AquaSmart.bat.")
    probe = "import sys,json,importlib.metadata as m; print(json.dumps({'version':list(sys.version_info[:2]),'packages':{d.metadata['Name'].lower().replace('_','-'):d.version for d in m.distributions()}}))"
    try:
        installed = json.loads(capture([str(python), "-c", probe], root))
        requirements = [line.strip().split("==") for line in (root / "backend/requirements-dev.txt").read_text().splitlines() if line.strip() and not line.startswith("#")]
        valid = installed["version"] == [3, 13] and all(installed["packages"].get(name.lower().replace("_", "-")) == version for name, version in requirements)
    except (ValueError, KeyError):
        valid = False
    if not valid:
        raise LauncherError("El entorno Python esta incompleto o no coincide con las versiones fijadas. Ejecuta Instalar-AquaSmart.bat.")
    package = json.loads((root / "frontend/package.json").read_text())
    for name, version in {**package["dependencies"], **package["devDependencies"]}.items():
        manifest = root / "frontend/node_modules" / name / "package.json"
        if not manifest.is_file() or json.loads(manifest.read_text())["version"] != version:
            raise LauncherError("Las dependencias frontend faltan o cambiaron. Ejecuta Instalar-AquaSmart.bat.")
    # Import native modules too: version metadata alone does not prove a usable environment.
    capture([str(python), "-c", "import fastapi,uvicorn,psycopg,PIL"], root)
    return python


def require_free_ports(ports=PORTS):
    for port in ports:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            if os.name == "nt":
                probe.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            try:
                probe.bind((HOST, port))
            except OSError:
                raise LauncherError(f"El puerto {port} esta ocupado. No se detuvo ningun proceso. Usa su consola; una sesion anterior a fase 08 puede tener reportes solo en memoria. No la cierres sin revisar.") from None


def local_environment(backend_port=PORTS[0]):
    environment = os.environ.copy()
    environment.update(AQUASMART_DATA_SOURCE="local", VITE_API_BASE_URL=f"http://{HOST}:{backend_port}", PYTHONUNBUFFERED="1")
    return environment


def install(root, node, npm_cli):
    require_free_ports()
    print("Instalacion inicial: requiere internet. No se solicitan credenciales ni se modifica Supabase.")
    python = root / "backend/.venv/Scripts/python.exe"
    if not python.exists():
        commands = [[sys.executable, "-m", "venv", str(root / "backend/.venv")]]
    else:
        capture([str(python), "-c", "import sys; assert sys.version_info[:2] == (3,13)"], root)
        commands = []
    commands += [[str(python), "-m", "pip", "install", "-r", str(root / "backend/requirements-dev.txt")],
                 [str(node), str(npm_cli), "ci"], [str(node), str(npm_cli), "run", "build"]]
    for command in commands:
        cwd = root / "frontend" if len(command) > 1 and command[1] == str(npm_cli) else root
        try:
            subprocess.run(command, cwd=cwd, check=True, env=local_environment())
        except (OSError, subprocess.SubprocessError):
            raise LauncherError("Instalacion incompleta. Revisa el mensaje anterior, internet y permisos. No borres .venv ni una sesion activa automaticamente; puedes repetir el instalador.") from None
    check_dependencies(root)
    print("Instalacion verificada. Ya puedes abrir Iniciar-AquaSmart.bat, incluso sin internet.")


def local_response(url):
    # Do not send loopback traffic through a proxy inherited from another project.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(url, timeout=2) as response:
        return response.status, response.headers, response.read(200_000)


class DemoSession:
    def __init__(self, root, python, node, ports=PORTS, data_dir=None):
        self.root, self.python, self.node = root, python, node
        self.backend_port, self.frontend_port = ports
        self.processes = []
        self.logs = []
        self.jobs = {}
        self.data_dir = data_dir
        self.shutdown_report = None

    def start(self):
        require_free_ports((self.backend_port, self.frontend_port))
        environment = local_environment(self.backend_port)
        if self.data_dir is not None:
            environment["AQUASMART_LOCAL_DATA_DIR"] = str(self.data_dir)
        helper = str(self.root / "backend/tools/service_host.py")
        common = ["--root", str(self.root), "--host", HOST, "--node", str(self.node)]
        commands = [("backend", [str(self.python), helper, "backend", *common, "--port", str(self.backend_port)]),
                    ("frontend", [str(self.python), helper, "frontend", *common, "--port", str(self.frontend_port), "--strictPort"])]
        try:
            log_directory = Path(self.data_dir) if self.data_dir is not None else self.root / ".aquasmart"
            log_directory.mkdir(parents=True, exist_ok=True)
            for name, command in commands:
                log = (log_directory / f"{name}.log").open("w", encoding="utf-8")
                self.logs.append(log)
                job = WindowsJob()
                self.jobs[name] = job
                process = job.spawn(command, cwd=self.root, env=environment, stdin=subprocess.PIPE,
                                    text=True, encoding="utf-8", stdout=log, stderr=subprocess.STDOUT)
                self.processes.append((name, process))
                process.stdin.write("START\n")
                process.stdin.flush()
            self.wait_ready()
        except BaseException as error:
            self.stop()
            if isinstance(error, KeyboardInterrupt):
                raise
            raise LauncherError("No se completo el arranque. Se cerraron solo los procesos de este intento. Revisa .aquasmart/backend.log y frontend.log; no compartas registros sin revisarlos.") from None

    def wait_ready(self, timeout=45):
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            if any(process.poll() is not None for _, process in self.processes):
                raise LauncherError("Un servicio termino durante el arranque.")
            try:
                status, headers, body = local_response(f"http://{HOST}:{self.backend_port}/monitoring/overview")
                frontend_status, _, page = local_response(self.url)
                if status == frontend_status == 200 and headers.get("X-AquaSmart-Source") == "local" and json.loads(body).get("data_source") == "synthetic" and b"/@vite/client" in page:
                    return
            except (OSError, ValueError, urllib.error.URLError):
                pass
            time.sleep(.3)
        raise LauncherError("Los servicios no estuvieron disponibles a tiempo.")

    @property
    def url(self):
        return f"http://{HOST}:{self.frontend_port}"

    def status(self):
        return [(name, process.poll() is None) for name, process in self.processes]

    def stop(self, grace_timeout=20, force_timeout=5):
        if self.shutdown_report is not None:
            return self.shutdown_report
        report = {"gradual": [], "forced": [], "previously_exited": [], "ports_free": False, "owned_trees_empty": False}
        pending = []
        try:
            for name, process in reversed(self.processes):
                job = self.jobs[name]
                if process.poll() is not None and job.active_count() == 0:
                    report["previously_exited"].append(name)
                    continue
                pending.append((name, process, job))
                try:
                    process.stdin.write("STOP\n")
                    process.stdin.flush()
                except (BrokenPipeError, OSError, ValueError):
                    print(f"{name}: canal de cierre no disponible; esperando salida antes de forzar.")
            deadline = time.monotonic() + grace_timeout
            while pending and time.monotonic() < deadline:
                for item in pending[:]:
                    name, process, job = item
                    if process.poll() is not None and job.active_count() == 0:
                        report["gradual" if process.returncode == 0 else "previously_exited"].append(name)
                        pending.remove(item)
                if pending:
                    try:
                        time.sleep(.1)
                    except KeyboardInterrupt:
                        print("Cierre en curso; se conserva el plazo para completar solicitudes.")
            for name, process, job in pending:
                print(f"{name}: plazo agotado; cierre FORZADO del arbol propio. Revisar solicitudes no confirmadas.")
                report["forced"].append(name)
                job.terminate()
                try:
                    process.wait(timeout=force_timeout)
                except subprocess.TimeoutExpired:
                    # Only our retained Popen handle, never a PID lookup or port owner.
                    process.terminate()
                    try:
                        process.wait(timeout=force_timeout)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait(timeout=force_timeout)
            deadline = time.monotonic() + force_timeout
            while any(job.active_count() for job in self.jobs.values()) and time.monotonic() < deadline:
                time.sleep(.05)
            report["owned_trees_empty"] = all(job.active_count() == 0 for job in self.jobs.values())
        finally:
            for job in self.jobs.values():
                job.close()  # Last-resort containment also covers an unexpected supervisor exit.
            for _, process in self.processes:
                if process.stdin:
                    process.stdin.close()
            for log in self.logs:
                log.close()
        try:
            require_free_ports((self.backend_port, self.frontend_port))
            report["ports_free"] = True
        except LauncherError:
            print("No se confirmo la liberacion de los puertos. No se termina al ocupante; revisar antes de reiniciar.")
        for name in report["gradual"]:
            print(f"{name}: cierre gradual confirmado; servicio y descendientes finalizados.")
        self.shutdown_report = report
        return report


def open_dashboard(url):
    try:
        if webbrowser.open(url):
            return
    except (webbrowser.Error, OSError):
        pass
    print(f"No se pudo abrir el navegador. Abre manualmente {url}")


def supervise(session):
    print(f"AquaSmart disponible: {session.url}")
    print("Reportes, fotos e historial confirmados se guardan en SQLite local. Conserva .aquasmart/incidents.sqlite3.")
    print("DETENER descarta mediciones y alertas IoT temporales. No recupera reportes de versiones anteriores solo en memoria.")
    open_dashboard(session.url)
    finished = threading.Event()

    def monitor():
        reported = set()
        while not finished.wait(2):
            for name, alive in session.status():
                if not alive and name not in reported:
                    print(f"\nATENCION: {name} termino. El otro servicio se conserva. Revisa .aquasmart/{name}.log; no hay reinicio automatico.")
                    reported.add(name)

    threading.Thread(target=monitor, daemon=True).start()
    try:
        while True:
            try:
                command = input("ABRIR navegador | ESTADO | DETENER (descarta telemetria): ").strip().upper()
            except KeyboardInterrupt:
                print("\nNo se detuvo la sesion. Escribe DETENER para confirmar el cierre y descartar telemetria temporal.")
                continue
            except EOFError:
                print("Entrada cerrada. Se cerraran los procesos; se conserva lo confirmado en SQLite y se descarta telemetria temporal.")
                break
            if command == "DETENER":
                break
            if command == "ABRIR":
                open_dashboard(session.url)
            elif command == "ESTADO":
                for name, alive in session.status():
                    print(f"{name}: {'en ejecucion' if alive else 'detenido'}")
    finally:
        finished.set()
        session.stop()
        print("Procesos del lanzador detenidos. No se tocaron servidores ajenos.")


def main():
    try:
        if os.name != "nt" or sys.version_info[:2] != (3, 13):
            raise LauncherError("Este lanzador requiere Windows y Python 3.13.")
        action = sys.argv[1] if len(sys.argv) > 1 else "start"
        if action not in ("start", "install", "check"):
            raise LauncherError("Accion no valida. Usa start, install o check.")
        with project_lock(ROOT):
            node, npm_cli = node_tools(ROOT)
            if action == "install":
                install(ROOT, node, npm_cli)
            else:
                python = check_dependencies(ROOT)
                if action == "check":
                    print("Python 3.13, entorno virtual, Node.js y dependencias verificados. No se iniciaron servicios.")
                else:
                    print("Comprobando puertos. No se detendran sesiones existentes.")
                    print("Reportes confirmados persistentes en SQLite; telemetria temporal. Si el almacenamiento falla, conserva la base y revisa el registro.")
                    session = DemoSession(ROOT, python, node)
                    session.start()
                    try:
                        supervise(session)
                    finally:
                        session.stop()
        return 0
    except LauncherError as error:
        print(f"AquaSmart: {error}")
        return 1
    except KeyboardInterrupt:
        print("Operacion cancelada. No reintentar automaticamente.")
        return 1
    except Exception:
        print("No se pudo completar la operacion. Revisa la instalacion y la guia; no compartas datos privados.")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
