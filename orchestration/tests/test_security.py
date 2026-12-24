"""Unit tests for security guards, secret detection/redaction, and dry-run policy."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from orchestration.coordinator import (
    DryRunPolicy,
    PolicyViolationError,
    assert_safe_feature_branch,
    assert_within_workspace,
    detect_secrets_in_text,
    redact_secrets,
    scan_directory_for_secrets,
)


class TestSecurityGuards(unittest.TestCase):
    def test_branch_protection_guard(self) -> None:
        self.assertEqual(
            assert_safe_feature_branch("agent/T-002-orchestration-dry-run"),
            "agent/T-002-orchestration-dry-run",
        )
        for bad in ("main", "master", "HEAD", "feat/something", "agent/a..b", "agent/bad.lock", ""):
            with self.assertRaises(PolicyViolationError, msg=f"Should reject branch {bad!r}"):
                assert_safe_feature_branch(bad)

    def test_workspace_confinement(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ok_path = assert_within_workspace(root, "orchestration/queue/task.json")
            self.assertTrue(str(ok_path).startswith(str(root.resolve())))

            for escape in ("../outside.txt", "orchestration/../../outside.txt", "/etc/passwd"):
                with self.assertRaises(PolicyViolationError):
                    assert_within_workspace(root, escape)

    def test_secret_detection_and_redaction(self) -> None:
        # Assemble synthetic token strings at runtime so no literal secret exists in source.
        fake_openai = "sk-" + "proj-" + ("AbCdEf12" * 4)
        fake_gh = "ghp_" + ("1234abcd" * 4)
        sample = f"Authorization: Bearer {fake_openai}\nGH={fake_gh}\n"

        findings = detect_secrets_in_text(sample, source="test.log")
        rules = {f.rule for f in findings}
        self.assertIn("openai_api_key", rules)
        self.assertIn("github_pat", rules)
        for finding in findings:
            self.assertNotIn(fake_openai, finding.redacted_excerpt)
            self.assertNotIn(fake_gh, finding.redacted_excerpt)

        redacted = redact_secrets(sample)
        self.assertNotIn(fake_openai, redacted)
        self.assertNotIn(fake_gh, redacted)
        self.assertIn("[REDACTED_SECRET]", redacted)

    def test_scan_directory_for_secrets(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "clean.txt").write_text("OPENAI_API_KEY=<set-in-env>\n", encoding="utf-8")
            self.assertEqual(scan_directory_for_secrets(root), [])

            fake_key = "sk-" + ("ZzYyXx99" * 4)
            (root / "leak.txt").write_text(f"token={fake_key}\n", encoding="utf-8")
            findings = scan_directory_for_secrets(root)
            self.assertEqual(len(findings), 1)
            self.assertEqual(findings[0].source, "leak.txt")
            self.assertNotIn(fake_key, findings[0].redacted_excerpt)

    def test_dry_run_policy_blocks_all_forbidden_operations(self) -> None:
        policy = DryRunPolicy()
        with self.assertRaises(PolicyViolationError):
            policy.forbid_model_api_call("openai", "/v1/responses")
        with self.assertRaises(PolicyViolationError):
            policy.forbid_agent_shell_command("git push origin main")
        with self.assertRaises(PolicyViolationError):
            policy.forbid_game_source_write("src/App.tsx")
        with self.assertRaises(PolicyViolationError):
            policy.forbid_game_source_write("orchestration/queue/x.json")
        with self.assertRaises(PolicyViolationError):
            policy.forbid_merge_or_release("main", action="release")


if __name__ == "__main__":
    unittest.main()
