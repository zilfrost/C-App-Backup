#!/usr/bin/env python3
"""Self-contained Python/PyInstaller launcher for Automotive Embedded Learning App."""

from __future__ import annotations

import argparse
import os
import signal
import subprocess
import sys
import webbrowser
from pathlib import Path

APP_NAME = "automotive-learning-launcher"
APP_VERSION = "1.0.0"

REQUIRED_DIRS = [
    "content/schema",
    "content/modules",
    "content/quizzes",
    "src/app",
    "src/components",
    "src/core",
    "firmware/startup",
    "firmware/drivers",
    "firmware/apps",
    "simulators",
    "tools",
    "docs",
    "tests/unit",
    "tests/e2e",
]


def resolve_workspace_root() -> Path:
    if getattr(sys, "frozen", False):
        exe_dir = Path(sys.executable).resolve().parent
        if (exe_dir / "package.json").exists():
            return exe_dir
        if (exe_dir.parent / "package.json").exists():
            return exe_dir.parent
    script_root = Path(__file__).resolve().parent.parent
    if (script_root / "package.json").exists():
        return script_root
    return Path.cwd()


def ensure_workspace_tree(root: Path) -> None:
    for rel in REQUIRED_DIRS:
        (root / rel).mkdir(parents=True, exist_ok=True)


def build_isolated_env(root: Path) -> dict[str, str]:
    env = os.environ.copy()
    tool_bins = [
        str(root / ".tools" / "arm-toolchain" / "bin"),
        str(root / ".tools" / "mingw" / "bin"),
        str(root / ".tools" / "python"),
        str(root / ".tools" / "python" / "Scripts"),
    ]
    existing = env.get("PATH", "")
    env["PATH"] = os.pathsep.join(tool_bins + ([existing] if existing else []))
    return env


def run_bootstrap(root: Path, check_only: bool, force_download: bool) -> int:
    bootstrap = root / "tools" / "bootstrap.ps1"
    if not bootstrap.exists():
        print(f"[WARN] Missing bootstrap script: {bootstrap}", file=sys.stderr)
        return 1

    cmd = ["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(bootstrap)]
    if check_only:
        cmd.append("-CheckOnly")
    if force_download:
        cmd.append("-ForceDownload")
    return subprocess.run(cmd, cwd=root, check=False).returncode


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog=APP_NAME,
        description="Self-contained launcher & toolchain bootstrap for Automotive Embedded Learning App.",
    )
    parser.add_argument("--version", action="version", version=f"{APP_NAME} v{APP_VERSION}")
    parser.add_argument("--check-only", action="store_true", help="Verify workspace and .tools/ without starting UI")
    parser.add_argument("--force-download", action="store_true", help="Re-download portable toolchains into .tools/")
    parser.add_argument("--port", type=int, default=3000, help="Port for Next.js dashboard (default: 3000)")
    parser.add_argument("--no-browser", action="store_true", help="Do not automatically open the browser")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    root = resolve_workspace_root()
    print(f"==> Automotive Embedded Learning App ({APP_NAME} v{APP_VERSION})")
    print(f"    Workspace: {root}")

    ensure_workspace_tree(root)
    rc = run_bootstrap(root, args.check_only, args.force_download)
    if args.check_only:
        return rc

    env = build_isolated_env(root)
    npm_cmd = "npm.cmd" if os.name == "nt" else "npm"
    subcmd = "start" if (root / ".next").exists() else "dev"

    proc = subprocess.Popen(
        [npm_cmd, "run", subcmd, "--", "-p", str(args.port)],
        cwd=root,
        env=env,
    )

    def _handle_sig(_signum: int, _frame: object) -> None:
        print("\n[INFO] Shutting down dashboard...")
        proc.terminate()

    signal.signal(signal.SIGINT, _handle_sig)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, _handle_sig)

    if not args.no_browser:
        webbrowser.open(f"http://localhost:{args.port}")

    return proc.wait()


if __name__ == "__main__":
    raise SystemExit(main())
