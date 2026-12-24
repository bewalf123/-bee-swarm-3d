"""End-to-end tests for the Milestone M0 dry-run coordinator and CLI."""

from __future__ import annotations

import io
import json
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

from orchestration.coordinator import (
    PolicyViolationError,
    ValidationError,
    run_dry_run,
    sign_owner_approval,
)
from orchestration.coordinator.cli import main as cli_main

REPO_ROOT = Path(__file__).resolve().parents[2]
TEST_KEY = b"dryrun-cli-test-hmac-key-012345"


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
        self.assertEqual(result.authorization_status, "UNVERIFIED_DRY_RUN_ONLY")
        self.assertFalse(result.live_execution_allowed)
        self.assertEqual(result.final_state, "READY_FOR_OWNER_RELEASE")
        self.assertEqual(result.secret_findings_count, 0)
        self.assertTrue(result.secret_scan_complete)
        self.assertEqual(result.secret_scan_skipped_count, 0)
        self.assertEqual(result.budget_snapshot["spent_usd"], 0.0)
        self.assertEqual(result.budget_snapshot["changed_files"], 0)
        self.assertTrue(all(result.policy_checks.values()))

    def test_repo_dry_run_verifies_out_of_band_approval_and_still_blocks_live_execution(self) -> None:
        approval = sign_owner_approval(
            task_id="T-002",
            branch="agent/T-002-orchestration-dry-run",
            approved_by="bewalf123",
            approved_at="2026-12-24T00:25:00Z",
            approval_source="github_owner_comment",
            verification_key=TEST_KEY,
        )
        result = run_dry_run(
            workspace_root=REPO_ROOT,
            queue_dir=REPO_ROOT / "orchestration" / "queue",
            messages_dir=REPO_ROOT / "orchestration" / "messages",
            task_id="T-002",
            scan_secrets=False,
            owner_approval=approval,
            allowlisted_owners={"bewalf123"},
            approval_verification_key=TEST_KEY,
        )
        self.assertEqual(result.authorization_status, "VERIFIED_OUT_OF_BAND_DRY_RUN_ONLY")
        self.assertFalse(result.live_execution_allowed)

        # Mismatched task approval must fail closed.
        wrong_task_approval = sign_owner_approval(
            task_id="T-001",
            branch="agent/T-002-orchestration-dry-run",
            approved_by="bewalf123",
            approved_at="2026-12-24T00:25:00Z",
            approval_source="github_owner_comment",
            verification_key=TEST_KEY,
        )
        with self.assertRaises(PolicyViolationError):
            run_dry_run(
                workspace_root=REPO_ROOT,
                queue_dir=REPO_ROOT / "orchestration" / "queue",
                messages_dir=REPO_ROOT / "orchestration" / "messages",
                task_id="T-002",
                scan_secrets=False,
                owner_approval=wrong_task_approval,
                allowlisted_owners={"bewalf123"},
                approval_verification_key=TEST_KEY,
            )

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
        self.assertFalse(payload["live_execution_allowed"])
        self.assertEqual(payload["final_state"], "READY_FOR_OWNER_RELEASE")

        scan_out = io.StringIO()
        with redirect_stdout(scan_out):
            scan_code = cli_main(["scan-secrets", "--root", str(REPO_ROOT)])
        self.assertEqual(scan_code, 0)
        scan_payload = json.loads(scan_out.getvalue())
        self.assertTrue(scan_payload["ok"])
        self.assertTrue(scan_payload["complete"])
        self.assertEqual(scan_payload["findings_count"], 0)
        self.assertEqual(scan_payload["skipped_files_count"], 0)

    def test_cli_fails_closed_on_invalid_self_authorized_or_ambiguous_queue(self) -> None:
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

            # 2. Setting owner_authorized=True in queue JSON fails closed with PolicyViolationError.
            (q_dir / "bad.json").unlink()
            base_task = json.loads(
                (REPO_ROOT / "orchestration" / "queue" / "example-T-002.dryrun.json").read_text(
                    encoding="utf-8"
                )
            )
            self_auth = dict(base_task)
            self_auth["owner_authorized"] = True
            (q_dir / "self_auth.json").write_text(json.dumps(self_auth), encoding="utf-8")
            with self.assertRaises(PolicyViolationError):
                run_dry_run(
                    workspace_root=root,
                    queue_dir=q_dir,
                    messages_dir=m_dir,
                    scan_secrets=False,
                )

            # 3. Multiple READY tasks without explicit task_id must fail closed.
            (q_dir / "self_auth.json").unlink()
            (q_dir / "t2.json").write_text(json.dumps(base_task), encoding="utf-8")
            task3 = dict(base_task)
            task3["task_id"] = "T-003"
            task3["branch"] = "agent/T-003-second-task"
            (q_dir / "t3.json").write_text(json.dumps(task3), encoding="utf-8")
            with self.assertRaises(ValidationError):
                run_dry_run(
                    workspace_root=root,
                    queue_dir=q_dir,
                    messages_dir=m_dir,
                    scan_secrets=False,
                )

    def test_cli_fails_closed_on_secret_leak_and_incomplete_oversized_scan(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            q_dir = root / "queue"
            m_dir = root / "messages"
            q_dir.mkdir()
            m_dir.mkdir()

            valid_task = (REPO_ROOT / "orchestration" / "queue" / "example-T-002.dryrun.json").read_text(
                encoding="utf-8"
            )
            (q_dir / "task.json").write_text(valid_task, encoding="utf-8")

            # 1. Oversized (>1 MB) clean file exceeding an explicit hard cap must make CLI fail closed.
            big_clean = root / "large_clean.txt"
            big_clean.write_text("safe " * 250_000, encoding="utf-8")
            self.assertGreater(big_clean.stat().st_size, 1_048_576)

            scan_out = io.StringIO()
            with redirect_stdout(scan_out):
                scan_code = cli_main(
                    ["scan-secrets", "--root", str(root), "--max-file-bytes", "1048576"]
                )
            self.assertEqual(scan_code, 1)
            scan_payload = json.loads(scan_out.getvalue())
            self.assertFalse(scan_payload["ok"])
            self.assertFalse(scan_payload["complete"])
            self.assertEqual(scan_payload["skipped_files_count"], 1)

            with self.assertRaises(PolicyViolationError):
                run_dry_run(
                    workspace_root=root,
                    queue_dir=q_dir,
                    messages_dir=m_dir,
                    scan_secrets=True,
                    max_secret_scan_file_bytes=1_048_576,
                )

            # 2. Secret in >1 MB file is detected in default chunked scan and redacted in stderr.
            fake_key = "sk-" + "proj-" + ("QrStUv98" * 4)
            with big_clean.open("a", encoding="utf-8") as fh:
                fh.write(f"\nOPENAI_API_KEY={fake_key}\n")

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
