    # Sprint Risk & Capacity Planning Studio

Interactive sprint planning web application built with **Next.js** (frontend) and **Express.js + MongoDB Atlas** (backend), featuring a transparent 5-stage risk-scoring heuristic, a 6-scenario velocity simulator, and optimistic drag-and-drop board synchronization.

## Project Structure

- `backend/` — Express.js REST API, Mongoose models, 5-stage risk heuristic, 6-scenario velocity simulator, optional Gemini AI Risk Coach, and unit/integration tests.
- `frontend/` — Next.js (App Router) + Tailwind CSS + Chart.js interactive planning studio.
- `PRD.md` — Consolidated Product Requirements Document.

## Quickstart

### 1. Backend (`http://localhost:5000`)

Ensure `backend/.env` contains your `MONGODB_URI` (and optional `Gemini_API_KEY`).

```bash
cd backend
npm install
npm test
npm run dev
```

### 2. Frontend (`http://localhost:3000`)

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
# Sprint-Risk
