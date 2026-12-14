# IntervAI — API Specification & Canonical Schemas

Base URL (local): `http://localhost:8000/api/v1`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`) for all endpoints except `/auth/register`, `/auth/login`, and `/health`.

---

## 1. Canonical Structured Resume Schema (Pydantic Contract)

Used by `POST /resume/upload`, `GET /resume/{id}`, and `PUT /resume/{id}`. Missing values must strictly be `null` or `[]`—never fabricated.

```json
{
  "personal_info": {
    "full_name": "string | null",
    "location": "string | null",
    "summary": "string | null"
  },
  "contact_info": {
    "email": "string | null",
    "phone": "string | null",
    "linkedin": "string | null",
    "github": "string | null",
    "portfolio": "string | null"
  },
  "education": [
    {
      "degree": "string | null",
      "institution": "string | null",
      "field_of_study": "string | null",
      "start_year": "string | null",
      "end_year": "string | null",
      "grade": "string | null"
    }
  ],
  "school_education": [
    {
      "level": "10th | 12th | null",
      "school_name": "string | null",
      "board": "string | null",
      "year": "string | null",
      "score": "string | null"
    }
  ],
  "technical_skills": ["string"],
  "programming_languages": ["string"],
  "frameworks_technologies": ["string"],
  "projects": [
    {
      "name": "string",
      "technologies": ["string"],
      "description": "string | null",
      "highlights": ["string"]
    }
  ],
  "professional_experience": [
    {
      "role": "string",
      "company": "string | null",
      "duration": "string | null",
      "highlights": ["string"]
    }
  ],
  "internships": [
    {
      "role": "string",
      "organization": "string | null",
      "duration": "string | null",
      "highlights": ["string"]
    }
  ],
  "certifications": ["string"],
  "achievements": ["string"]
}
```

---

## 2. Endpoint Reference

### Health
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | No | Service health, DB status, FAISS index count |

### Authentication
| Method | Path | Auth | Request / Behavior |
|---|---|---|---|
| `POST` | `/auth/register` | No | `{ name, email, password }` → creates user, returns `{ access_token, token_type, user }` |
| `POST` | `/auth/login` | No | `{ email, password }` → verifies hash, returns `{ access_token, token_type, user }` |
| `GET` | `/auth/me` | Yes | Returns current authenticated user summary |
| `PUT` | `/auth/me` | Yes | Update basic profile (e.g., `name`) |

### Resume Management
| Method | Path | Auth | Request / Behavior |
|---|---|---|---|
| `POST` | `/resume/upload` | Yes | Multipart PDF (`max 5MB`). Checks `(user_id, sha256)`. Reuses existing record if duplicate; otherwise extracts text, parses via Groq + Pydantic, saves PDF & DB record. Returns `{ resume, is_duplicate }`. |
| `GET` | `/resume/list` | Yes | Lists non-deleted resumes owned by current user (`id`, `file_name`, `version`, `created_at`). |
| `GET` | `/resume/{id}` | Yes | Returns `parsed_profile`, `extracted_text`, and metadata (ownership enforced). |
| `PUT` | `/resume/{id}` | Yes | Allows user to correct/update `parsed_profile` (validated by Pydantic). |
| `DELETE` | `/resume/{id}` | Yes | Soft-deletes resume (`is_deleted = true`) so old interview reports remain valid. |

### Interview Lifecycle
| Method | Path | Auth | Request / Behavior |
|---|---|---|---|
| `POST` | `/interview/start` | Yes | `{ resume_id, job_role, job_description?, interview_type, difficulty, duration_minutes }`. Snapshots resume profile, retrieves RAG context, calls Interviewer Agent for Question #1. Returns `{ session, current_question }`. |
| `GET` | `/interview/history` | Yes | Lists user's sessions sorted newest first (`id`, `job_role`, `interview_type`, `status`, `overall_score`, `started_at`). |
| `GET` | `/interview/{id}` | Yes | Restores active/completed session state (questions + answers) for browser refresh recovery. |
| `GET` | `/interview/{id}/question` | Yes | Returns current unanswered question (or completion flag). |
| `POST` | `/interview/{id}/answer` | Yes | `{ question_id, answer_text }`. Idempotent per `question_id`. Runs Evaluator Agent (with RAG rubric) internally, stores evaluation, runs Interviewer Agent for next adaptive question/follow-up. Returns `{ status, next_question?, progress }`. *(Per-turn scores withheld during active interview.)* |
| `POST` | `/interview/{id}/finish` | Yes | Marks session `completed`, aggregates evaluations, invokes Coach Agent, persists and returns `InterviewReport`. |
| `POST` | `/interview/{id}/abandon` | Yes | Marks an `in_progress` session as `abandoned`. |
| `GET` | `/interview/{id}/report` | Yes | Retrieves saved `InterviewReport` + per-question Q&A & evaluation breakdown. |
| `GET` | `/roadmap/{id}` | Yes | Returns the Coach Agent's prioritized skill-gap roadmap for session `{id}`. |

---

## 3. Error Contract
All errors return consistent JSON:
```json
{
  "detail": "Human-readable message",
  "error_code": "DUPLICATE_SUBMISSION | INVALID_PDF | LLM_UNAVAILABLE | SESSION_COMPLETED | UNAUTHORIZED"
}
```
- `400` / `422`: Invalid PDF, empty/scanned PDF, empty answer, schema validation error.
- `401` / `403`: Missing/invalid JWT or accessing another user's resource.
- `404`: Resume, session, or report not found for user.
- `409`: Session already completed or answer already submitted for that question.
- `502` / `503`: Groq API unavailable or rate-limited (retried with exponential backoff before failing cleanly).
