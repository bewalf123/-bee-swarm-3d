"""End-to-end tests for the Milestone M0 dry-run coordinator and CLI."""

from __future__ import annotations

import io
import json
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

from orchestration.coordinator import PolicyViolationError, ValidationError, run_dry_run
from orchestration.coordinator.cli import main as cli_main

REPO_ROOT = Path(__file__).resolve().parents[2]


class TestDryRunAndCli(unittest.TestCase):
    def test_repo_dry_run_succeeds_without_side_effects(self) -> None:
        result = run_dry_run(
            workspace_root=REPO_ROOT,
            queue_dir=REPO_ROOT / "orchestration" / "queue",
            messages_dir=REPO_ROOT / "orchestration" / "messages",
            task_id="T-002",
            scan_secrets=True,
        )
        self.assertTrue(result.ok)
        self.assertEqual(result.selected_task_id, "T-002")
        self.assertEqual(result.selected_branch, "agent/T-002-orchestration-dry-run")
        self.assertEqual(result.final_state, "READY_FOR_OWNER_RELEASE")
        self.assertEqual(result.secret_findings_count, 0)
        self.assertEqual(result.budget_snapshot["spent_usd"], 0.0)
        self.assertEqual(result.budget_snapshot["changed_files"], 0)
        self.assertTrue(all(result.policy_checks.values()))

    def test_cli_dry_run_and_secret_scan_exit_zero(self) -> None:
        stdout = io.StringIO()
        stderr = io.StringIO()
        with redirect_stdout(stdout), redirect_stderr(stderr):
            code = cli_main(
                [
                    "dry-run",
                    "--workspace",
                    str(REPO_ROOT),
                    "--queue-dir",
                    str(REPO_ROOT / "orchestration" / "queue"),
                    "--messages-dir",
                    str(REPO_ROOT / "orchestration" / "messages"),
                ]
            )
        self.assertEqual(code, 0, msg=stderr.getvalue())
        payload = json.loads(stdout.getvalue())
        self.assertTrue(payload["ok"])
        self.assertEqual(payload["mode"], "dry-run")
        self.assertEqual(payload["final_state"], "READY_FOR_OWNER_RELEASE")

        scan_out = io.StringIO()
        with redirect_stdout(scan_out):
            scan_code = cli_main(["scan-secrets", "--root", str(REPO_ROOT)])
        self.assertEqual(scan_code, 0)
        scan_payload = json.loads(scan_out.getvalue())
        self.assertEqual(scan_payload["findings_count"], 0)

    def test_cli_fails_closed_on_invalid_envelope_or_unauthorized_task(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            q_dir = root / "queue"
            m_dir = root / "messages"
            q_dir.mkdir()
            m_dir.mkdir()

            # 1. Invalid JSON envelope fails closed.
            (q_dir / "bad.json").write_text('{"task_id": "T-999"}', encoding="utf-8")
            stderr = io.StringIO()
            with redirect_stderr(stderr):
                code = cli_main(
                    [
                        "dry-run",
                        "--workspace",
                        str(root),
                        "--queue-dir",
                        str(q_dir),
                        "--messages-dir",
                        str(m_dir),
                        "--skip-secret-scan",
                    ]
                )
            self.assertEqual(code, 1)
            err_payload = json.loads(stderr.getvalue())
            self.assertFalse(err_payload["ok"])
            self.assertEqual(err_payload["error_type"], "ValidationError")

            # 2. Unauthorized task fails closed.
            (q_dir / "bad.json").unlink()
            valid_unauth = json.loads(
                (REPO_ROOT / "orchestration" / "queue" / "example-T-002.dryrun.json").read_text(
                    encoding="utf-8"
                )
            )
            valid_unauth["owner_authorized"] = False
            (q_dir / "unauth.json").write_text(json.dumps(valid_unauth), encoding="utf-8")
            with self.assertRaises(PolicyViolationError):
                run_dry_run(
                    workspace_root=root,
                    queue_dir=q_dir,
                    messages_dir=m_dir,
                    scan_secrets=False,
                )

    def test_cli_fails_closed_and_redacts_secret_in_error(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            q_dir = root / "queue"
            m_dir = root / "messages"
            q_dir.mkdir()
            m_dir.mkdir()

            fake_key = "sk-" + "proj-" + ("QrStUv98" * 4)
            (root / "leaked.env").write_text(f"OPENAI_API_KEY={fake_key}\n", encoding="utf-8")
            valid_task = (REPO_ROOT / "orchestration" / "queue" / "example-T-002.dryrun.json").read_text(
                encoding="utf-8"
            )
            (q_dir / "task.json").write_text(valid_task, encoding="utf-8")

            stderr = io.StringIO()
            with redirect_stderr(stderr):
                code = cli_main(
                    [
                        "dry-run",
                        "--workspace",
                        str(root),
                        "--queue-dir",
                        str(q_dir),
                        "--messages-dir",
                        str(m_dir),
                    ]
                )
            self.assertEqual(code, 1)
            self.assertNotIn(fake_key, stderr.getvalue())


if __name__ == "__main__":
    unittest.main()
