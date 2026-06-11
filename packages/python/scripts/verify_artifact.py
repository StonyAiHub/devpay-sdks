#!/usr/bin/env python3
"""Verify the built wheel + sdist in ``dist/`` before publish.

Asserts (mirrors the Node SDK's verify-tarball.mjs posture):
  - The wheel contains ONLY ``platico/`` package files + the ``.dist-info``
    metadata dir — no tests, examples, scripts, or stray modules.
  - ``platico/py.typed`` is shipped (PEP 561).
  - The sdist contains ONLY the source package + README/LICENSE/CHANGELOG/
    pyproject/PKG-INFO — no tests, examples, CI, scripts, venv, or VCS dirs.
  - No compiled artifacts (``.pyc``, ``__pycache__``).
  - Size caps on both archives.

Usage:
    python -m build
    python scripts/verify_artifact.py            # inspects ./dist
    python scripts/verify_artifact.py path/to/dist

Exits 0 on success; non-zero with a GitHub Actions ``::error::`` annotation
on failure.
"""

from __future__ import annotations

import re
import sys
import tarfile
import zipfile
from pathlib import Path

MAX_WHEEL_BYTES = 200 * 1024
MAX_SDIST_BYTES = 200 * 1024

# Files allowed at the sdist root (besides the source package + metadata).
# .gitignore is always bundled by hatchling's sdist builder for reproducibility —
# it carries only ignore patterns (no code, no secrets).
SDIST_ROOT_ALLOWED = {
    "README.md",
    "LICENSE",
    "CHANGELOG.md",
    "pyproject.toml",
    "PKG-INFO",
    ".gitignore",
}

# Anything matching these inside an artifact is an immediate failure.
FORBIDDEN_SUBSTRINGS = (
    "/tests/",
    "/test/",
    "/examples/",
    "/scripts/",
    "/.github/",
    "/.venv/",
    "/.git/",
    "__pycache__",
)


def fail(msg: str) -> None:
    print(f"::error::{msg}", file=sys.stderr)
    sys.exit(1)


def ok(msg: str) -> None:
    print(f"✓ {msg}")


def read_version(root: Path) -> str:
    text = (root / "src" / "platico" / "_version.py").read_text(encoding="utf-8")
    match = re.search(r'__version__\s*=\s*"([^"]+)"', text)
    if not match:
        fail("Could not read __version__ from src/platico/_version.py")
    return match.group(1)  # type: ignore[union-attr]


def check_forbidden(names: list[str], label: str) -> None:
    for name in names:
        normalized = "/" + name
        for bad in FORBIDDEN_SUBSTRINGS:
            if bad in normalized or name.endswith(".pyc"):
                fail(f"{label}: forbidden entry present: {name}")


def verify_wheel(path: Path, version: str) -> None:
    if path.stat().st_size > MAX_WHEEL_BYTES:
        fail(f"Wheel {path.name} is {path.stat().st_size} bytes > {MAX_WHEEL_BYTES} cap.")
    with zipfile.ZipFile(path) as zf:
        names = [n for n in zf.namelist() if not n.endswith("/")]
    distinfo = f"platico-{version}.dist-info/"
    for name in names:
        if not (name.startswith("platico/") or name.startswith(distinfo)):
            fail(f"Wheel contains unexpected entry outside platico/: {name}")
    check_forbidden(names, "wheel")
    if "platico/py.typed" not in names:
        fail("Wheel is missing platico/py.typed (PEP 561 marker).")
    ok(f"Wheel {path.name}: {len(names)} entries, all under platico/ + {distinfo}")
    ok("Wheel ships py.typed")


def verify_sdist(path: Path, version: str) -> None:
    if path.stat().st_size > MAX_SDIST_BYTES:
        fail(f"Sdist {path.name} is {path.stat().st_size} bytes > {MAX_SDIST_BYTES} cap.")
    prefix = f"platico-{version}/"
    with tarfile.open(path, "r:gz") as tf:
        members = [m.name for m in tf.getmembers() if m.isfile()]
    rels: list[str] = []
    for name in members:
        if not name.startswith(prefix):
            fail(f"Sdist entry outside expected top dir {prefix}: {name}")
        rels.append(name[len(prefix) :])
    check_forbidden(rels, "sdist")
    for rel in rels:
        if rel.startswith("src/platico/"):
            continue
        if rel in SDIST_ROOT_ALLOWED:
            continue
        fail(f"Sdist contains unexpected file: {rel}")
    ok(f"Sdist {path.name}: {len(rels)} entries, source-package + metadata only")


def main() -> None:
    dist = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("dist")
    root = Path(__file__).resolve().parent.parent
    version = read_version(root)

    if not dist.is_dir():
        fail(f"dist directory not found: {dist}")

    wheels = sorted(dist.glob("*.whl"))
    sdists = sorted(dist.glob("*.tar.gz"))
    if len(wheels) != 1:
        fail(f"Expected exactly 1 wheel in {dist}, found {len(wheels)}.")
    if len(sdists) != 1:
        fail(f"Expected exactly 1 sdist in {dist}, found {len(sdists)}.")

    verify_wheel(wheels[0], version)
    verify_sdist(sdists[0], version)
    print("\nArtifact verification passed.")


if __name__ == "__main__":
    main()
