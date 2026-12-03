# CareerNova

A full-stack AI-powered career development platform built with **FastAPI** (Python) + **React** (Vite).

---

## Prerequisites

Install these **in order** on a fresh machine:

| Tool | Version | Download |
|---|---|---|
| Python | 3.11 or 3.12 | https://www.python.org/downloads/ |
| Node.js | 20 LTS | https://nodejs.org/ |
| PostgreSQL *(optional)* | 15 or 16 | https://www.postgresql.org/download/windows/ |

> **SQLite is used by default** — no database install needed. PostgreSQL is only required if you want production-grade storage (set `DATABASE_URL` in `backend/.env`).

> **Python install:** check **"Add Python to PATH"** during the installer wizard.

---

## Quick Start

### Step 1 — Run the pre-flight checker
```powershell
cd C:\Projects\CareerNova
python setup_check.py
```
Fix every ❌ before continuing.

### Step 2 — Configure environment
```powershell
copy backend\.env.example backend\.env
notepad backend\.env
```
The default `DATABASE_URL` uses **SQLite** — no changes needed to get started.

Optionally set a stronger `SECRET_KEY`:
```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

### Step 4 — Create uploads folder
```powershell
mkdir backend\uploads\resumes
```

### Step 5 — Install Python packages
```powershell
cd backend
python -m pip install -r requirements.txt
cd ..
```

### Step 6 — Install frontend packages
```powershell
npm install
```

### Step 7 — Start the backend *(keep this terminal open)*
```powershell
cd backend
python start.py
```
Wait for: `INFO: Application startup complete.`

### Step 8 — Start the frontend *(new terminal window)*
```powershell
cd C:\Projects\CareerNova
npm run dev
```
Wait for: `➜  Local: http://localhost:5173/`

### Step 9 — Open the app
Navigate to **http://localhost:5173** in your browser.

---

## Windows Launcher Scripts

Alternatively, double-click these from the project root:

| Script | What it does |
|---|---|
| `start_backend.bat` | Starts FastAPI on port 8000 |
| `start_frontend.bat` | Starts Vite dev server on port 5173 |

Both terminals must stay open simultaneously.

---

## Project Structure

```
CareerNova/
├── backend/
│   ├── .env.example        ← copy to .env and fill in credentials
│   ├── requirements.txt
│   ├── main.py             ← FastAPI app entry point
│   ├── config.py           ← settings via pydantic-settings
│   ├── database.py         ← SQLAlchemy engine + session
│   ├── models.py           ← ORM table definitions
│   ├── schemas.py          ← Pydantic request/response schemas
│   ├── auth.py             ← JWT helpers
│   ├── start.py            ← uvicorn launcher
│   ├── parsers/            ← resume parsing logic (PDF, DOCX, LLM, regex)
│   └── routers/            ← API route handlers
├── src/
│   ├── components/         ← React UI components
│   ├── context/            ← AuthContext
│   ├── pages/              ← Landing, Login, Dashboard, Profile
│   └── services/api.js     ← API client (proxied via Vite)
├── scripts/
│   └── init_db.sql         ← optional DB creation script
├── setup_check.py          ← pre-flight checker
├── start_backend.bat
├── start_frontend.bat
└── vite.config.js          ← Vite + proxy config
```

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `python: not recognized` | Reinstall Python with "Add to PATH" checked; restart terminal |
| `psycopg2: connection refused` | Start PostgreSQL: `net start postgresql-x64-15` |
| `password authentication failed` | Wrong password in `DATABASE_URL` inside `backend\.env` |
| `relation "users" does not exist` | Backend didn't start cleanly — check the backend terminal for errors |
| `ModuleNotFoundError: pdfplumber` | Re-run `python -m pip install -r requirements.txt` from `backend/` |
| `vite: rollup native .node` error | Confirm `vite` is `^4.5.5` in `package.json`; delete `node_modules` and re-run `npm install` |
| Port 8000 / 5173 already in use | `netstat -ano \| findstr :8000` then `taskkill /PID <n> /F` |

---

## Optional: Gemini API (LLM Resume Parsing)

Add your key to `backend/.env`:
```ini
GEMINI_API_KEY=your_key_here
```
Get a free key at https://aistudio.google.com/app/apikey.  
If left blank, the app falls back to the regex parser automatically.

---

## Windows-Specific Notes

- Always use `python -m pip install` (not bare `pip`) to avoid PATH issues.
- Do **not** run `npm update` — Vite must stay at `4.x` (Vite 5/6 uses a native binary that some Windows setups block).
- Do **not** `pip install bcrypt` without pinning — `bcrypt>=5` breaks `passlib`.
- Two terminals must run simultaneously: backend on **:8000**, frontend on **:5173**.

---

*CareerNova v0.1 — Modules 1 & 2*
