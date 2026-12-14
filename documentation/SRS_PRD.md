# IntervAI — Software Requirements Specification (SRS) & Product Requirements Document (PRD)

**Project Name:** IntervAI  
**Project Type:** AI-Powered Interview Preparation Platform  
**Project Category:** Artificial Intelligence / Machine Learning / Web Application  
**Core Technologies:** LLMs (Groq), Retrieval-Augmented Generation (RAG), AI Agents  
**Frontend:** Next.js (App Router, TypeScript, Tailwind CSS)  
**Backend:** Python FastAPI  
**Database:** SQLite (local persistence)  
**Document Version:** 1.1 (Includes Structured Resume Extraction & Storage Addendum)

---

## 1. Project Overview

### 1.1 Introduction
IntervAI is an AI-powered interview preparation platform designed to help candidates prepare for technical, behavioral, HR, and project-based interviews through personalized mock interview sessions.

The platform uses Large Language Models (LLMs via Groq), Retrieval-Augmented Generation (RAG with FAISS), and specialized AI Agents to analyze candidate resumes, understand job requirements, generate relevant interview questions, evaluate responses, and provide personalized feedback.

Unlike traditional mock interview platforms that rely on static question banks, IntervAI tailors questions to the candidate's actual resume, selected job role, and supplied job description, while persisting interview history and performance records across attempts.

### 1.2 Problem Statement
Candidates often prepare using generic question banks and disconnected study resources that do not reflect their actual projects, skills, or target job requirements. They also lack objective answer evaluation and clear visibility into missing concepts.

IntervAI solves this by providing a personalized AI-driven interview environment that generates context-aware questions, grades responses against retrieved rubrics, and creates performance-driven improvement plans.

### 1.3 Proposed Solution
1. Structured PDF resume parsing and candidate profile extraction.
2. Persistent resume storage, versioning, and SHA-256 duplicate detection.
3. Job description and skill requirement analysis.
4. RAG-based retrieval of interview reference material and evaluation rubrics.
5. Interactive AI-driven mock interviews (one question at a time).
6. Automated answer evaluation using specialized AI agents.
7. Adaptive follow-up questions and difficulty scaling.
8. Consolidated interview performance reports and competency charts.
9. Performance-driven skill improvement roadmaps.
10. Persistent storage of resumes, interview sessions, and history.

---

## 2. Project Objectives
- Deliver personalized mock interviews grounded in candidate resumes and target roles.
- Use RAG (FAISS + lightweight embeddings) to ground questions and evaluations in technical reference material and rubrics.
- Coordinate specialized sequential AI agents (**Interviewer**, **Evaluator**, **Coach**).
- Evaluate answers consistently on a 1–5 rubric across five dimensions.
- Identify strengths, weaknesses, and missing concepts without fabricating resume data.
- Maintain historical interview records so candidates can track progress over time.
- Provide a restrained, distraction-free, editorial UI.

---

## 3. Target Users

| User Type | Description | Main Activities |
|---|---|---|
| Candidate | Primary platform user | Upload resume, configure interviews, answer questions, view feedback |
| Returning Candidate | Existing registered user | Reuse saved resume, continue preparation, review previous results |
| New Candidate | First-time user | Register, upload resume, verify parsed profile, start interview |

**Scope Note:** Initial version targets individual candidates only. Recruiter portals, institutional admin dashboards, video/emotion analysis, and social features are out of scope.

---

## 4. Functional Requirements

### 4.1 User Authentication & Account Management
- Registration using name, email, and password.
- Login and logout with secure password hashing (Argon2 or bcrypt).
- JWT-based authentication protecting all private API endpoints.
- Strict user isolation: users can only access their own resumes, sessions, and reports.
- Basic account profile management.

### 4.2 Structured Resume Extraction & Parsing
The system must convert uploaded PDF resumes into structured candidate profiles rather than relying solely on raw extracted text.

- Support PDF resume uploads with configurable file-type and size validation.
- Extract raw text using `PyMuPDF` / `pypdf`.
- Use an LLM (Groq) with a predefined JSON schema and validate with **Pydantic** before persistence.
- Classify extracted data into explicit fields:
  - **Personal Information** (name, location, summary/objective)
  - **Contact Information** (email, phone, LinkedIn, GitHub, portfolio)
  - **Education** (degree, institution, branch/major, start/end year, CGPA/percentage)
  - **School & Higher Secondary Education** (10th/12th school, board, year, percentage/score)
  - **Technical Skills** (general technical domains/skills)
  - **Programming Languages**
  - **Frameworks & Technologies** (frameworks, libraries, databases, cloud/DevOps tools)
  - **Projects** (name, description, technologies, outcomes)
  - **Professional Experience** (role, company, duration, responsibilities/highlights)
  - **Internships** (role, organization, duration, responsibilities/highlights)
  - **Certifications**
  - **Achievements**
- **No-Fabrication Rule:** Missing fields must be stored as `null` or `[]` depending on field type. The parser must never invent or infer unstated facts.
- **Human Review:** Candidates must be able to review and correct the structured JSON profile before using it for interviews.

### 4.3 Persistent Resume Storage, Reuse & Versioning
Returning users must not be forced to re-upload their resume before each interview.

- Persist:
  1. Original uploaded PDF file (on protected file storage, referenced by path in DB).
  2. Extracted raw text.
  3. Validated structured candidate profile (JSON).
  4. Resume metadata (`file_name`, `file_hash` SHA-256, `version`, `created_at`).
- **Duplicate Detection:** Compute SHA-256 per upload scoped to `user_id` (never globally across accounts). If the same user uploads an identical file, reuse the existing stored record without re-parsing via LLM.
- **Resume Management:** Reuse saved resume, upload new version, view/edit extracted profile, delete saved resume (while preserving historical interview reports via snapshot or safe reference).
- **Session Snapshot Rule:** Past interview sessions must preserve the resume version/profile snapshot active when the session was created.

### 4.4 Job Role & Job Description Analysis
| Input Field | Description |
|---|---|
| Job Role | Target position (e.g., Backend Developer) |
| Job Description | Optional pasted JD text |
| Interview Type | Technical, HR, Behavioral, Project-based |
| Difficulty | Beginner, Intermediate, Advanced |
| Duration | Preferred duration / question count |
| Resume | Saved resume selection or new upload |

When a JD is provided, extract required skills/technologies and compare them against the candidate's structured profile; when omitted, fall back to the role's default skill profile.

### 4.5 Interview Question Generation
- Dynamically generate **one question at a time** grounded in resume, projects, skills, role/JD, category, difficulty, and RAG context.
- Supported categories: `Technical`, `Project-based`, `Programming`, `Behavioral`, `HR`, `Scenario-based`.
- Deduplicate against previously asked questions in the same session.

### 4.6 RAG Knowledge Base
- **Sources:** CS fundamentals, backend/system design guides, database/caching concepts, behavioral frameworks (STAR), sample questions, and evaluation rubrics.
- **Pipeline:** Collect docs → extract text → chunk → embed (lightweight embeddings) → store in persistent **FAISS** index with metadata (`title`, `topic`, `source`, `category`) → retrieve top-$k$ chunks with metadata filtering.
- **Guardrails:** Keep retrieved context concise; provide a clear fallback when no relevant documents match; treat retrieved chunks as reference aids, not infallible truth.

### 4.7 Interactive AI Mock Interview
- Chat-style interview room showing one question at a time, progress indicator, role/category, and completion controls.
- Hide detailed per-answer numerical scores during the active interview to keep the experience realistic; reveal full scoring in the final report.

### 4.8 AI Agent Architecture (Sequential Orchestration)
1. **Interviewer Agent:** Generates initial and adaptive follow-up questions using resume, JD, RAG context, and prior turns.
2. **Evaluator Agent:** Retrieves rubric context via RAG and scores each answer (1–5) on **Technical Accuracy**, **Completeness**, **Clarity**, **Depth**, and **Relevance**, outputting `strengths`, `missing_points`, `feedback`, and a probing signal in structured JSON.
3. **Coach Agent:** Runs after interview completion to synthesize overall strengths, recurring weak topics, and a prioritized study plan.

### 4.9 Adaptive Interview Difficulty
- Adjust difficulty across turns based on multi-turn Evaluator signals (strong → harder; average → steady; weak → foundational; incomplete → targeted follow-up; off-topic → redirect).

### 4.10 Interview Session Management
- Persist full session state (`created`, `in_progress`, `completed`, `abandoned`), timestamps, current question index, Q&A history, and evaluations.
- Browser refresh or reconnect must restore the active session rather than creating a duplicate session.

### 4.11 Interview Performance Report & Skill Gap Roadmap
- Calculate overall score (equal-weight average of the 5 dimensions in v1) plus per-question breakdowns, competency chart data, strengths, weaknesses, missing concepts, and actionable study recommendations tied directly to observed interview gaps.

### 4.12 Interview History
- List past sessions by date, role, status, and score; reopen historical reports, Q&As, and compare attempts over time.

---

## 5. Non-Functional Requirements
- **Performance:** Fast dashboard/history reads; loading states for LLM calls; top-$k$ capped RAG retrieval; avoid redundant LLM calls via caching and resume deduplication.
- **Security:** Hashed passwords, JWT auth, user-scoped ownership checks on all resources, PDF validation/size limits, env-based API keys (never exposed to frontend), private non-public resume storage.
- **Reliability:** Persistent DB & FAISS index across restarts, recoverable in-progress sessions, idempotent answer submission guards, clear error messages on LLM failures.
- **Maintainability:** Clean modular FastAPI services (`agents/`, `rag/`, `llm/`, `services/`), separated prompts, typed Pydantic & TypeScript contracts.

---

## 6. UI/UX & Visual Design Direction
- **Aesthetic:** Editorial minimalism / understated productivity tool (no neon, no glowing borders, no animated backgrounds, no heavy glassmorphism).
- **Palette:**
  - Warm White `#FAFAF7` (main background)
  - Pure White `#FFFFFF` (cards/panels)
  - Charcoal Grey `#292D2A` (primary text)
  - Slate Grey `#737A73` (secondary text)
  - Light Grey `#E7E9E4` (borders/dividers)
  - Muted Lime `#B8C99A` (primary accent)
  - Deep Olive `#596B45` (secondary accent)
  - Soft Sage `#E9EFE2` (active/selected backgrounds)
- **Typography:** `Inter` (primary UI) and `DM Sans` / `Manrope` (headings).

---

## 7. Acceptance Criteria
| ID | Criteria |
|---|---|
| AC-01 | New candidate can register and log in securely via JWT. |
| AC-02 | Candidate can upload a PDF resume (validated & size-checked). |
| AC-03 | System extracts raw text and parses structured Pydantic-validated JSON without fabricating missing fields. |
| AC-04 | Uploaded resume & parsed profile persist across logout/login. |
| AC-05 | Returning candidate can reuse a saved resume (and duplicate SHA-256 uploads reuse existing records). |
| AC-06 | Candidate can review/edit extracted profile before starting an interview. |
| AC-07 | Candidate can configure an interview with role, optional JD, type, difficulty, and duration. |
| AC-08 | Persistent FAISS RAG pipeline retrieves relevant knowledge/rubrics with fallback handling. |
| AC-09 | Interviewer Agent generates non-repetitive, context-aware questions and follow-ups. |
| AC-10 | Evaluator Agent produces structured 1–5 rubric scores and missing concepts per answer. |
| AC-11 | Active sessions survive browser refreshes without duplicating sessions. |
| AC-12 | Historical interview sessions retain the resume version active at creation time. |
| AC-13 | Completed interviews produce a consolidated report and Coach Agent improvement roadmap. |
| AC-14 | Users cannot access another user's resumes, sessions, or reports. |
| AC-15 | UI adheres to the Warm White / Charcoal / Muted Lime / Deep Olive design system. |
