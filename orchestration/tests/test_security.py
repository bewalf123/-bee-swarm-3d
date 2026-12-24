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


    def test_environment_variable_placeholder_is_not_a_secret(self) -> None:
        # The imported example config deliberately uses a clearly marked placeholder.
        placeholder = 'GEMINI_API_KEY="MY_GEMINI_API_KEY"\\n'
        self.assertEqual(detect_secrets_in_text(placeholder), [])

        fake_key = "AIza" + ("A" * 35)
        actual_assignment = f'GEMINI_API_KEY="{fake_key}"\\n'
        findings = detect_secrets_in_text(actual_assignment, source=".env.example")
        self.assertTrue(any(f.rule == "google_api_key" for f in findings))

    def test_scan_directory_for_secrets(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "clean.txt").write_text("OPENAI_API_KEY=<set-in-env>\n", encoding="utf-8")
            clean_report = scan_directory_for_secrets(root)
            self.assertTrue(clean_report.ok)
            self.assertTrue(clean_report.complete)
            self.assertEqual(clean_report.findings, ())
            self.assertEqual(clean_report.skipped_files, ())

            fake_key = "sk-" + ("ZzYyXx99" * 4)
            (root / "leak.txt").write_text(f"token={fake_key}\n", encoding="utf-8")
            leak_report = scan_directory_for_secrets(root)
            self.assertFalse(leak_report.ok)
            self.assertTrue(leak_report.complete)
            self.assertEqual(len(leak_report.findings), 1)
            self.assertEqual(leak_report.findings[0].source, "leak.txt")
            self.assertNotIn(fake_key, leak_report.findings[0].redacted_excerpt)

    def test_oversized_file_over_1mb_with_synthetic_secret_is_detected(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fake_openai = "sk-" + "proj-" + ("LmNoPq42" * 4)
            # Construct a >1.2 MB multi-line text file with the synthetic secret near EOF.
            padding_line = ("a" * 1023) + "\n"
            oversized = root / "oversized_log.txt"
            with oversized.open("w", encoding="utf-8") as fh:
                for _ in range(1200):
                    fh.write(padding_line)
                fh.write(f"debug_header={fake_openai}\n")

            self.assertGreater(oversized.stat().st_size, 1_048_576)

            report = scan_directory_for_secrets(root)
            self.assertTrue(report.complete)
            self.assertFalse(report.ok)
            self.assertEqual(len(report.findings), 1)
            self.assertEqual(report.findings[0].source, "oversized_log.txt")
            self.assertEqual(report.findings[0].line_number, 1201)
            self.assertEqual(report.findings[0].rule, "openai_api_key")
            self.assertNotIn(fake_openai, report.findings[0].redacted_excerpt)

    def test_oversized_single_line_secret_across_chunk_boundary_is_detected(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fake_gh = "ghp_" + ("AbCd1234" * 4)
            # Place token straddling the exact 65536-byte chunk boundary on a >1.1 MB single line.
            prefix = "x" * (65_536 - 10)
            suffix = "y" * 1_100_000
            giant_line = root / "minified.txt"
            giant_line.write_text(f"{prefix} {fake_gh} {suffix}", encoding="utf-8")
            self.assertGreater(giant_line.stat().st_size, 1_048_576)

            report = scan_directory_for_secrets(root, chunk_bytes=65_536)
            self.assertTrue(report.complete)
            self.assertFalse(report.ok)
            self.assertEqual(len(report.findings), 1)
            self.assertEqual(report.findings[0].rule, "github_pat")
            self.assertNotIn(fake_gh, report.findings[0].redacted_excerpt)

    def test_file_exceeding_hard_cap_marks_scan_incomplete_not_clean(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            big = root / "huge.txt"
            big.write_text("clean " * 300_000, encoding="utf-8")
            self.assertGreater(big.stat().st_size, 1_048_576)

            report = scan_directory_for_secrets(root, max_file_bytes=1_048_576)
            self.assertFalse(report.complete)
            self.assertFalse(report.ok)
            self.assertEqual(len(report.skipped_files), 1)
            self.assertEqual(report.skipped_files[0].source, "huge.txt")
            self.assertIn("exceeds_max_file_bytes", report.skipped_files[0].reason)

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
