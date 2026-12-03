"""
CareerNova — Pre-flight Setup Checker
Run from the CareerNova root:  python setup_check.py

Checks:
  1. Python version (3.11 or 3.12 required)
  2. Required Python packages
  3. .env file exists and has required keys
  4. PostgreSQL reachability (optional — warns, doesn't fail)
  5. Node.js / npm present
"""

import sys
import subprocess
import importlib
import os
from pathlib import Path

ROOT = Path(__file__).parent
BACKEND = ROOT / "backend"

PASS = "✅"
FAIL = "❌"
WARN = "⚠️ "

errors = 0

def ok(msg):   print(f"  {PASS} {msg}")
def fail(msg): print(f"  {FAIL} {msg}"); global errors; errors += 1
def warn(msg): print(f"  {WARN} {msg}")


# ── 1. Python version ─────────────────────────────────────────────────────────
print("\n[1] Python version")
v = sys.version_info
if v.major == 3 and v.minor in (11, 12):
    ok(f"Python {v.major}.{v.minor}.{v.micro}")
elif v.major == 3 and v.minor >= 10:
    warn(f"Python {v.major}.{v.minor}.{v.micro} — works but 3.11/3.12 recommended")
else:
    fail(f"Python {v.major}.{v.minor}.{v.micro} — 3.11 or 3.12 required")


# ── 2. Required packages ──────────────────────────────────────────────────────
print("\n[2] Python packages")
REQUIRED = [
    ("fastapi",           "fastapi"),
    ("uvicorn",           "uvicorn"),
    ("sqlalchemy",        "sqlalchemy"),
    ("psycopg2",          "psycopg2"),
    ("jose",              "python-jose"),
    ("passlib",           "passlib"),
    ("multipart",         "python-multipart"),
    ("aiofiles",          "aiofiles"),
    ("dotenv",            "python-dotenv"),
    ("alembic",           "alembic"),
    ("pydantic_settings", "pydantic-settings"),
    ("pydantic",          "pydantic"),
    ("pdfplumber",        "pdfplumber"),
    ("pypdf",             "pypdf"),
    ("docx",              "python-docx"),
    ("google.generativeai","google-generativeai"),
    ("pytest",            "pytest"),
    ("httpx",             "httpx"),
]
for import_name, pkg_name in REQUIRED:
    try:
        importlib.import_module(import_name)
        ok(pkg_name)
    except ImportError:
        fail(f"{pkg_name}  →  pip install {pkg_name}")


# ── 3. .env file ──────────────────────────────────────────────────────────────
print("\n[3] backend/.env")
env_path = BACKEND / ".env"
if not env_path.exists():
    fail(".env not found — copy backend/.env.example to backend/.env and fill it in")
else:
    ok(".env exists")
    content = env_path.read_text()
    for key in ("DATABASE_URL", "SECRET_KEY"):
        if key + "=" in content:
            val = [l for l in content.splitlines() if l.startswith(key + "=")]
            val_str = val[0].split("=", 1)[1].strip() if val else ""
            if "YOUR_PASSWORD" in val_str or "GENERATE" in val_str or not val_str:
                warn(f"{key} looks like it still has a placeholder — update it")
            else:
                ok(f"{key} is set")
        else:
            fail(f"{key} missing from .env")


# ── 4. PostgreSQL reachability ────────────────────────────────────────────────
print("\n[4] PostgreSQL connection (optional)")
try:
    import psycopg2
    from dotenv import load_dotenv
    load_dotenv(env_path)
    db_url = os.getenv("DATABASE_URL", "")
    if db_url and "YOUR_PASSWORD" not in db_url and "GENERATE" not in db_url:
        conn = psycopg2.connect(db_url, connect_timeout=3)
        conn.close()
        ok("Connected to PostgreSQL successfully")
    else:
        warn("Skipping DB check — DATABASE_URL has placeholder or is missing")
except Exception as e:
    warn(f"Cannot connect to PostgreSQL: {e}")
    warn("Start PostgreSQL and ensure DATABASE_URL is correct in backend/.env")


# ── 5. Node / npm ─────────────────────────────────────────────────────────────
print("\n[5] Node.js / npm")
for cmd, label in [("node --version", "Node.js"), ("npm --version", "npm")]:
    try:
        out = subprocess.check_output(cmd, shell=True, stderr=subprocess.DEVNULL).decode().strip()
        ok(f"{label} {out}")
    except Exception:
        fail(f"{label} not found — install Node.js 20 LTS from https://nodejs.org/")


# ── Summary ───────────────────────────────────────────────────────────────────
print()
if errors == 0:
    print(f"{PASS} All checks passed — you're good to go!")
else:
    print(f"{FAIL} {errors} issue(s) found above. Fix them before starting the app.")
print()
