"""Starts the PLM Research Management System on this computer:  python run.py

First run: downloads the packages the app needs. Later runs start right away,
and download again only when package.json or package-lock.json has changed.
Press Ctrl+C to stop.
"""
import hashlib
import re
import shutil
import subprocess
import sys
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
URL = "http://localhost:5181/"
NODE_NEEDED = 24
STAMP = ROOT / "node_modules" / ".run-py-stamp"  # remembers which package files were installed


def fingerprint():
    files = [ROOT / "package.json", ROOT / "package-lock.json", *sorted(ROOT.glob("*/package.json"))]
    digest = hashlib.sha256()
    for f in files:
        if f.exists():
            digest.update(f.read_bytes())
    return digest.hexdigest()


def find_npm():
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        sys.exit(f"Node.js is not installed. Install version {NODE_NEEDED} LTS from https://nodejs.org, open a new terminal, then run this again.")
    version = subprocess.run([node, "--version"], capture_output=True, text=True).stdout.strip()
    major = re.match(r"v(\d+)", version)
    if not major or int(major.group(1)) < NODE_NEEDED:
        sys.exit(f"Node.js {version} is too old. Install version {NODE_NEEDED} LTS from https://nodejs.org, then run this again.")
    return npm


def install_if_needed(npm):
    if STAMP.exists() and STAMP.read_text() == fingerprint():
        print("Packages are already downloaded.")
        return
    print("Downloading the packages the app needs. This can take a few minutes the first time...")
    if subprocess.run([npm, "install"], cwd=ROOT).returncode:
        sys.exit("The download failed. Check your internet connection and the message above, then run this again.")
    STAMP.write_text(fingerprint())


def already_running():
    try:
        with urllib.request.urlopen(URL, timeout=3) as page:
            return b"PLM Research Management System" in page.read()
    except OSError:
        return False


def main():
    if already_running():
        print(f"The app is already running. Opening {URL}")
        webbrowser.open(URL)
        return 0
    npm = find_npm()
    install_if_needed(npm)
    print(f"Starting the app at {URL} (press Ctrl+C to stop)")
    try:
        return subprocess.run([npm, "run", "dev", "--workspace", "client", "--", "--open"], cwd=ROOT).returncode
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
