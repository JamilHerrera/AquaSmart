"""Launcher guards and ownership tests: synthetic processes, files and local sockets only."""
import json
from pathlib import Path
import socket
import subprocess
from unittest.mock import Mock

import pytest
from tools import demo_launcher as launcher


@pytest.fixture
def project(tmp_path):
    root = tmp_path / "AquaSmart proyecto con espacios"
    (root / "backend/.venv/Scripts").mkdir(parents=True)
    (root / "frontend").mkdir()
    (root / ".aquasmart").mkdir()
    (root / "backend/.venv/Scripts/python.exe").touch()
    (root / "backend/requirements-dev.txt").write_text("fastapi==0.167.0\n")
    (root / "frontend/package.json").write_text(json.dumps({"dependencies": {}, "devDependencies": {}}))
    return root


def test_project_lock_rejects_second_owner_and_releases(project):
    with launcher.project_lock(project):
        with pytest.raises(launcher.LauncherError, match="activo"):
            with launcher.project_lock(project):
                pytest.fail("Second lock acquired")
    with launcher.project_lock(project):
        pass


def test_occupied_port_is_rejected_without_stopping_its_owner():
    with socket.socket() as owner:
        owner.bind((launcher.HOST, 0))
        owner.listen()
        with pytest.raises(launcher.LauncherError, match="ocupado"):
            launcher.require_free_ports([owner.getsockname()[1]])
        assert owner.getsockname()[1] > 0


@pytest.mark.parametrize("version,valid", [("v24.13.0", True), ("v24.22.3", True), ("v24.12.0", False), ("v25.0.0", False), ("invalid", False)])
def test_node_version_guard(project, monkeypatch, version, valid):
    cli = project / "node_modules/npm/bin/npm-cli.js"
    cli.parent.mkdir(parents=True)
    cli.touch()
    monkeypatch.setattr(launcher.shutil, "which", lambda name: str(project / name))
    monkeypatch.setattr(launcher, "capture", lambda *args: version)
    if valid:
        assert launcher.node_tools(project)[1] == cli
    else:
        with pytest.raises(launcher.LauncherError, match="Node.js"):
            launcher.node_tools(project)


def test_missing_node_has_actionable_message(project, monkeypatch):
    monkeypatch.setattr(launcher.shutil, "which", lambda name: None)
    with pytest.raises(launcher.LauncherError, match="PATH"):
        launcher.node_tools(project)


@pytest.mark.parametrize("python_version,package_version", [([3, 12], "0.167.0"), ([3, 13], "old")])
def test_broken_virtual_environment_is_not_silently_rebuilt(project, monkeypatch, python_version, package_version):
    monkeypatch.setattr(launcher, "capture", lambda *args: json.dumps({"version": python_version, "packages": {"fastapi": package_version}}))
    with pytest.raises(launcher.LauncherError, match="Instalar"):
        launcher.check_dependencies(project)
    assert (project / "backend/.venv/Scripts/python.exe").is_file()


def test_missing_frontend_dependencies_are_rejected(project, monkeypatch):
    (project / "frontend/package.json").write_text(json.dumps({"dependencies": {"react": "19.3.1"}, "devDependencies": {}}))
    monkeypatch.setattr(launcher, "capture", lambda *args: json.dumps({"version": [3, 13], "packages": {"fastapi": "0.167.0"}}))
    with pytest.raises(launcher.LauncherError, match="frontend"):
        launcher.check_dependencies(project)


def test_install_refuses_active_ports_before_changing_dependencies(project, monkeypatch):
    run = Mock()
    monkeypatch.setattr(launcher.subprocess, "run", run)
    monkeypatch.setattr(launcher, "require_free_ports", Mock(side_effect=launcher.LauncherError("ocupado")))
    with pytest.raises(launcher.LauncherError):
        launcher.install(project, Path("node.exe"), Path("npm-cli.js"))
    run.assert_not_called()


def test_install_keeps_existing_environment_and_uses_argument_lists(project, monkeypatch):
    (project / "frontend/.env.local").write_text("FAKE-private-setting-do-not-overwrite")
    run = Mock()
    monkeypatch.setattr(launcher.subprocess, "run", run)
    monkeypatch.setattr(launcher, "capture", Mock(return_value=""))
    monkeypatch.setattr(launcher, "check_dependencies", Mock())
    monkeypatch.setattr(launcher, "require_free_ports", Mock())
    launcher.install(project, Path("node.exe"), Path("npm-cli.js"))
    assert [call.args[0][1] for call in run.call_args_list] == ["-m", "npm-cli.js", "npm-cli.js"]
    assert "FAKE-private-setting" in (project / "frontend/.env.local").read_text()
    assert all(call.kwargs["cwd"].is_relative_to(project) for call in run.call_args_list)
    assert all(call.kwargs["env"]["VITE_API_BASE_URL"] == "http://127.0.0.1:8000" for call in run.call_args_list)


def process(alive=True):
    instance = Mock()
    instance.poll.return_value = None if alive else 0
    instance.returncode = None if alive else 0
    return instance


@pytest.fixture(autouse=True)
def fake_job_ownership(monkeypatch):
    class FakeJob:
        def __init__(self):
            self.child = None
        def spawn(self, arguments, **kwargs):
            self.child = launcher.subprocess.Popen(arguments, **kwargs)
            def write(line):
                if line == "STOP\n":
                    self.child.poll.return_value = 0
                    self.child.returncode = 0
            self.child.stdin.write.side_effect = write
            return self.child
        def active_count(self):
            return 0
        def terminate(self):
            self.child.terminate()
        def close(self):
            pass
    monkeypatch.setattr(launcher, "WindowsJob", FakeJob)


def test_session_uses_local_only_commands_and_stops_only_owned_processes(project, monkeypatch):
    backend, frontend, unrelated = process(), process(), process()
    spawn = Mock(side_effect=[backend, frontend])
    monkeypatch.setattr(launcher.subprocess, "Popen", spawn)
    monkeypatch.setattr(launcher, "require_free_ports", Mock())
    session = launcher.DemoSession(project, Path("python.exe"), Path("node.exe"))
    monkeypatch.setattr(session, "wait_ready", Mock())
    session.start()
    assert all(call.kwargs["env"]["AQUASMART_DATA_SOURCE"] == "local" for call in spawn.call_args_list)
    assert all(launcher.HOST in call.args[0] for call in spawn.call_args_list)
    assert "--reload" not in spawn.call_args_list[0].args[0]
    assert "--strictPort" in spawn.call_args_list[1].args[0]
    session.stop()
    backend.terminate.assert_not_called()
    frontend.terminate.assert_not_called()
    assert backend.stdin.write.call_args.args == ("STOP\n",)
    assert frontend.stdin.write.call_args.args == ("STOP\n",)
    assert session.shutdown_report["forced"] == []
    unrelated.terminate.assert_not_called()


@pytest.mark.parametrize("failure", [launcher.LauncherError("synthetic startup failure"), KeyboardInterrupt()])
def test_incomplete_start_cleans_up_owned_children(project, monkeypatch, failure):
    child = process()
    monkeypatch.setattr(launcher, "require_free_ports", Mock())
    monkeypatch.setattr(launcher.subprocess, "Popen", Mock(side_effect=[child, failure]))
    session = launcher.DemoSession(project, Path("python.exe"), Path("node.exe"))
    with pytest.raises((launcher.LauncherError, KeyboardInterrupt)):
        session.start()
    child.terminate.assert_not_called()
    assert child.stdin.write.call_args.args == ("STOP\n",)
    assert all(log.closed for log in session.logs)


def test_readiness_requires_local_source_and_real_frontend(project, monkeypatch):
    session = launcher.DemoSession(project, Path("python.exe"), Path("node.exe"))
    session.processes = [("backend", process()), ("frontend", process())]
    responses = iter([(200, {"X-AquaSmart-Source": "remote"}, b'{"data_source":"synthetic"}'), (200, {}, b'/@vite/client')])
    monkeypatch.setattr(launcher, "local_response", lambda url: next(responses))
    monkeypatch.setattr(launcher.time, "monotonic", Mock(side_effect=[0, 0, 2]))
    monkeypatch.setattr(launcher.time, "sleep", Mock())
    with pytest.raises(launcher.LauncherError, match="tiempo"):
        session.wait_ready(timeout=1)


def test_exited_process_is_never_terminated(project):
    session = launcher.DemoSession(project, Path("python.exe"), Path("node.exe"))
    child = process(alive=False)
    session.processes = [("backend", child)]
    session.jobs = {"backend": launcher.WindowsJob()}
    session.stop()
    child.terminate.assert_not_called()


def test_ctrl_c_requires_explicit_stop_and_browser_failure_keeps_session(project, monkeypatch, capsys):
    session = Mock(url="http://127.0.0.1:5173")
    session.status.return_value = [("backend", True), ("frontend", True)]
    monkeypatch.setattr(launcher.webbrowser, "open", Mock(side_effect=OSError("fake")))
    monkeypatch.setattr("builtins.input", Mock(side_effect=[KeyboardInterrupt(), "ESTADO", "DETENER"]))
    launcher.supervise(session)
    session.stop.assert_called_once()
    output = capsys.readouterr().out
    assert "No se detuvo la sesion" in output
    assert "Escribe DETENER para confirmar el cierre" in output
    assert "Abre manualmente" in output


def test_command_errors_do_not_echo_raw_output(project, monkeypatch):
    monkeypatch.setattr(launcher.subprocess, "check_output", Mock(side_effect=subprocess.CalledProcessError(1, "fake", output="FAKE-private-value")))
    with pytest.raises(launcher.LauncherError) as error:
        launcher.capture(["fake"], project)
    assert "FAKE-private-value" not in str(error.value)


@pytest.mark.parametrize("broken_pipe", [False, True])
def test_shutdown_timeout_forces_only_the_retained_job(project, monkeypatch, capsys, broken_pipe):
    child, unrelated = process(), process()
    if broken_pipe:
        child.stdin.write.side_effect = BrokenPipeError("FAKE-private-value")
    job = Mock()
    job.active_count.return_value = 1
    def force():
        child.poll.return_value = 1
        child.returncode = 1
        job.active_count.return_value = 0
    job.terminate.side_effect = force
    session = launcher.DemoSession(project, Path("python.exe"), Path("node.exe"), ports=(1, 2))
    session.processes, session.jobs = [("backend", child)], {"backend": job}
    monkeypatch.setattr(launcher, "require_free_ports", Mock())
    report = session.stop(grace_timeout=0, force_timeout=0)
    assert report["forced"] == ["backend"] and report["owned_trees_empty"]
    job.terminate.assert_called_once()
    unrelated.terminate.assert_not_called()
    assert "FORZADO" in capsys.readouterr().out


def test_port_reuse_is_reported_without_terminating_the_new_owner(project, monkeypatch):
    child, unrelated = process(alive=False), process()
    session = launcher.DemoSession(project, Path("python.exe"), Path("node.exe"))
    session.processes = [("backend", child)]
    session.jobs = {"backend": launcher.WindowsJob()}
    monkeypatch.setattr(launcher, "require_free_ports", Mock(side_effect=launcher.LauncherError("ocupado")))
    assert session.stop()["ports_free"] is False
    unrelated.terminate.assert_not_called()


def test_shutdown_is_idempotent_and_closes_logs_once(project):
    child = process(alive=False)
    session = launcher.DemoSession(project, Path("python.exe"), Path("node.exe"), ports=(1, 2))
    job = launcher.WindowsJob()
    session.processes, session.jobs = [("backend", child)], {"backend": job}
    log = Mock()
    session.logs = [log]
    first = session.stop()
    assert session.stop() is first
    log.close.assert_called_once()
    child.terminate.assert_not_called()
