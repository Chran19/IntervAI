# IntervAI — AI/ML, Generative AI, LLM, and RAG Theory

This document explains the theoretical foundations behind every AI, Machine Learning, Generative AI, Retrieval-Augmented Generation (RAG), and Multi-Agent component implemented in **IntervAI**, mapped directly to the modules in `intervai/backend`.

---

## 1. Generative AI & Large Language Models (LLMs)

### 1.1 Transformer Autoregressive Modeling
Modern LLMs used via Groq (`openai/gpt-oss-20b` and `openai/gpt-oss-120b` in `app/llm/llm_client.py`) are **decoder-only Transformers** trained on next-token prediction:

$$P(x_1, x_2, \dots, x_T) = \prod_{t=1}^{T} P(x_t \mid x_1, \dots, x_{t-1})$$

At each generation step, multi-head self-attention allows every token to weigh contextual relevance across the prompt (system instructions, retrieved RAG passages, candidate resume profile, job description, and prior conversation turns) before projecting logits onto the vocabulary via softmax.

### 1.2 Tiered Model Routing & Temperature Calibration
Rather than invoking a single model with uniform sampling across all workloads, IntervAI routes requests by cognitive complexity and determinism requirements:

- **Fast Extraction Tier (`openai/gpt-oss-20b`, `temperature=0.0`)**: Used for structured resume JSON extraction. Near-zero temperature collapses token sampling toward greedy decoding ($\arg\max P(x_t \mid x_{<t})$), minimizing hallucinated keys or fabricated credentials.
- **Reasoning Tier (`openai/gpt-oss-120b`)**:
  - **Evaluator Agent (`temperature=0.1`)**: Low randomness produces repeatable, rubric-aligned 1–5 integer scoring.
  - **Coach Agent (`temperature=0.2`) & Model Answer Generator (`temperature=0.2`)**: Low-to-moderate entropy keeps study roadmaps and ideal answers coherent while allowing natural phrasing.
  - **Interviewer Agent (`temperature=0.35`)**: Controlled diversity prevents repetitive question phrasing while keeping questions grounded in the candidate's projects and JD.
  - **Post-Interview Persona Chat (`temperature=0.3`)**: Balances conversational fluency with strict adherence to session evaluation facts.

### 1.3 Constrained Structured Outputs & Reliability
IntervAI enforces `response_format={"type": "json_object"}` in `GroqLLMClient` and validates payloads with **Pydantic** schemas (`ParsedResumeProfile`, `InterviewerDecision`, `EvaluationResult`, `CoachReportOutput`, `ModelAnswerOutput`). Transient HTTP `429` (rate limit) and `5xx` errors are handled using exponential backoff ($1.5 \times 2^{\text{attempt}}$ seconds).

---

## 2. Retrieval-Augmented Generation (RAG)

Pure LLMs rely solely on parametric memory frozen at training time, risking generic questions or ungrounded grading. **RAG** augments parametric knowledge with non-parametric domain retrieval at inference time.

### 2.1 Text Chunking (`app/rag/chunker.py`)
Reference interview guides and rubrics are segmented using overlapping sliding windows (`chunk_size=1100` characters, `overlap=180` characters), respecting paragraph and sentence boundaries. Overlap preserves semantic continuity for concepts split near chunk borders, while keeping chunks compact enough to fit cleanly within LLM context windows without diluting attention.

For session-specific resume + job description grounding (`retrieve_resume_jd_chunks` in `app/rag/retriever.py`), IntervAI uses tighter chunks (`650` characters, `100` overlap) and token-overlap scoring against the candidate profile and JD.

### 2.2 Dense Vector Embeddings (`app/rag/embeddings.py`)
IntervAI encodes text chunks and queries into dense semantic vectors using **FastEmbed** with the quantized **`BAAI/bge-small-en-v1.5`** ONNX embedding model.

Each vector $v \in \mathbb{R}^d$ is **L2-normalized**:

$$\hat{v} = \frac{v}{\|v\|_2}$$

Because every stored vector and query vector has unit norm ($\|\hat{v}\|_2 = 1$), their inner product equals **cosine similarity**:

$$\text{sim}(q, d) = \hat{q} \cdot \hat{d} = \frac{q \cdot d}{\|q\|_2 \|d\|_2} \in [-1, 1]$$

### 2.3 Vector Indexing & Retrieval (`app/rag/retriever.py`)
IntervAI stores normalized chunk vectors in **`faiss.IndexFlatIP(dim)`** (exact Inner Product search in FAISS), persisted on disk (`storage/faiss_index/index.faiss` and `chunks_metadata.json`).

At query time:
1. The query (job role, question topic, or candidate answer) is embedded into $\hat{q}$.
2. FAISS performs exact $k$-nearest neighbor search over normalized vectors.
3. **Metadata filtering** narrows candidates by `category` and `topic` (with an automatic relaxed-filter fallback if strict metadata filtering returns too few results).
4. **Similarity thresholding** (`RAG_SIMILARITY_THRESHOLD=0.32`, `RAG_TOP_K=4`) discards weak matches so irrelevant noise does not bias evaluation. If nothing meets the threshold, agents explicitly fall back rather than fabricating citations.

---

## 3. Sequential Multi-Agent Architecture (`app/agents/`)

IntervAI decomposes the interview lifecycle into three single-responsibility agents connected by structured state transitions rather than one monolithic prompt:

1. **Interviewer Agent (`interviewer_agent.py`)**  
   Conditions on the structured candidate profile, JD gap analysis, RAG context, prior conversation history, and adaptive difficulty policy to emit one contextual question at a time (`generate_next_question`), avoiding topic repetition.
2. **Evaluator Agent (`evaluator_agent.py`)**  
   Retrieves domain reference chunks relevant to the active question/answer via RAG and scores the candidate's response on a **1–5 scale** across five rubric dimensions:
   - `technical_accuracy`
   - `completeness`
   - `clarity`
   - `depth`
   - `relevance`  
   It also extracts `missing_points`, `strengths`, concise `feedback`, and `recommended_next_action` (`harder`, `continue`, `easier`, `followup`, or `redirect`).
3. **Coach Agent (`coach_agent.py`)**  
   Operates primarily post-session (`generate_coaching_report`) to synthesize across all turn-level evaluations—identifying recurring conceptual gaps, compiling strengths/weaknesses, generating tailored ideal answers (`generate_model_answer`), and powering persona-based follow-up coaching (`coach` vs `hiring_manager` in `report_persona_chat`).

### 3.1 Multi-Turn Adaptive Difficulty Control (`compute_next_difficulty`)
Rather than thrashing difficulty after a single outlier answer, `compute_next_difficulty` inspects a rolling window of recent evaluations (`len >= 2`):
- **Step Up** (`Beginner -> Intermediate -> Advanced`) when recent mean score $\ge 4.2$ and the evaluator recommends `"harder"`.
- **Step Down** (`Advanced -> Intermediate -> Beginner`) when recent mean score $\le 2.3$ and the evaluator recommends `"easier"`.
- Otherwise, maintains the current difficulty tier while allowing targeted follow-up probing.

---

## 4. Speech-to-Text (`whisper-large-v3-turbo`) & Browser TTS

- **Automatic Speech Recognition (STT)**: Candidate voice answers recorded via the browser MediaRecorder API (`audio/webm`) are sent to `/api/v1/interview/transcribe` and transcribed via Groq's **`whisper-large-v3-turbo`** encoder-decoder Whisper model (`GroqLLMClient.transcribe_audio`).
- **Text-to-Speech (TTS)**: Interviewer prompts can be read aloud locally using the Web Speech Synthesis API (`window.speechSynthesis`), avoiding server-side audio generation overhead.

---

## 5. Deterministic Skill Gap & Prerequisite DAG Modeling

While LLMs handle open-ended reasoning, deterministic graph and set algorithms ensure transparent diagnostics:

- **Resume-vs-JD Fit Analysis (`analyze_resume_jd_fit`, `_extract_jd_skills`)**: Extracts canonical technical skills via word-boundary regex matching and technical acronym/suffix detection, compares them against the candidate's parsed profile, computes match coverage, and supports interactive **What-If Skill Simulation** (`/api/v1/interview/simulate-fit`).
- **Prerequisite Directed Acyclic Graph (`app/services/roadmap_service.py`)**: `SKILL_TAXONOMY` models prerequisite dependencies between technical concepts. `build_structured_roadmap` traverses weak/missing concepts from the session report and orders study topics topologically into prerequisite-first phases so candidates build foundations before advanced topics.
