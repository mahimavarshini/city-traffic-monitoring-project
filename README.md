# City Traffic Monitoring System (3-Tier Architecture + AI)

**Guide / Mentor:** Karunakar Eede  

An end-to-end Smart City Traffic Monitoring web application engineered in a clean **3-Tier Architecture**:

- **Tier 1 — Presentation Tier (`frontend/`):** React 19 + Vite + Tailwind CSS v4 Command Center UI with interactive City Zone Topology Map, historical congestion charts, full Vehicle & Accident CRUD, Authority Report generator (CSV export), and an AI Traffic Intelligence Lab.
- **Tier 2 — Application & AI Tier (`backend/`):** Python FastAPI REST API with strict Service Layer (`TrafficService`) and AI Engine (`TrafficAIEngine`):
  1. **AI Congestion & Incident Risk Forecaster (+1h / +2h / +4h)** + **Adaptive Signal Cycle Optimizer**
  2. **AI Smart Route & Detour Advisor** (weighted Dijkstra optimization avoiding congested/accident-hit zones)
  3. **AI Traffic Operations Copilot** (natural-language telemetry assistant; works out-of-the-box and optionally upgrades with `GEMINI_API_KEY`)
- **Tier 3 — Data Access & Database Tier (`supabase/` + `backend/app/dao/`):** Supabase PostgreSQL schema & seed data (`supabase/schema.sql`, `supabase/seed.sql`) with `SupabaseTrafficDAO` and automatic zero-config `SQLiteTrafficDAO` fallback when `.env` credentials are blank.

---

## Quick Start (Windows PowerShell)

### 1. Start Tier 2 Backend (FastAPI on `http://127.0.0.1:8000`)
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
API Swagger docs: `http://127.0.0.1:8000/docs`

### 2. Start Tier 1 Frontend (React + Vite on `http://localhost:5173`)
```powershell
cd frontend
$env:PATH = "$env:LOCALAPPDATA\Programs\nodejs;" + $env:PATH
npm.cmd run dev
```

---

## Connecting Live Supabase Database
1. Create a project at [supabase.com](https://supabase.com).
2. In the **Supabase SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql) and then [`supabase/seed.sql`](supabase/seed.sql).
3. Copy `backend/.env.example` to `backend/.env` and set:
   ```env
   SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   SUPABASE_KEY=YOUR_SUPABASE_SERVICE_OR_ANON_KEY
   GEMINI_API_KEY=   # Optional for Gemini-enhanced Copilot responses
   ```
4. Restart the FastAPI backend. The header badge will switch from **Local SQLite (Supabase Ready)** to **Supabase Connected**.
