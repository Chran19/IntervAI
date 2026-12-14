"""Tests for authentication, user isolation, resume extraction, and duplicate detection."""
from __future__ import annotations

from app.schemas.resume import ResumeProfile


def _register(client, name: str, email: str, password: str = "secret123") -> str:
    res = client.post("/api/v1/auth/register", json={"name": name, "email": email, "password": password})
    assert res.status_code == 201
    return res.json()["access_token"]


def test_register_login_and_me(client):
    token = _register(client, "Aarav", "aarav@example.com")
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "aarav@example.com"

    login = client.post("/api/v1/auth/login", json={"email": "aarav@example.com", "password": "secret123"})
    assert login.status_code == 200
    assert "access_token" in login.json()


def test_resume_upload_duplicate_and_isolation(client, monkeypatch):
    from app.services import resume_service

    monkeypatch.setattr(resume_service, "extract_pdf_text", lambda _bytes: "Aarav Sharma Python FastAPI SQL Project IntervAI")
    monkeypatch.setattr(
        resume_service,
        "_parse_resume_with_llm",
        lambda _text: ResumeProfile(
            personal_info={"full_name": "Aarav Sharma", "location": None, "summary": None},
            programming_languages=["Python"],
            frameworks_technologies=["FastAPI"],
        ),
    )

    token_a = _register(client, "User A", "a@example.com")
    token_b = _register(client, "User B", "b@example.com")

    pdf_bytes = b"%PDF-1.4 sample resume bytes"
    first = client.post(
        "/api/v1/resume/upload",
        headers={"Authorization": f"Bearer {token_a}"},
        files={"file": ("resume.pdf", pdf_bytes, "application/pdf")},
    )
    assert first.status_code == 201
    assert first.json()["is_duplicate"] is False
    resume_id = first.json()["resume"]["id"]

    # Same user uploading same file must reuse existing record
    dup = client.post(
        "/api/v1/resume/upload",
        headers={"Authorization": f"Bearer {token_a}"},
        files={"file": ("resume_copy.pdf", pdf_bytes, "application/pdf")},
    )
    assert dup.status_code == 201
    assert dup.json()["is_duplicate"] is True
    assert dup.json()["resume"]["id"] == resume_id

    # Different user cannot read User A's resume
    forbidden = client.get(
        f"/api/v1/resume/{resume_id}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert forbidden.status_code == 404


def test_achievements_fallback_and_account_management(client):
    from app.services.resume_service import _extract_achievements_fallback

    sample_text = (
        "PROJECTS\n- IntervAI\n\n"
        "ACHIEVEMENTS\n"
        "• Winner of Smart India Hackathon 2025\n"
        "- Top 5% in CodeChef Starters\n\n"
        "CERTIFICATIONS\n"
        "- AWS Cloud Practitioner\n"
    )
    items = _extract_achievements_fallback(sample_text)
    assert items == ["Winner of Smart India Hackathon 2025", "Top 5% in CodeChef Starters"]

    token = _register(client, "Settings User", "settings@example.com", "oldpass123")
    pw_res = client.put(
        "/api/v1/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={"current_password": "oldpass123", "new_password": "newpass456"},
    )
    assert pw_res.status_code == 200

    login_new = client.post("/api/v1/auth/login", json={"email": "settings@example.com", "password": "newpass456"})
    assert login_new.status_code == 200

    del_res = client.delete("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert del_res.status_code == 204

    login_after_del = client.post("/api/v1/auth/login", json={"email": "settings@example.com", "password": "newpass456"})
    assert login_after_del.status_code == 401
