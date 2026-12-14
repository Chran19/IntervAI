# IntervAI — System Architecture & Diagrams

## 1. Architectural Principles (Free & Lightweight Stack)
- **Single Backend Service:** One modular FastAPI application (no microservices overhead) serving auth, resume processing, RAG, agents, and session APIs.
- **Free LLM Inference (Groq):** Uses Groq's OpenAI-compatible API via an abstract `llm_client.py` (fast tier e.g. `llama-3.1-8b-instant` for structured JSON extraction/routing, reasoning tier e.g. `llama-3.3-70b-versatile` for interview generation & deep evaluation).
- **Lightweight Local RAG:** Uses `fastembed` (ONNX, no PyTorch bloat) or `all-MiniLM-L6-v2` + persistent **FAISS** index on disk.
- **Persistence:** SQLite (`storage/intervai.db`) via SQLAlchemy + local protected disk storage (`storage/resumes/` for PDFs and `storage/faiss_index/` for FAISS vectors) — 100% local with zero cloud hosting required.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    User["Candidate Browser"] --> Next["Next.js App Router (TypeScript + Tailwind)"]
    Next -->|"REST + JWT"| API["FastAPI Backend"]

    subgraph Core["FastAPI Application Modules"]
        Auth["Auth & JWT Service"]
        ResumeSvc["Resume Parser & Version Service"]
        SessionSvc["Interview Session Manager"]
        ReportSvc["Report & Roadmap Service"]
    end

    API --> Auth
    API --> ResumeSvc
    API --> SessionSvc
    API --> ReportSvc

    subgraph AI["AI & RAG Layer"]
        Interviewer["Interviewer Agent"]
        Evaluator["Evaluator Agent"]
        Coach["Coach Agent"]
        RAG["RAG Retriever"]
        LLM["Groq LLM Client"]
    end

    SessionSvc --> Interviewer
    SessionSvc --> Evaluator
    ReportSvc --> Coach
    ResumeSvc --> LLM
    Interviewer --> RAG
    Evaluator --> RAG
    Interviewer --> LLM
    Evaluator --> LLM
    Coach --> LLM

    subgraph Storage["Persistent Storage"]
        DB["SQLite / PostgreSQL"]
        FAISS["FAISS Index + Metadata"]
        Files["Protected File Storage (PDFs & KB Docs)"]
    end

    Auth --> DB
    ResumeSvc --> DB
    ResumeSvc --> Files
    SessionSvc --> DB
    ReportSvc --> DB
    RAG --> FAISS
    RAG --> Files
```

---

## 3. Sequential Interview & Agent Orchestration Flow

```mermaid
sequenceDiagram
    actor C as Candidate
    participant FE as Next.js UI
    participant API as FastAPI Session Manager
    participant RAG as FAISS Retriever
    participant INT as Interviewer Agent (Groq)
    participant EVAL as Evaluator Agent (Groq)
    participant COACH as Coach Agent (Groq)
    participant DB as SQLite / Postgres

    C->>FE: Configure Interview (Resume, Role, JD, Type, Difficulty)
    FE->>API: POST /interview/start
    API->>DB: Load Resume Snapshot + Create Session
    API->>RAG: Retrieve Role & Topic Context
    RAG-->>API: Top-k Knowledge Chunks
    API->>INT: Generate Question #1
    INT-->>API: Question #1
    API->>DB: Save Question #1
    API-->>FE: Return Session + Question #1

    loop For Each Question Turn
        C->>FE: Submit Answer
        FE->>API: POST /interview/{id}/answer
        API->>DB: Save Answer
        API->>RAG: Retrieve Rubric & Reference Concepts
        RAG-->>API: Top-k Rubric Chunks
        API->>EVAL: Grade Answer (1-5 Scale + Missing Points)
        EVAL-->>API: Structured Evaluation JSON
        API->>DB: Store Evaluation (Hidden from UI during interview)
        API->>INT: Decide Next Difficulty + Follow-up or New Topic
        INT-->>API: Next Question (or Complete Signal)
        API->>DB: Save Next Question
        API-->>FE: Display Next Question + Progress
    end

    C->>FE: Finish Interview
    FE->>API: POST /interview/{id}/finish
    API->>DB: Aggregate All Answer Evaluations
    API->>COACH: Synthesize Strengths, Gaps & Study Roadmap
    COACH-->>API: Final Report + Roadmap JSON
    API->>DB: Persist Interview Report & Mark Completed
    API-->>FE: Render Performance Report & Competency Radar
```

---

## 4. Resume Upload, Deduplication & Reuse Flow

```mermaid
flowchart TD
    Upload["Candidate Uploads PDF"] --> Validate["Validate MIME, Magic Bytes (%PDF), Size Limit"]
    Validate --> Hash["Compute SHA-256 File Hash"]
    Hash --> Check{"Same user_id + file_hash exists?"}
    Check -->|"Yes"| Reuse["Reuse Existing Resume Record & Parsed JSON"]
    Check -->|"No"| Extract["Extract Raw Text (PyMuPDF / pypdf)"]
    Extract --> EmptyCheck{"Extracted text usable?"}
    EmptyCheck -->|"No"| ScannedErr["Return Error: Empty or Scanned PDF"]
    EmptyCheck -->|"Yes"| LLMParse["Groq LLM Structured Extraction"]
    LLMParse --> Pydantic["Validate with Pydantic ResumeProfile Schema"]
    Pydantic --> Store["Save PDF to Protected Storage + Store Record & Version in DB"]
    Store --> Review["Candidate Reviews / Edits Extracted Profile"]
    Reuse --> Ready["Ready for Interview Selection"]
    Review --> Ready
```

---

## 5. RAG Knowledge Pipeline

```mermaid
flowchart LR
    Docs["KB Markdown / PDF / JSON Rubrics"] --> Loader["Document Loader"]
    Loader --> Chunk["Recursive Chunker (400-600 tokens, overlap 80)"]
    Chunk --> Embed["Lightweight Embeddings (fastembed ONNX / MiniLM)"]
    Embed --> Index["FAISS Vector Index + Chunk Metadata JSON"]
    Query["Question Topic / Answer Text + Role Filter"] --> EmbedQ["Query Embedding"]
    EmbedQ --> Search["FAISS Top-k Search + Metadata Filter"]
    Index --> Search
    Search --> Fallback{"Similarity >= Threshold?"}
    Fallback -->|"Yes"| Context["Inject Concise Context into Agent Prompt"]
    Fallback -->|"No"| General["Use Fallback Prompt Mode (No Forced Context)"]
```

---

## 6. Module Responsibilities (`intervai/backend/app`)

| Module | Responsibility |
|---|---|
| `core/` | Settings (`pydantic-settings`), JWT creation/verification, password hashing, file validation |
| `database/` | SQLAlchemy engine, session dependency, DB initialization |
| `models/` | ORM models (`User`, `Resume`, `InterviewSession`, `InterviewQuestion`, `InterviewAnswer`, `Evaluation`, `InterviewReport`, `KnowledgeDocument`) |
| `schemas/` | Pydantic v2 schemas for auth, canonical resume JSON, interview turns, evaluations, reports |
| `llm/llm_client.py` | Groq OpenAI-compatible client with model tiering (`fast` vs `reasoning`), retries, JSON-mode helper |
| `rag/` | Document loader, chunker, lightweight embedder, persistent FAISS store + filtered retriever |
| `agents/interviewer_agent.py` | Context-aware question generation, deduplication, adaptive difficulty & follow-up decision |
| `agents/evaluator_agent.py` | Rubric-grounded 1–5 scoring, missing concepts, strengths, probing signal |
| `agents/coach_agent.py` | Post-interview synthesis, weak-topic clustering, personalized learning roadmap |
| `services/` | Business orchestration (`resume_service.py`, `interview_service.py`, `report_service.py`) |
