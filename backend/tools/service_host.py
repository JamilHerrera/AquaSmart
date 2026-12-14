"""Private stdin control for owned services; no shutdown HTTP endpoint or console signals."""
import argparse
from pathlib import Path
import subprocess
import sys
import threading

from windows_job import join_inherited_job


def watch_stop(stopping):
    for line in sys.stdin:
        if line.strip() == "STOP":
            break
    stopping.set()  # EOF is also a cooperative shutdown request.


def backend(root, host, port, stopping):
    sys.path.insert(0, str(root / "backend"))
    import uvicorn
    server = uvicorn.Server(uvicorn.Config("app.main:app", host=host, port=port, workers=1,
                                         access_log=False, timeout_graceful_shutdown=None))

    def request_stop():
        stopping.wait()
        server.should_exit = True

    threading.Thread(target=request_stop, daemon=True).start()
    server.run()  # Waits for active requests and lifespan; parent owns the total deadline.
    if not server.started:
        return 1
    return 0


def frontend(root, node, port, stopping):
    child = subprocess.Popen([node, str(root / "backend/tools/vite_service.mjs"), str(root / "frontend"), str(port)],
                             cwd=root / "frontend", stdin=subprocess.PIPE, text=True, encoding="utf-8")
    # Membership is inherited from this host before any descendant is created.
    while child.poll() is None:
        if stopping.wait(.1):
            try:
                child.stdin.write("STOP\n")
                child.stdin.flush()
            except (BrokenPipeError, OSError):
                pass
            break
    result = child.wait()
    child.stdin.close()
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("kind", choices=("backend", "frontend"))
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--host", choices=("127.0.0.1",), required=True)
    parser.add_argument("--port", type=int, required=True)
    parser.add_argument("--node", required=True)
    parser.add_argument("--job-handle", type=int, required=True)
    parser.add_argument("--strictPort", action="store_true")
    options = parser.parse_args()
    join_inherited_job(options.job_handle)
    if sys.stdin.readline().strip() != "START":
        return 0
    stopping = threading.Event()
    threading.Thread(target=watch_stop, args=(stopping,), daemon=True).start()
    if options.kind == "backend":
        code = backend(options.root, options.host, options.port, stopping)
    else:
        code = frontend(options.root, options.node, options.port, stopping)
    if code == 0 and stopping.is_set():
        print("Servicio: cierre gradual completado.", flush=True)
    return code


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception:
        print("Servicio: fallo interno; detalles omitidos. Revisar configuracion y dependencias.", flush=True)
        raise SystemExit(1)
