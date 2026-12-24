"""CLI entrypoint for safe Milestone M0 dry-run validation and local secret scanning."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Sequence

from .dry_run import DEFAULT_DRY_RUN_LEASE_TTL_SECONDS, run_dry_run
from .errors import OrchestrationError
from .security import redact_secrets, scan_directory_for_secrets


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python3 -m orchestration.coordinator.cli",
        description="Safe Milestone M0 dry-run coordinator CLI (no model API calls or file writes).",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    dry = subparsers.add_parser(
        "dry-run",
        help="Validate queue/messages, run bounded FSM + lease + policy checks without side effects.",
    )
    dry.add_argument(
        "--workspace",
        type=Path,
        default=Path("."),
        help="Repository root directory (default: current directory).",
    )
    dry.add_argument(
        "--queue-dir",
        type=Path,
        default=Path("orchestration/queue"),
        help="Directory containing task envelope JSON files.",
    )
    dry.add_argument(
        "--messages-dir",
        type=Path,
        default=Path("orchestration/messages"),
        help="Directory containing agent message JSON files.",
    )
    dry.add_argument(
        "--task-id",
        type=str,
        default=None,
        help="Specific READY task ID to simulate (required if multiple READY tasks exist).",
    )
    dry.add_argument(
        "--lease-ttl",
        type=int,
        default=DEFAULT_DRY_RUN_LEASE_TTL_SECONDS,
        help="Lease TTL in seconds (default: 300).",
    )
    dry.add_argument(
        "--skip-secret-scan",
        action="store_true",
        help="Skip workspace secret scan (not recommended except in isolated unit tests).",
    )

    scan = subparsers.add_parser(
        "scan-secrets",
        help="Scan a directory in bounded chunks for accidental API keys, tokens, or private keys.",
    )
    scan.add_argument(
        "--root",
        type=Path,
        default=Path("."),
        help="Directory to scan (default: current directory).",
    )
    scan.add_argument(
        "--max-file-bytes",
        type=int,
        default=50 * 1024 * 1024,
        help="Hard per-file byte cap (files above cap mark scan incomplete; default: 50 MiB).",
    )

    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)

    if args.command == "dry-run":
        try:
            result = run_dry_run(
                workspace_root=args.workspace,
                queue_dir=args.queue_dir,
                messages_dir=args.messages_dir,
                task_id=args.task_id,
                lease_ttl_seconds=args.lease_ttl,
                scan_secrets=not args.skip_secret_scan,
            )
        except OrchestrationError as exc:
            error_payload = {
                "ok": False,
                "error_type": type(exc).__name__,
                "error": redact_secrets(str(exc)),
            }
            print(json.dumps(error_payload, indent=2), file=sys.stderr)
            return 1

        print(json.dumps(result.to_dict(), indent=2))
        return 0

    if args.command == "scan-secrets":
        report = scan_directory_for_secrets(args.root, max_file_bytes=args.max_file_bytes)
        payload = {
            "ok": report.ok,
            "complete": report.complete,
            "root": str(args.root.resolve()),
            "scanned_files": report.scanned_files,
            "findings_count": len(report.findings),
            "findings": [
                {
                    "source": f.source,
                    "line_number": f.line_number,
                    "rule": f.rule,
                    "redacted_excerpt": f.redacted_excerpt,
                }
                for f in report.findings
            ],
            "skipped_files_count": len(report.skipped_files),
            "skipped_files": [
                {
                    "source": s.source,
                    "reason": s.reason,
                    "size_bytes": s.size_bytes,
                }
                for s in report.skipped_files
            ],
        }
        print(json.dumps(payload, indent=2))
        return 0 if report.ok else 1

    return 2


if __name__ == "__main__":
    raise SystemExit(main())
