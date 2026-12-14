"""Workflow is JSON-compatible YAML 1.2: strict syntax/policy checks without new parsers."""
import json
from pathlib import Path
import re
import subprocess
from unittest.mock import Mock
import xml.etree.ElementTree as ET

import pytest
from tools import run_ci

ROOT = Path(__file__).resolve().parents[2]


def test_workflow_syntax_events_permissions_pins_and_single_windows_job():
    workflow = json.loads((ROOT / ".github/workflows/validation.yml").read_text(encoding="utf-8"))
    assert set(workflow["on"]) == {"pull_request", "push", "workflow_dispatch"}
    assert workflow["on"]["pull_request"]["branches"] == ["main"]
    assert workflow["on"]["push"]["branches"] == ["main"]
    assert workflow["permissions"] == {"contents": "read"}
    assert workflow["concurrency"]["cancel-in-progress"] is True
    assert len(workflow["jobs"]) == 1
    job = workflow["jobs"]["windows-validation"]
    assert job["runs-on"] == "windows-2025" and job["timeout-minutes"] <= 30
    uses = [step for step in job["steps"] if "uses" in step]
    assert len(uses) == 3
    assert all(re.fullmatch(r"actions/(checkout|setup-python|setup-node)@[a-f0-9]{40}", step["uses"]) for step in uses)
    assert uses[0]["with"]["persist-credentials"] is False
    commands = "\n".join(step.get("run", "") for step in job["steps"])
    assert "npm ci" in commands and "pip install -r backend/requirements-dev.txt" in commands
    assert "backend/tools/run_ci.py" in commands
    assert "secrets." not in json.dumps(workflow) and "pull_request_target" not in workflow["on"]


@pytest.mark.parametrize("status,count,valid", [("passed", 4, True), ("pending", 4, False), ("passed", 0, False), ("passed", 3, False), ("failed", 4, False)])
def test_ci_rejects_silently_omitted_http_integrations(tmp_path, status, count, valid):
    report = tmp_path / "vitest.json"
    report.write_text(json.dumps({"testResults": [{"name": "C:/ci/frontend/src/App.integration.test.tsx", "assertionResults": [{"status": status} for _ in range(count)]}]}))
    if valid:
        run_ci.verify_frontend_report(report)
    else:
        with pytest.raises(RuntimeError):
            run_ci.verify_frontend_report(report)


@pytest.mark.parametrize("skipped", [0, 1])
def test_ci_requires_native_backend_tests_without_skips(tmp_path, skipped):
    path = tmp_path / "backend.xml"
    root = ET.Element("testsuites")
    ET.SubElement(root, "testsuite", tests="3", failures="0", errors="0", skipped=str(skipped))
    ET.ElementTree(root).write(path)
    if skipped:
        with pytest.raises(RuntimeError):
            run_ci.verify_backend_report(path)
    else:
        run_ci.verify_backend_report(path)


@pytest.mark.parametrize("failure", ["command", "omitted-integrations"])
def test_ci_cleans_up_live_services_when_frontend_validation_fails(monkeypatch, failure):
    running = Mock(backend_port=18091)
    running.stop.return_value = {"forced": [], "ports_free": True, "owned_trees_empty": True}
    monkeypatch.setattr(run_ci, "node_tools", lambda root: ("node.exe", "npm-cli.js"))
    monkeypatch.setattr(run_ci, "check_dependencies", lambda root: "python.exe")
    monkeypatch.setattr(run_ci, "verify_backend_report", Mock())
    monkeypatch.setattr(run_ci, "isolated_ports", lambda: (18091, 15191))
    monkeypatch.setattr(run_ci, "DemoSession", Mock(return_value=running))
    def execute(arguments, *args, **kwargs):
        if "test" in arguments and failure == "command":
            raise subprocess.CalledProcessError(1, ["synthetic-failing-test"])
    monkeypatch.setattr(run_ci, "run", execute)
    monkeypatch.setattr(run_ci, "verify_frontend_report", Mock(side_effect=RuntimeError("Missing HTTP integrations")))
    with pytest.raises((subprocess.CalledProcessError, RuntimeError)):
        run_ci.main()
    running.start.assert_called_once()
    running.stop.assert_called_once()


def test_ci_outer_job_rejects_and_cleans_up_residual_descendants(monkeypatch):
    job, child = Mock(), Mock()
    child.wait.return_value = 0
    job.spawn.return_value = child
    job.active_count.return_value = 1
    monkeypatch.setattr(run_ci, "WindowsJob", Mock(return_value=job))
    monkeypatch.setattr(run_ci.sys, "argv", ["run_ci.py"])
    assert run_ci.entry() == 1
    job.terminate.assert_called_once()
    job.close.assert_called_once()
