<div align="center">

<img src="Screenshots/intervai-logo.jpg" width="84" alt="IntervAI Logo" />

# IntervAI

### AI-Powered Mock Interview Platform with RAG, Sequential AI Agents & Voice Mode

IntervAI is a personalized mock interview preparation platform that parses your PDF resume into a structured profile, matches your skills against target roles and job descriptions, retrieves domain knowledge via FAISS RAG, and conducts adaptive voice or text interviews with rubric-grounded feedback.

<br />

![IntervAI Banner](Screenshots/home.png)

<br />

**Developed by Choudhary Ranjeet Motaram** · [![GitHub](https://img.shields.io/badge/GitHub-Chran19-181717?style=flat&logo=github)](https://github.com/Chran19) · [AI/ML Theory](documentation/AIML_THEORY.md)

</div>

---

> **Note:** Engineered for local-first execution with zero heavy GPU/PyTorch bloat — combining FastAPI, SQLite, FAISS + FastEmbed (ONNX), Next.js 15, and Groq's free developer API tier (`openai/gpt-oss-20b`, `openai/gpt-oss-120b`, and `whisper-large-v3-turbo`).

---

## Overview

Traditional interview prep relies on static question banks that ignore a candidate's actual projects, internships, and target job descriptions. IntervAI solves this by pairing **structured PDF resume intelligence** with **Retrieval-Augmented Generation (RAG)** and **three sequential AI agents** (**Interviewer**, **Evaluator**, and **Coach**).

Candidates upload their resume once, review or edit all 12 extracted sections, optionally run a JD skill-fit & What-If readiness simulation, and practice timed voice/text/code interviews with browser-refresh recovery. After completing a session, IntervAI generates a 5-dimension competency radar, model answers, a prerequisite-ordered study roadmap, and an interactive post-interview Coach/Hiring Manager review chat.

<br />

![Application Overview](Screenshots/dashboard.png)

<p align="center"><i>Candidate workspace displaying saved resumes, interview counts, latest rubric score, bookmarks, and score progression trend</i></p>

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Screenshots](#screenshots)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [API Reference](#api-reference)

---

## Key Features

### Resume & Job Intelligence

| Feature | Description |
| ------- | ----------- |
| Structured PDF Parsing | Extracts text (`pypdf` / PyMuPDF / optional OCR) and parses 12 Pydantic-validated sections including Education, Schooling, Technical Skills, Projects, Experience, Internships, Certifications, and Achievements without fabricating missing fields. |
| Persistent Storage & Dedup | Stores original PDFs on protected local disk and uses per-user SHA-256 hashing to prevent redundant LLM parsing on duplicate uploads. |
| JD Fit & What-If Simulator | Compares saved resumes against pasted Job Descriptions or live job postings, and lets users simulate adding skills to preview readiness impact before starting. |

### RAG & Sequential AI Agents

| Feature | Description |
| ------- | ----------- |
| Persistent FAISS Knowledge Base | Embeds curated technical and behavioral guides locally using FastEmbed (`BAAI/bge-small-en-v1.5`) into FAISS, plus session-scoped retrieval from the candidate's own resume and JD. |
| Interviewer Agent | Generates one non-repetitive, context-aware question at a time and adapts difficulty and follow-ups based on multi-turn performance signals. |
| Evaluator & Coach Agents | Grades every answer silently (1–5 across Accuracy, Completeness, Clarity, Depth, Relevance) against retrieved rubrics, then synthesizes missing concepts and a prerequisite study roadmap. |

### Interview Room, Analytics & Progress

| Feature | Description |
| ------- | ----------- |
| Dual-Engine Voice Mode & Code Editor | Supports browser Web Speech TTS/STT (auto-read, auto-listen, mic level meter) with Groq `whisper-large-v3-turbo` fallback, plus a Prose/Code toggle with language selection. |
| Reports, Model Answers & Review Chat | Displays Recharts competency radar, RAG-grounded model answers, Markdown/Print PDF export, and a post-interview Coach / Hiring Manager chat. |
| Bookmarks, History & Live Jobs | Save tough questions (during or after interviews) to `/bookmarks`, compare two attempts on an overlaid radar in `/history`, or launch practice straight from `/jobs`. |

---

## Screenshots

### Section 1: Landing, Authentication & Workspace

<table>
  <tr>
    <td width="50%">
      <img src="Screenshots/login.png" alt="Login Page" />
      <p align="center"><i>Two-column Sign In screen with guidance and demo credentials</i></p>
    </td>
    <td width="50%">
      <img src="Screenshots/register.png" alt="Register Page" />
      <p align="center"><i>Two-column Registration screen with 4-step onboarding checklist</i></p>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <img src="Screenshots/resume.png" alt="Resume Manager" width="100%" />
      <p align="center"><i>Resume Manager with version history and full inline editing across all 12 structured sections</i></p>
    </td>
  </tr>
</table>

### Section 2: Interview Setup, Evaluation Reports & History

<table>
  <tr>
    <td width="50%">
      <img src="Screenshots/interview.png" alt="Interview Setup" />
      <p align="center"><i>Interview setup with role presets, Job Description matching, timer, and Voice Mode</i></p>
    </td>
    <td width="50%">
      <img src="Screenshots/reports-3.png" alt="Evaluation Report" />
      <p align="center"><i>Evaluation Report with 5-dimension radar chart, Coach roadmap, model answers, and late bookmarking</i></p>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <img src="Screenshots/history.png" alt="Interview History" width="100%" />
      <p align="center"><i>Interview History with score progression trend, status filters, and side-by-side attempt comparison</i></p>
    </td>
  </tr>
</table>

### Section 3: Knowledge Base, Live Jobs, Bookmarks & Settings

<table>
  <tr>
    <td width="50%">
      <img src="Screenshots/knowledge.png" alt="Knowledge Base" />
      <p align="center"><i>RAG Knowledge Base manager with document upload, FAISS rebuild, and chunk inspector</i></p>
    </td>
    <td width="50%">
      <img src="Screenshots/jobs.png" alt="Live Jobs" />
      <p align="center"><i>Live Jobs browser with one-click &quot;Practice for This Job&quot; interview launch</i></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="Screenshots/bookmarks.png" alt="Bookmarks" />
      <p align="center"><i>Saved Bookmarks view preserving question text, user answers, and evaluator feedback</i></p>
    </td>
    <td width="50%">
      <img src="Screenshots/settings.png" alt="Settings" />
      <p align="center"><i>Profile &amp; security settings with password updates and account deletion</i></p>
    </td>
  </tr>
</table>

---

> **Want to explore deeper?** Check out [`documentation/SRS_PRD.md`](documentation/SRS_PRD.md), [`documentation/ARCHITECTURE.md`](documentation/ARCHITECTURE.md), [`documentation/DATABASE_SCHEMA.md`](documentation/DATABASE_SCHEMA.md), and [`documentation/API_SPEC.md`](documentation/API_SPEC.md).

---

## Technology Stack

### Frontend

| Technology | Purpose |
| ---------- | ------- |
| Next.js 15 (App Router) & TypeScript | SSR/SPA routing, strict typing, and modular page architecture |
| Tailwind CSS | Warm White / Charcoal / Muted Lime / Deep Olive editorial design system |
| Recharts & Lucide React | Competency radar charts, score progression trends, and vector icons |

### Backend

| Technology | Purpose |
| ---------- | ------- |
| Python FastAPI & Pydantic v2 | Single modular REST backend with strict request/response validation |
| SQLAlchemy & SQLite | Local persistent relational storage for users, resumes, sessions, and reports |
| PyJWT & bcrypt | Stateless JWT authentication and salted password hashing |

### AI, RAG & Utilities

| Technology | Purpose |
| ---------- | ------- |
| Groq API | `openai/gpt-oss-20b` (resume parsing), `openai/gpt-oss-120b` (agents), `whisper-large-v3-turbo` (STT) |
| FAISS & FastEmbed (ONNX) | CPU-lightweight local vector search and persistent knowledge chunk indexing |
| `pypdf` & Web Speech API | PDF text extraction plus browser-native TTS and live speech recognition |

---

## Architecture

```text
IntervAI/
│
├── frontend/                  # Next.js 15 App Router + TypeScript + Tailwind CSS
│   ├── app/                   # /, /login, /register, /dashboard, /resume, /interview, /jobs, /bookmarks, /reports, /history, /knowledge, /settings
│   ├── components/            # Collapsible sidebar, Recharts radar/trend charts, voice STT/TTS hook
│   ├── services/              # Typed REST API client
│   └── types/                 # Shared TypeScript interfaces
│
├── backend/                   # Single FastAPI service
│   ├── app/
│   │   ├── api/               # auth, resume, interview, knowledge, and jobs routers
│   │   ├── agents/            # interviewer_agent.py, evaluator_agent.py, coach_agent.py
│   │   ├── core/              # Settings, JWT auth, password hashing
│   │   ├── database/          # SQLAlchemy engine, session, lightweight migrations
│   │   ├── llm/               # Groq OpenAI-compatible + Whisper client
│   │   ├── models/            # SQLAlchemy ORM entities
│   │   ├── rag/               # document_loader, chunker, FastEmbed embeddings, FAISS retriever
│   │   ├── schemas/           # Pydantic v2 contracts
│   │   ├── services/          # resume, interview, report, roadmap, and live jobs services
│   │   └── main.py            # FastAPI application entrypoint
│   ├── scripts/index_kb.py    # CLI script to build/rebuild FAISS index
│   ├── storage/knowledge_base/# Curated technical & behavioral markdown rubrics
│   └── tests/                 # Pytest unit & integration test suite
│
├── documentation/             # SRS/PRD, Architecture diagrams, DB Schema, API Spec, Plan
├── Screenshots/               # UI screenshots
└── README.md
```

---

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+ and npm
- A free [Groq API Key](https://console.groq.com/)

### Installation

1. **Clone the repository**

```bash
git clone https://github.com/Chran19/IntervAI.git
cd IntervAI
```

2. **Set up and start the Backend (`FastAPI`)**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env           # Add your GROQ_API_KEY and JWT_SECRET
python -m scripts.index_kb     # Build persistent FAISS index
uvicorn app.main:app --reload --port 8000
```

3. **Run Backend Tests (optional)**

```bash
pytest -v
```

4. **Set up and start the Frontend (`Next.js`)**

```bash
cd ../frontend
npm install
npm run dev
```

5. **Open the App**

Visit `http://localhost:3000` (API Swagger docs available at `http://127.0.0.1:8000/docs`).

---

## API Reference

### Authentication & Account

| Method | Endpoint | Description |
| ------ | -------- | ----------- |
| POST | `/api/v1/auth/register` | Register a new candidate account |
| POST | `/api/v1/auth/login` | Authenticate and receive a JWT bearer token |
| GET | `/api/v1/auth/me` | Retrieve current user profile |
| PUT | `/api/v1/auth/me` | Update user display name |
| PUT | `/api/v1/auth/password` | Change account password |
| DELETE | `/api/v1/auth/me` | Permanently delete account and user data |

### Resumes

| Method | Endpoint | Description |
| ------ | -------- | ----------- |
| POST | `/api/v1/resume/upload` | Upload PDF, deduplicate by SHA-256, extract & parse structured JSON |
| GET | `/api/v1/resume/list` | List active saved resumes for current user |
| GET | `/api/v1/resume/{id}` | Retrieve parsed resume profile and extracted text |
| PUT | `/api/v1/resume/{id}` | Save manual corrections to structured resume fields |
| DELETE | `/api/v1/resume/{id}` | Soft-delete resume while preserving past interview reports |

### Interviews, Voice, Reports & Roadmaps

| Method | Endpoint | Description |
| ------ | -------- | ----------- |
| POST | `/api/v1/interview/analyze-fit` | Compare saved resume against target role and JD |
| POST | `/api/v1/interview/simulate-fit` | Run What-If skill simulation on readiness percentage |
| POST | `/api/v1/interview/transcribe` | Transcribe answer audio via Groq Whisper |
| POST | `/api/v1/interview/start` | Snapshot resume, query RAG, generate Question #1 |
| GET | `/api/v1/interview/history` | List past and active interview sessions |
| GET | `/api/v1/interview/bookmarks` | List all bookmarked questions across sessions |
| GET | `/api/v1/interview/{id}` | Restore session state for browser-refresh recovery |
| POST | `/api/v1/interview/{id}/answer` | Evaluate answer via RAG + Evaluator Agent, generate next question |
| POST | `/api/v1/interview/{id}/questions/{qid}/bookmark` | Toggle question bookmark |
| POST | `/api/v1/interview/{id}/finish` | Consolidate evaluations and generate Coach report |
| POST | `/api/v1/interview/{id}/abandon` | Mark an in-progress session as abandoned |
| GET | `/api/v1/interview/{id}/report` | Retrieve saved performance report and turn evaluations |
| POST | `/api/v1/interview/{id}/questions/{qid}/model-answer` | Generate RAG-grounded model answer for a question |
| POST | `/api/v1/interview/{id}/coach-chat` | Chat with Coach or Hiring Manager persona on a completed report |
| GET | `/api/v1/roadmap/{id}/structured` | Get prerequisite-ordered study phases with curated links |

### Knowledge Base & Live Jobs

| Method | Endpoint | Description |
| ------ | -------- | ----------- |
| GET | `/api/v1/knowledge/list` | List indexed RAG knowledge documents and chunk counts |
| GET | `/api/v1/knowledge/{id}` | Inspect document chunks stored for RAG retrieval |
| POST | `/api/v1/knowledge/upload` | Upload `.md`/`.txt` guide and rebuild FAISS index |
| POST | `/api/v1/knowledge/rebuild` | Rebuild FAISS index from `storage/knowledge_base/` |
| GET | `/api/v1/jobs/live` | Fetch live tech job postings for one-click interview practice |

---

<div align="center">

**Personalization over generic question banks — practice smarter with IntervAI.**

Developed by **Choudhary Ranjeet Motaram** · [![GitHub](https://img.shields.io/badge/GitHub-Chran19-181717?style=flat&logo=github)](https://github.com/Chran19)

---

[Back to Top](#intervai)

</div>
