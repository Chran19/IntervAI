# IntervAI — AI-Powered Mock Interview Platform

IntervAI is a personalized mock interview platform powered by **LLMs (Groq)**, **Retrieval-Augmented Generation (FAISS)**, and **sequential AI Agents**. Unlike static question banks, IntervAI tailors questions to a candidate's structured resume profile, target job role, and optional job description, grades answers against retrieved rubrics, and produces actionable improvement roadmaps.

---

## Key Features

- **Structured PDF Resume Parsing & Reuse:**
  - Extracts raw text from PDFs (`pypdf` / `PyMuPDF`) and converts it via Groq + Pydantic validation into structured fields: Personal Info, Contact Info, Education, School/Higher Secondary Education, Technical Skills, Programming Languages, Frameworks & Technologies, Projects, Professional Experience, Internships, Certifications, and Achievements.
  - Strict **no-fabrication** policy (`null` / `[]` for missing fields) with user review and editing.
  - **Persistent Storage & Deduplication:** Saves original PDFs, extracted text, and structured JSON per user; uses per-user SHA-256 hashing to detect duplicate uploads and avoid redundant LLM calls. Returning users reuse saved resumes across sessions, while past interviews preserve a snapshot of the resume version used.
- **RAG Knowledge Base (FAISS):**
  - Indexes CS fundamentals, backend/system design concepts, behavioral STAR frameworks, and evaluation rubrics with metadata filtering and threshold fallbacks.
- **Three Sequential AI Agents:**
  - **Interviewer Agent:** Generates one context-aware question at a time, avoids repetition, and adapts difficulty/follow-ups across turns.
  - **Evaluator Agent:** Grades each answer on a 1–5 scale (*Technical Accuracy*, *Completeness*, *Clarity*, *Depth*, *Relevance*) using RAG-retrieved rubrics (kept hidden until interview completion).
  - **Coach Agent:** Consolidates session evaluations into strengths, weak concepts, and a prioritized study roadmap.
- **Session Recovery & History:**
  - Persists full session state so browser refreshes resume smoothly without duplicating sessions; stores reports and Q&A history for tracking progress across attempts.
- **Editorial Minimalist UI:**
  - Clean Warm White (`#FAFAF7`), Charcoal Grey (`#292D2A`), Muted Lime (`#B8C99A`), and Deep Olive (`#596B45`) interface built with Next.js and Tailwind CSS.

---

## Free & Lightweight Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS, Recharts | Modern React UI & clean charts running locally |
| Backend | Python FastAPI, SQLAlchemy, Pydantic v2 | Single lightweight backend service, automatic OpenAPI docs |
| LLM | **Groq API** (`llama-3.1-8b-instant` / `llama-3.3-70b-versatile`) | Free cloud API tier — **0 MB local disk space** |
| RAG & Embeddings | **FAISS** + **FastEmbed** (ONNX `BAAI/bge-small-en-v1.5`) | Runs locally on CPU in ~100–150 MB (no PyTorch download) |
| PDF Parsing | `pypdf` / `PyMuPDF` | Fast local PDF text extraction |
| Database | SQLite (`storage/intervai.db`) | Zero-setup local persistence |
| Auth | JWT + Argon2/bcrypt | Stateless auth with strict per-user data isolation |

---

## Documentation Suite

- [SRS & PRD](documentation/SRS_PRD.md) — Complete functional, non-functional, design, and structured resume specifications
- [System Architecture](documentation/ARCHITECTURE.md) — Architecture, sequence, resume, and RAG Mermaid diagrams
- [Database Schema](documentation/DATABASE_SCHEMA.md) — ER diagram, table specs, and persistence/versioning rules
- [API Specification](documentation/API_SPEC.md) — REST endpoints, canonical resume JSON schema, and error contract
- [Implementation Plan](documentation/IMPLEMENTATION_PLAN.md) — Phased build plan and verification milestones

---

## Planned Project Structure

```text
intervai/
├── frontend/                  # Next.js App Router + TypeScript + Tailwind
│   ├── app/                   # login, register, dashboard, resume, interview, reports, history, settings
│   ├── components/            # layout, dashboard, resume, interview, reports
│   └── services/              # typed API client
├── backend/                   # Single FastAPI service
│   ├── app/
│   │   ├── api/               # Auth, Resume, Interview, Report/Roadmap routers
│   │   ├── core/              # Config, JWT, security, file validation
│   │   ├── database/          # SQLAlchemy engine & session setup
│   │   ├── models/            # ORM tables
│   │   ├── schemas/           # Pydantic schemas (incl. structured resume)
│   │   ├── services/          # resume_service, interview_service, report_service
│   │   ├── agents/            # interviewer_agent, evaluator_agent, coach_agent
│   │   ├── rag/               # document_loader, chunker, embeddings, retriever
│   │   ├── llm/               # Groq llm_client
│   │   └── main.py
│   ├── storage/               # resumes/, knowledge_base/, faiss_index/
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── documentation/             # SRS/PRD, Architecture, DB Schema, API Spec, Plan
└── README.md
```

---

## Quick Start (Once Implemented)

### 1. Backend (FastAPI)
```bash
cd intervai/backend
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env           # Add GROQ_API_KEY and JWT_SECRET
python -m scripts.index_kb     # Build persistent FAISS index from storage/knowledge_base
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Next.js)
```bash
cd intervai/frontend
npm install
npm run dev
```

Open `http://localhost:3000`.
