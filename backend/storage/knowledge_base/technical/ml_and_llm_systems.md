---
title: Machine Learning, NLP & LLM Engineering Rubric
category: technical
topic: ml-nlp-llm
source: intervai-kb
---

## Classical ML & Evaluation
- Bias-variance trade-off, regularization (L1 sparsity vs L2 weight decay), data leakage prevention (fit scalers/vectorizers strictly on train split), and imbalanced classification metrics (Precision, Recall, F1, PR-AUC over accuracy).
- Cross-validation, hyperparameter tuning, and feature importance vs correlation.

## LLM & Agentic Systems
- Prompting & structured outputs (JSON schema enforcement + Pydantic validation, temperature trade-offs).
- Hallucination mitigation: RAG grounding, citation/context constraints, refusing ungrounded claims, and deterministic fallbacks when retrieval scores fall below threshold.
- Latency & cost optimization: model tiering (small/fast models for extraction vs larger models for synthesis), caching, chunk sizing, and bounded retries for rate limits.
