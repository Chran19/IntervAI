"""Groq LLM client with retry/backoff and JSON-mode parsing."""
from __future__ import annotations

import json
import re
import time
from typing import Any

import httpx

from app.core.config import get_settings


class LLMServiceError(RuntimeError):
    """Raised when the Groq API is unconfigured, unreachable, or returns invalid output."""


def _strip_json_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


class GroqLLMClient:
    """Thin, swappable OpenAI-compatible client targeting Groq's free/developer tier."""

    def __init__(self) -> None:
        self.settings = get_settings()

    def _resolve_model(self, tier: str) -> str:
        if tier == "fast":
            return self.settings.groq_fast_model
        return self.settings.groq_reasoning_model

    def chat(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        tier: str = "reasoning",
        temperature: float = 0.2,
        max_tokens: int = 1500,
        json_mode: bool = False,
        retries: int = 2,
    ) -> str:
        api_key = self.settings.groq_api_key.strip()
        if not api_key or api_key == "your_groq_api_key_here":
            raise LLMServiceError("GROQ_API_KEY is not configured in backend/.env")

        url = f"{self.settings.groq_base_url.rstrip('/')}/chat/completions"
        payload: dict[str, Any] = {
            "model": self._resolve_model(tier),
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }

        last_error: Exception | None = None
        for attempt in range(retries + 1):
            try:
                with httpx.Client(timeout=45.0) as client:
                    resp = client.post(url, json=payload, headers=headers)
                if resp.status_code in (429, 500, 502, 503, 504) and attempt < retries:
                    time.sleep(1.5 * (2 ** attempt))
                    continue
                if resp.status_code >= 400:
                    raise LLMServiceError(f"Groq API error {resp.status_code}: {resp.text[:250]}")
                data = resp.json()
                return str(data["choices"][0]["message"]["content"]).strip()
            except httpx.HTTPError as exc:
                last_error = exc
                if attempt < retries:
                    time.sleep(1.5 * (2 ** attempt))
                    continue
                raise LLMServiceError(f"Groq API connection error: {exc}") from exc

        raise LLMServiceError(f"Groq request failed after retries: {last_error}")

    def chat_json(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        tier: str = "fast",
        temperature: float = 0.1,
        max_tokens: int = 1800,
    ) -> dict[str, Any]:
        raw = self.chat(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            tier=tier,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=True,
        )
        cleaned = _strip_json_fences(raw)
        try:
            parsed = json.loads(cleaned)
        except json.JSONDecodeError as exc:
            raise LLMServiceError(f"LLM returned invalid JSON: {exc}") from exc
        if not isinstance(parsed, dict):
            raise LLMServiceError("Expected JSON object from LLM")
        return parsed

    def transcribe_audio(self, audio_bytes: bytes, filename: str = "answer.webm", content_type: str = "audio/webm") -> str:
        """Transcribe recorded speech using Groq's Whisper endpoint."""
        api_key = self.settings.groq_api_key.strip()
        if not api_key or api_key == "your_groq_api_key_here":
            raise LLMServiceError("GROQ_API_KEY is not configured in backend/.env")

        url = f"{self.settings.groq_base_url.rstrip('/')}/audio/transcriptions"
        headers = {"Authorization": f"Bearer {api_key}"}
        files = {"file": (filename, audio_bytes, content_type)}
        data = {"model": self.settings.groq_whisper_model, "response_format": "json"}

        try:
            with httpx.Client(timeout=45.0) as client:
                resp = client.post(url, headers=headers, files=files, data=data)
            if resp.status_code >= 400:
                raise LLMServiceError(f"Groq Whisper error {resp.status_code}: {resp.text[:250]}")
            payload = resp.json()
            return str(payload.get("text", "")).strip()
        except httpx.HTTPError as exc:
            raise LLMServiceError(f"Groq Whisper connection error: {exc}") from exc


def get_llm_client() -> GroqLLMClient:
    return GroqLLMClient()
