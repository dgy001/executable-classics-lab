#!/usr/bin/env python3
"""Manage MOTIF as a launchd-owned user service on macOS."""

from __future__ import annotations

import argparse
import json
import os
import plistlib
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LABEL = "com.codex.motif"
DOMAIN = f"gui/{os.getuid()}/{LABEL}"
GUI_DOMAIN = f"gui/{os.getuid()}"
PYTHON = "/opt/homebrew/bin/python3"
STDOUT_LOG = "/tmp/com.codex.motif.stdout.log"
STDERR_LOG = "/tmp/com.codex.motif.stderr.log"
HEALTH_URL = "http://127.0.0.1:4193/api/health"
PLIST_PATH = Path.home() / "Library" / "LaunchAgents" / f"{LABEL}.plist"


def launchctl_print() -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["launchctl", "print", DOMAIN],
        check=False,
        capture_output=True,
        text=True,
    )


def health() -> dict | None:
    try:
        with urllib.request.urlopen(HEALTH_URL, timeout=2) as response:
            return json.load(response)
    except (OSError, urllib.error.URLError, json.JSONDecodeError):
        return None


def status() -> bool:
    job = launchctl_print()
    payload = health()
    if job.returncode == 0 and payload:
        print(
            f"running · {payload['people']} people · "
            f"{payload['associations']} social edges · {payload['kinships']} kinship edges"
        )
        return True
    print("stopped")
    return False


def install_plist() -> None:
    PLIST_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "Label": LABEL,
        "ProgramArguments": [PYTHON, str(ROOT / "server" / "app.py"), "--port", "4193"],
        "WorkingDirectory": str(ROOT),
        "RunAtLoad": True,
        "KeepAlive": True,
        "StandardOutPath": STDOUT_LOG,
        "StandardErrorPath": STDERR_LOG,
        "EnvironmentVariables": {
            "PATH": "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin",
            "HOME": str(Path.home()),
            "CODEX_HOME": str(Path.home() / ".codex"),
            "PYTHONUNBUFFERED": "1",
        },
    }
    temporary = PLIST_PATH.with_suffix(".plist.tmp")
    with temporary.open("wb") as handle:
        plistlib.dump(payload, handle, sort_keys=True)
    os.chmod(temporary, 0o600)
    temporary.replace(PLIST_PATH)


def start() -> None:
    if status():
        return
    subprocess.run(["npm", "run", "build"], cwd=ROOT, check=True)
    install_plist()
    subprocess.run(["launchctl", "bootstrap", GUI_DOMAIN, str(PLIST_PATH)], check=True)
    for _ in range(150):
        if health():
            status()
            return
        time.sleep(0.1)
    raise SystemExit(f"service did not become healthy; inspect {STDERR_LOG}")


def stop() -> None:
    if launchctl_print().returncode != 0:
        print("stopped")
        return
    result = subprocess.run(["launchctl", "bootout", DOMAIN], check=False, capture_output=True, text=True)
    if result.returncode != 0:
        subprocess.run(["launchctl", "remove", LABEL], check=True)
    print("stopped")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=("start", "status", "stop"))
    args = parser.parse_args()
    if args.command == "start":
        start()
    elif args.command == "stop":
        stop()
    elif not status():
        raise SystemExit(1)


if __name__ == "__main__":
    main()
