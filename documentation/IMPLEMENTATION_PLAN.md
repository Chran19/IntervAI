# IntervAI — Phased Implementation Plan

**Target Stack (Free & Lightweight):**  
Next.js (App Router, TypeScript, Tailwind CSS) + FastAPI + SQLite (SQLAlchemy) + FAISS + FastEmbed (ONNX, no PyTorch) + Groq API (`llama-3.1-8b-instant` / `llama-3.3-70b-versatile`) + `pypdf` / `PyMuPDF`.

---

## Phase 1 — Project Scaffold & Environment Setup
- Create `intervai/backend` and `intervai/frontend` directories per the project structure.
- Configure `backend/requirements.txt` (lightweight dependencies: `fastapi`, `uvicorn`, `sqlalchemy`, `pydantic`, `pydantic-settings`, `python-jose` or `pyjwt`, `pwdlib`/`bcrypt`, `pypdf`, `faiss-cpu`, `fastembed`, `httpx`/`groq`, `pytest`).
- Configure `.env.example` (`GROQ_API_KEY`, `JWT_SECRET`, `DATABASE_URL`, `STORAGE_DIR`).
- Set up Next.js App Router + Tailwind CSS with the Warm White / Charcoal / Muted Lime / Deep Olive theme tokens.

## Phase 2 — Database, Models & JWT Authentication
- Implement SQLAlchemy models (`User`, `Resume`, `InterviewSession`, `InterviewQuestion`, `InterviewAnswer`, `Evaluation`, `InterviewReport`, `KnowledgeDocument`, `DocumentChunk`).
- Implement Argon2/bcrypt password hashing, JWT issuance/verification, and `get_current_user` dependency.
- Expose `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/me`.
- **Verify:** Auth unit/integration tests + user isolation checks.

## Phase 3 — Groq LLM Client & Structured Resume Pipeline
- Build `llm/llm_client.py` targeting Groq's API with retry/backoff for free-tier rate limits and JSON-mode parsing.
- Build `services/resume_service.py`:
  - Validate PDF MIME/magic bytes/size.
  - Compute SHA-256 hash scoped to `user_id` for duplicate detection.
  - Extract raw text (`pypdf` / `PyMuPDF`), reject empty/scanned PDFs cleanly.
  - Parse via Groq into the canonical Pydantic `ResumeProfile` schema (no fabrication, strict `null`/`[]` defaults).
  - Save original PDF on disk + record/version in SQLite.
- Expose `/resume/upload`, `/resume/list`, `/resume/{id}` (`GET`/`PUT`/`DELETE`).
- **Verify:** Upload, duplicate detection, profile edit, and cross-user access denial tests.

## Phase 4 — RAG Knowledge Base & Persistent FAISS Index
- Seed `storage/knowledge_base/` with curated technical guides, CS/backend/system design notes, STAR behavioral frameworks, and 1–5 evaluation rubrics.
- Build `rag/document_loader.py`, `rag/chunker.py`, `rag/embeddings.py` (`fastembed` ONNX), and `rag/retriever.py` (FAISS + metadata filtering + similarity threshold fallback).
- Add CLI/startup indexer that builds and persists `storage/faiss_index/` once and reloads it on boot.
- **Verify:** Retrieval relevance tests, metadata filter checks, and empty-match fallback tests.

## Phase 5 — AI Agents & Interview Session Manager
- Implement separate prompt templates + agent modules:
  - `agents/interviewer_agent.py`: Resume + JD + RAG context → single non-repetitive question; adaptive difficulty & follow-up logic.
  - `agents/evaluator_agent.py`: Answer + RAG rubric → structured 1–5 scores (`technical_accuracy`, `completeness`, `clarity`, `depth`, `relevance`), `strengths`, `missing_points`, `feedback`, `recommended_next_action`.
  - `agents/coach_agent.py`: Post-interview synthesis → strengths, recurring weak topics, prioritized study roadmap.
- Implement `services/interview_service.py` & `services/report_service.py`:
  - Session lifecycle (`created`, `in_progress`, `completed`, `abandoned`), resume snapshot on start, idempotent `question_id` answer submission, and browser-refresh recovery.
- Expose `/interview/*` and `/roadmap/{id}` endpoints.
- **Verify:** End-to-end interview loop test (start → answers → adaptive follow-up → finish → report) and security tests.

## Phase 6 — Next.js Frontend (Editorial Minimalist UI)
- Build pages: Landing, Login, Register, Dashboard, Resume Manager (upload + structured profile review/edit), Interview Setup, Interview Room (one question at a time + progress + refresh recovery), Evaluation Report (Recharts competency radar + breakdown + roadmap), History (attempt comparison), Settings.
- Enforce Warm White `#FAFAF7`, Pure White `#FFFFFF`, Charcoal `#292D2A`, Muted Lime `#B8C99A`, Deep Olive `#596B45`, Soft Sage `#E9EFE2` styling.
- **Verify:** End-to-end manual walkthrough of all 15 acceptance criteria + responsive check.

## Phase 7 — Final Testing & Local Run Verification
- Run full `pytest` suite (functional, RAG, schema validation, security isolation) and `npm run build` for Next.js.
- Verify clean single-command local startup (SQLite + FAISS + FastAPI + Next.js + Groq API).
