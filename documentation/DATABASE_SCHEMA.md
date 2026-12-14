# IntervAI — Database Schema & Persistence Rules

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ RESUMES : owns
    USERS ||--o{ INTERVIEW_SESSIONS : starts
    RESUMES ||--o{ INTERVIEW_SESSIONS : referenced_by
    INTERVIEW_SESSIONS ||--o{ INTERVIEW_QUESTIONS : contains
    INTERVIEW_QUESTIONS ||--o| INTERVIEW_ANSWERS : answered_by
    INTERVIEW_SESSIONS ||--o{ INTERVIEW_ANSWERS : tracks
    INTERVIEW_ANSWERS ||--o| EVALUATIONS : graded_by
    INTERVIEW_SESSIONS ||--o| INTERVIEW_REPORTS : produces
    KNOWLEDGE_DOCUMENTS ||--o{ DOCUMENT_CHUNKS : splits_into

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        datetime created_at
    }

    RESUMES {
        int id PK
        int user_id FK
        string file_name
        string file_path
        string file_hash
        text extracted_text
        json parsed_profile
        int version
        boolean is_deleted
        datetime created_at
    }

    INTERVIEW_SESSIONS {
        int id PK
        int user_id FK
        int resume_id FK
        json resume_snapshot
        string job_role
        text job_description
        string interview_type
        string difficulty
        int duration_minutes
        string status
        int current_question_number
        datetime started_at
        datetime completed_at
    }

    INTERVIEW_QUESTIONS {
        int id PK
        int session_id FK
        text question_text
        string category
        string difficulty
        int sequence_number
        boolean is_followup
        datetime created_at
    }

    INTERVIEW_ANSWERS {
        int id PK
        int question_id FK
        int session_id FK
        text answer_text
        datetime submitted_at
    }

    EVALUATIONS {
        int id PK
        int answer_id FK
        int technical_accuracy
        int completeness
        int clarity
        int depth
        int relevance
        json missing_points
        json strengths
        text feedback
        string recommended_next_action
        datetime created_at
    }

    INTERVIEW_REPORTS {
        int id PK
        int session_id FK
        float overall_score
        json competency_data
        json strengths
        json weaknesses
        json missing_concepts
        json recommendations
        datetime generated_at
    }

    KNOWLEDGE_DOCUMENTS {
        int id PK
        string title
        string category
        string topic
        string source
        string file_path
        datetime created_at
    }

    DOCUMENT_CHUNKS {
        int id PK
        int document_id FK
        int faiss_vector_id
        text chunk_text
        json metadata
    }
```

---

## 2. Key Design Decisions for Persistence

1. **User-Scoped Duplicate Check:** Index `(user_id, file_hash)` on `resumes` so duplicate detection prevents re-parsing for the same user without leaking or sharing records across users.
2. **Resume Snapshot on Sessions:** `interview_sessions.resume_snapshot` stores a frozen copy of `parsed_profile` + `version` at session start. Even if a user edits or soft-deletes a resume later (`is_deleted = true`), historical reports remain intact.
3. **One Answer & Evaluation per Question:** Unique constraints on `interview_answers.question_id` and `evaluations.answer_id` prevent duplicate submissions/evaluations on double-clicks or retries.
4. **Files Outside DB:** Original PDFs live in `backend/storage/resumes/{user_id}/{uuid}.pdf` (never served directly as public static files); only paths live in SQLite/PostgreSQL.
5. **Persistent FAISS Index:** Saved to `backend/storage/faiss_index/index.faiss` alongside `DOCUMENT_CHUNKS` in SQLite/metadata JSON so restarts do not trigger re-embedding.
6. **Local-Only Persistence:** SQLite (`storage/intervai.db`) + local disk (`storage/resumes/` and `storage/faiss_index/`) keeps everything persistent across restarts with zero external database or cloud storage setup.
