# The Lost & Found Detective

An AI-powered Lost & Found platform for campuses, public spaces, and large events. Built with **React + TypeScript + Tailwind CSS**, **Python FastAPI**, **Supabase** (PostgreSQL + pgvector + Auth + Private Storage + RLS), **Gemini Vision**, and **CLIP (`sentence-transformers/clip-ViT-B-32`)**.

## Architecture

- **Frontend (`frontend/`)**: React 18, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, Recharts, Framer Motion, and `@supabase/supabase-js` (anon key only).
- **Backend (`backend/`)**: Python FastAPI orchestrating an auditable 5-agent pipeline:
  1. `IntakeVisionAgent` — Downloads image from private Supabase Storage, extracts structured attributes + hidden verification anchors via Gemini Vision, and computes 512-dimensional `clip-ViT-B-32` embeddings.
  2. `MatchingDetectiveAgent` — Runs pgvector cosine similarity (`match_items_by_clip`), spatiotemporal proximity scoring, and Gemini semantic matching.
  3. `NotificationCoordinatorAgent` — Alerts owners and finders on high/medium matches and claim state transitions.
  4. `VerificationChallengeAgent` — Generates private ownership challenge questions from hidden attributes and evaluates claimant answers without leaking ground truth.
  5. `RecoveryHandoffAgent` — Issues a 6-character handoff code upon verification approval and closes the chain of custody once confirmed.
- **Database & Storage (`supabase/`)**:
  - `supabase/migrations/001_initial_schema.sql`: Tables (`profiles`, `items`, `matches`, `verification_claims`, `notifications`, `agent_audit_logs`), HNSW pgvector index, `match_items_by_clip` RPC, column-level protection on `private_verification_facts`, and strict RLS policies.
  - `supabase/migrations/002_storage_bucket.sql`: Private `item-images` bucket with folder-scoped RLS policies.

## Quickstart

### 1. Environment Variables
Copy `.env.example` to `.env` and fill in your Supabase and Gemini credentials:
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`
- `GEMINI_API_KEY`
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (public anon key only)

### 2. Apply Supabase Migrations
Run `supabase/migrations/001_initial_schema.sql` and `supabase/migrations/002_storage_bucket.sql` in the Supabase SQL Editor (or via `supabase db push`), then optionally run `supabase/seed.sql`.

### 3. Run FastAPI Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 4. Run Vite Frontend
```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173` in Chrome.
