"""Action Copilot service: resolves user state, executes safe backend tools, and persists prep briefs."""
from __future__ import annotations

import re
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.agents.copilot_agent import (
    CrashPlanPayload,
    PlannedToolCall,
    PrepPackPayload,
    plan_copilot_actions,
    synthesize_copilot_reply,
    synthesize_crash_plan_content,
    synthesize_prep_pack_content,
)
from app.llm.llm_client import LLMServiceError
from app.models.entities import (
    InterviewQuestion,
    InterviewSession,
    PrepBrief,
    Resume,
    User,
)
from app.rag.retriever import RetrievedChunk, get_retriever
from app.schemas.copilot import (
    CopilotActionCard,
    CopilotCommandRequest,
    CopilotCommandResponse,
    PrepBriefOut,
)
from app.schemas.interview import InterviewStartRequest
from app.services.interview_service import analyze_resume_jd_fit, start_interview_session
from app.services.roadmap_service import build_structured_roadmap


def _resolve_user_resume(
    resumes: list[Resume],
    *,
    pinned_resume_id: int | None = None,
    resume_version: int | None = None,
    resume_query: str | None = None,
    command_text: str = "",
) -> Resume | None:
    if not resumes:
        return None
    if pinned_resume_id is not None:
        for r in resumes:
            if r.id == pinned_resume_id:
                return r

    # Check explicit version or ID mentioned in tool call or natural text ("resume 28", "v2")
    version_num = resume_version
    if version_num is None:
        m = re.search(r"\b(?:resume|cv|version|v)\s*#?(\d{1,4})\b", command_text, re.IGNORECASE)
        if m:
            version_num = int(m.group(1))

    if version_num is not None:
        for r in resumes:
            if r.version == version_num:
                return r
        for r in resumes:
            if r.id == version_num:
                return r

    q = (resume_query or "").strip().lower()
    if q:
        for r in resumes:
            if q in r.file_name.lower():
                return r

    # Default to latest uploaded resume (already ordered newest first)
    return resumes[0]


def _compute_history_diagnosis(db: Session, user_id: int, role_filter: str | None = None) -> dict[str, Any]:
    sessions = (
        db.query(InterviewSession)
        .filter(InterviewSession.user_id == user_id)
        .order_by(InterviewSession.started_at.desc())
        .all()
    )
    completed = [s for s in sessions if s.status == "completed" and s.report is not None]
    if role_filter:
        role_low = role_filter.strip().lower()
        role_matches = [s for s in completed if role_low in s.job_role.lower() or s.job_role.lower() in role_low]
        scoped = role_matches or completed
    else:
        scoped = completed

    if not scoped:
        return {
            "total_sessions": len(sessions),
            "completed_sessions": 0,
            "role_matched_sessions": 0,
            "average_overall_score": None,
            "score_trend": [],
            "weakest_dimensions": [],
            "recurring_weaknesses": [],
            "recurring_missing_concepts": [],
            "low_scoring_questions": [],
        }

    dim_totals: dict[str, list[float]] = {
        "technical_accuracy": [],
        "completeness": [],
        "clarity": [],
        "depth": [],
        "relevance": [],
    }
    weaknesses_count: dict[str, int] = {}
    missing_count: dict[str, int] = {}
    trend: list[dict[str, Any]] = []
    low_questions: list[dict[str, Any]] = []

    for s in reversed(scoped[:10]):
        rep = s.report
        if not rep:
            continue
        trend.append(
            {
                "session_id": s.id,
                "job_role": s.job_role,
                "overall_score": rep.overall_score,
                "date": s.started_at.date().isoformat(),
            }
        )
        for dim, val in (rep.competency_data or {}).items():
            if dim in dim_totals:
                dim_totals[dim].append(float(val))
        for w in rep.weaknesses or []:
            weaknesses_count[w] = weaknesses_count.get(w, 0) + 1
        for m in rep.missing_concepts or []:
            missing_count[m] = missing_count.get(m, 0) + 1
        for q in s.questions:
            if q.answer and q.answer.evaluation:
                ev = q.answer.evaluation
                avg = round(
                    (ev.technical_accuracy + ev.completeness + ev.clarity + ev.depth + ev.relevance) / 5.0,
                    2,
                )
                if avg <= 3.4:
                    low_questions.append(
                        {
                            "session_id": s.id,
                            "question_id": q.id,
                            "question": q.question_text[:180],
                            "score": avg,
                            "missing_points": ev.missing_points[:3],
                        }
                    )

    dim_avgs = {
        k: round(sum(v) / len(v), 2)
        for k, v in dim_totals.items()
        if v
    }
    weakest_dims = sorted(dim_avgs.items(), key=lambda kv: kv[1])[:3]
    top_weaknesses = [k for k, _ in sorted(weaknesses_count.items(), key=lambda kv: -kv[1])[:6]]
    top_missing = [k for k, _ in sorted(missing_count.items(), key=lambda kv: -kv[1])[:8]]

    scores = [t["overall_score"] for t in trend]
    avg_overall = round(sum(scores) / len(scores), 2) if scores else None

    return {
        "total_sessions": len(sessions),
        "completed_sessions": len(completed),
        "role_matched_sessions": len(scoped),
        "average_overall_score": avg_overall,
        "score_trend": trend,
        "dimension_averages": dim_avgs,
        "weakest_dimensions": [{"dimension": d, "average": val} for d, val in weakest_dims],
        "recurring_weaknesses": top_weaknesses,
        "recurring_missing_concepts": top_missing,
        "low_scoring_questions": low_questions[:6],
    }


def _render_prep_pack_markdown(
    pack: PrepPackPayload,
    job_role: str,
    resume_label: str,
    rag_sources: list[str],
) -> str:
    lines = [
        f"# {pack.title}",
        f"**Target Role:** {job_role}  ",
        f"**Resume Used:** {resume_label}",
        "",
        "## Executive Summary",
        pack.executive_summary,
        "",
        "## Strengths to Pitch",
        *[f"- {s}" for s in pack.strengths_to_pitch],
        "",
        "## Weak Areas & Gaps to Fix",
        *[f"- {w}" for w in pack.weak_areas_to_fix],
        "",
        "## High-Probability Questions",
    ]
    for idx, q in enumerate(pack.likely_questions, 1):
        lines.append(f"### {idx}. {q.question}")
        lines.append(f"*Why likely:* {q.why_asked}")
        for kp in q.key_points:
            lines.append(f"- {kp}")
        lines.append("")
    if pack.study_checklist:
        lines.append("## Final Study Checklist")
        lines.extend(f"- [ ] {item}" for item in pack.study_checklist)
        lines.append("")
    if rag_sources:
        lines.append(f"*Grounded with sources: {', '.join(rag_sources)}*")
    return "\n".join(lines).strip()


def _render_crash_plan_markdown(
    plan: CrashPlanPayload,
    job_role: str,
    hours_available: int,
    rag_sources: list[str],
) -> str:
    lines = [
        f"# {plan.title}",
        f"**Target Role:** {job_role}  ",
        f"**Time Budget:** {hours_available} hour(s)",
        "",
        "## Overview",
        plan.executive_summary,
        "",
        "## Time-Boxed Study Schedule",
    ]
    for item in plan.schedule:
        lines.append(f"### {item.slot} — {item.topic}")
        lines.append(f"**Focus:** {item.focus}")
        lines.append(f"- Action: {item.action}")
        lines.append("")
    if plan.quick_win_tips:
        lines.append("## Quick-Win Reminders")
        lines.extend(f"- {tip}" for tip in plan.quick_win_tips)
        lines.append("")
    if rag_sources:
        lines.append(f"*Grounded with sources: {', '.join(rag_sources)}*")
    return "\n".join(lines).strip()


def execute_copilot_command(
    db: Session,
    user: User,
    payload: CopilotCommandRequest,
) -> CopilotCommandResponse:
    """Plan and execute safe multi-tool actions across the user's workspace."""
    resumes = (
        db.query(Resume)
        .filter(Resume.user_id == user.id, Resume.is_deleted.is_(False))
        .order_by(Resume.version.desc(), Resume.created_at.desc())
        .all()
    )
    resumes_meta = [
        {"id": r.id, "version": r.version, "file_name": r.file_name}
        for r in resumes
    ]

    sessions = (
        db.query(InterviewSession)
        .filter(InterviewSession.user_id == user.id)
        .order_by(InterviewSession.started_at.desc())
        .limit(10)
        .all()
    )
    recent_history_meta = [
        {
            "id": s.id,
            "job_role": s.job_role,
            "interview_type": s.interview_type,
            "status": s.status,
            "overall_score": s.report.overall_score if s.report else None,
        }
        for s in sessions
    ]

    bookmarks_count = (
        db.query(InterviewQuestion)
        .join(InterviewSession, InterviewQuestion.session_id == InterviewSession.id)
        .filter(InterviewSession.user_id == user.id, InterviewQuestion.is_bookmarked.is_(True))
        .count()
    )

    try:
        plan = plan_copilot_actions(
            command=payload.command,
            history=[{"speaker": h.speaker, "message": h.message} for h in payload.history],
            resumes_meta=resumes_meta,
            recent_history_meta=recent_history_meta,
            bookmarks_count=bookmarks_count,
        )
    except LLMServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    tool_calls = plan.tool_calls
    if not tool_calls:
        tool_calls = [PlannedToolCall(tool="diagnose_history")]

    retriever = get_retriever()
    actions_executed: list[str] = []
    action_cards: list[CopilotActionCard] = []
    briefs_created: list[PrepBriefOut] = []
    executed_summaries: list[dict[str, Any]] = []
    all_rag_sources: list[str] = []
    launched_session_id: int | None = None

    for call in tool_calls:
        active_resume = _resolve_user_resume(
            resumes,
            pinned_resume_id=payload.resume_id,
            resume_version=call.resume_version,
            resume_query=call.resume_query,
            command_text=payload.command,
        )
        role = (call.job_role or (sessions[0].job_role if sessions else "Software Engineer")).strip()

        if call.tool == "generate_prep_brief":
            if not active_resume:
                executed_summaries.append(
                    {"tool": "generate_prep_brief", "status": "no_resume", "note": "Candidate has not uploaded a PDF resume yet."}
                )
                action_cards.append(
                    CopilotActionCard(
                        tool="generate_prep_brief",
                        title="Upload a Resume First",
                        detail="Upload a PDF resume in Resumes so I can build a personalized prep pack.",
                        href="/resume",
                    )
                )
                continue

            diagnosis = _compute_history_diagnosis(db, user.id, role)
            jd_fit = analyze_resume_jd_fit(db, user, active_resume.id, role, payload.job_description)
            rag_query = f"{role} {' '.join(diagnosis['recurring_missing_concepts'][:4])} {' '.join(jd_fit['missing_skills'][:4])}"
            kb_chunks = retriever.retrieve(rag_query)
            res_chunks = retriever.retrieve_resume_jd_chunks(
                rag_query,
                resume_text=active_resume.extracted_text,
                job_description=payload.job_description,
                top_k=2,
            )
            combined = kb_chunks + res_chunks
            sources = list(dict.fromkeys(str(c.metadata.get("title") or "Guide") for c in combined if c.metadata.get("title")))
            all_rag_sources.extend(sources)

            try:
                pack = synthesize_prep_pack_content(
                    job_role=role,
                    resume_label=f"{active_resume.file_name} (v{active_resume.version})",
                    resume_profile=active_resume.parsed_profile or {},
                    job_description=payload.job_description,
                    jd_fit=jd_fit,
                    history_diagnosis=diagnosis,
                    rag_chunks=combined,
                )
            except LLMServiceError as exc:
                raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

            md = _render_prep_pack_markdown(pack, role, f"{active_resume.file_name} (v{active_resume.version})", sources)
            brief = PrepBrief(
                user_id=user.id,
                resume_id=active_resume.id,
                brief_type="prep_pack",
                title=pack.title,
                job_role=role,
                summary=pack.executive_summary,
                content_markdown=md,
                brief_data={
                    **pack.model_dump(),
                    "rag_sources": sources,
                    "jd_match_percentage": jd_fit["match_percentage"],
                    "completed_sessions_analyzed": diagnosis["completed_sessions"],
                },
            )
            db.add(brief)
            db.commit()
            db.refresh(brief)
            brief_out = PrepBriefOut.model_validate(brief)
            briefs_created.append(brief_out)
            actions_executed.append("generate_prep_brief")
            action_cards.append(
                CopilotActionCard(
                    tool="generate_prep_brief",
                    title=pack.title,
                    detail=pack.executive_summary,
                    meta={"brief_id": brief.id, "resume": f"v{active_resume.version}", "sources": sources},
                )
            )
            executed_summaries.append(
                {
                    "tool": "generate_prep_brief",
                    "brief_id": brief.id,
                    "title": pack.title,
                    "resume_used": f"{active_resume.file_name} (v{active_resume.version})",
                    "jd_match_pct": jd_fit["match_percentage"],
                    "past_completed_analyzed": diagnosis["completed_sessions"],
                    "weak_areas": pack.weak_areas_to_fix[:4],
                }
            )

        elif call.tool == "build_crash_study_plan":
            hours = max(1, min(24, call.hours_available or 3))
            diagnosis = _compute_history_diagnosis(db, user.id, role)
            dag_phases = build_structured_roadmap(
                diagnosis["recurring_missing_concepts"],
                diagnosis["recurring_weaknesses"],
            )
            kb_chunks = retriever.retrieve(f"{role} {' '.join(diagnosis['recurring_missing_concepts'][:4])}")
            sources = list(dict.fromkeys(str(c.metadata.get("title") or "Guide") for c in kb_chunks if c.metadata.get("title")))
            all_rag_sources.extend(sources)

            try:
                crash = synthesize_crash_plan_content(
                    job_role=role,
                    hours_available=hours,
                    history_diagnosis=diagnosis,
                    dag_phases=dag_phases,
                    rag_chunks=kb_chunks,
                )
            except LLMServiceError as exc:
                raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

            md = _render_crash_plan_markdown(crash, role, hours, sources)
            brief = PrepBrief(
                user_id=user.id,
                resume_id=active_resume.id if active_resume else None,
                brief_type="crash_plan",
                title=crash.title,
                job_role=role,
                summary=crash.executive_summary,
                content_markdown=md,
                brief_data={**crash.model_dump(), "hours": hours, "dag_phases": dag_phases, "rag_sources": sources},
            )
            db.add(brief)
            db.commit()
            db.refresh(brief)
            briefs_created.append(PrepBriefOut.model_validate(brief))
            actions_executed.append("build_crash_study_plan")
            action_cards.append(
                CopilotActionCard(
                    tool="build_crash_study_plan",
                    title=crash.title,
                    detail=f"{hours}-hour prerequisite-ordered study plan created and saved.",
                    meta={"brief_id": brief.id, "slots": len(crash.schedule)},
                )
            )
            executed_summaries.append(
                {
                    "tool": "build_crash_study_plan",
                    "brief_id": brief.id,
                    "hours": hours,
                    "slots": [s.slot + ": " + s.topic for s in crash.schedule],
                }
            )

        elif call.tool == "diagnose_history":
            diagnosis = _compute_history_diagnosis(db, user.id, call.job_role)
            actions_executed.append("diagnose_history")
            weak_dims = ", ".join(f"{d['dimension'].replace('_', ' ')} ({d['average']}/5)" for d in diagnosis["weakest_dimensions"])
            action_cards.append(
                CopilotActionCard(
                    tool="diagnose_history",
                    title=f"History Diagnosis ({diagnosis['completed_sessions']} completed)",
                    detail=(
                        f"Average score: {diagnosis['average_overall_score']}/5. Lowest areas: {weak_dims or 'None yet'}."
                        if diagnosis["completed_sessions"] > 0
                        else "No completed interviews recorded yet. Complete one interview to unlock rubric trend diagnosis."
                    ),
                    href="/history",
                    meta=diagnosis,
                )
            )
            executed_summaries.append({"tool": "diagnose_history", **diagnosis})

        elif call.tool == "analyze_jd_fit":
            if not active_resume:
                executed_summaries.append({"tool": "analyze_jd_fit", "status": "no_resume"})
                continue
            fit = analyze_resume_jd_fit(db, user, active_resume.id, role, payload.job_description)
            actions_executed.append("analyze_jd_fit")
            action_cards.append(
                CopilotActionCard(
                    tool="analyze_jd_fit",
                    title=f"JD Match for {role}: {fit['match_percentage']}%",
                    detail=f"Matched: {', '.join(fit['matched_skills'][:5]) or 'None'} | Gaps: {', '.join(fit['missing_skills'][:5]) or 'None'}",
                    href=f"/interview?role={role}",
                    meta=fit,
                )
            )
            executed_summaries.append({"tool": "analyze_jd_fit", "resume": f"v{active_resume.version}", **fit})

        elif call.tool == "auto_bookmark_weak":
            threshold = max(1.0, min(5.0, float(call.score_threshold or 3.0)))
            rows = (
                db.query(InterviewQuestion)
                .join(InterviewSession, InterviewQuestion.session_id == InterviewSession.id)
                .filter(InterviewSession.user_id == user.id)
                .all()
            )
            newly_bookmarked: list[str] = []
            for q in rows:
                if q.answer and q.answer.evaluation and not q.is_bookmarked:
                    ev = q.answer.evaluation
                    avg = (ev.technical_accuracy + ev.completeness + ev.clarity + ev.depth + ev.relevance) / 5.0
                    if avg <= threshold:
                        q.is_bookmarked = True
                        newly_bookmarked.append(q.question_text[:90])
            if newly_bookmarked:
                db.commit()
            actions_executed.append("auto_bookmark_weak")
            action_cards.append(
                CopilotActionCard(
                    tool="auto_bookmark_weak",
                    title=f"Bookmarked {len(newly_bookmarked)} Weak Question(s)",
                    detail=f"Checked past questions scoring <= {threshold}/5 for flashcard revision.",
                    href="/bookmarks",
                    meta={"count": len(newly_bookmarked), "threshold": threshold},
                )
            )
            executed_summaries.append(
                {"tool": "auto_bookmark_weak", "threshold": threshold, "newly_bookmarked_count": len(newly_bookmarked), "examples": newly_bookmarked[:3]}
            )

        elif call.tool in ("start_drill_session", "start_mock_interview"):
            if not active_resume:
                executed_summaries.append({"tool": call.tool, "status": "no_resume"})
                action_cards.append(
                    CopilotActionCard(
                        tool=call.tool,
                        title="Upload Resume Required",
                        detail="Please upload a resume before launching a personalized mock or drill session.",
                        href="/resume",
                    )
                )
                continue

            is_drill = call.tool == "start_drill_session"
            diagnosis = _compute_history_diagnosis(db, user.id, role)
            topic = call.focus_topic or (
                diagnosis["recurring_missing_concepts"][0] if is_drill and diagnosis["recurring_missing_concepts"] else None
            )
            tq = call.target_questions or (3 if is_drill else None)
            dur = 12 if is_drill else 20

            new_session, first_q = start_interview_session(
                db,
                user,
                InterviewStartRequest(
                    resume_id=active_resume.id,
                    job_role=role,
                    job_description=payload.job_description,
                    interview_type=call.interview_type,
                    difficulty=call.difficulty,
                    duration_minutes=dur,
                    target_questions=tq,
                    focus_topic=topic,
                ),
            )
            launched_session_id = new_session.id
            actions_executed.append(call.tool)
            label = f"3-Q Drill: {topic}" if is_drill and topic else f"{role} ({call.difficulty})"
            action_cards.append(
                CopilotActionCard(
                    tool=call.tool,
                    title=f"Session #{new_session.id} Ready — {label}",
                    detail=f"First question queued using {active_resume.file_name} (v{active_resume.version}).",
                    href=f"/interview/{new_session.id}?voice=1",
                    meta={"session_id": new_session.id, "first_question": first_q.question_text},
                )
            )
            executed_summaries.append(
                {
                    "tool": call.tool,
                    "session_id": new_session.id,
                    "job_role": new_session.job_role,
                    "focus_topic": new_session.focus_topic,
                    "target_questions": new_session.target_questions,
                    "first_question": first_q.question_text,
                }
            )

        elif call.tool == "search_knowledge":
            kquery = (call.knowledge_query or payload.command)[:300]
            chunks: list[RetrievedChunk] = retriever.retrieve(kquery)
            sources = list(dict.fromkeys(str(c.metadata.get("title") or "Guide") for c in chunks if c.metadata.get("title")))
            all_rag_sources.extend(sources)
            actions_executed.append("search_knowledge")
            action_cards.append(
                CopilotActionCard(
                    tool="search_knowledge",
                    title=f"FAISS Knowledge Lookup ({len(chunks)} match(es))",
                    detail=f"Cited guides: {', '.join(sources) or 'No KB guide met similarity threshold.'}",
                    href="/knowledge",
                    meta={"sources": sources},
                )
            )
            executed_summaries.append(
                {
                    "tool": "search_knowledge",
                    "query": kquery,
                    "sources": sources,
                    "excerpts": [{"title": c.metadata.get("title"), "text": c.text[:350]} for c in chunks],
                }
            )

    try:
        reply_text = synthesize_copilot_reply(
            command=payload.command,
            executed_summaries=executed_summaries,
            clarification_needed=plan.clarification_needed,
        )
    except LLMServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    unique_sources = list(dict.fromkeys(all_rag_sources))
    return CopilotCommandResponse(
        reply=reply_text,
        actions_executed=list(dict.fromkeys(actions_executed)),
        action_cards=action_cards,
        briefs_created=briefs_created,
        launched_session_id=launched_session_id,
        rag_sources=unique_sources,
    )


def list_user_briefs(db: Session, user: User) -> list[PrepBriefOut]:
    rows = (
        db.query(PrepBrief)
        .filter(PrepBrief.user_id == user.id)
        .order_by(PrepBrief.created_at.desc())
        .all()
    )
    return [PrepBriefOut.model_validate(r) for r in rows]


def delete_user_brief(db: Session, user: User, brief_id: int) -> None:
    brief = (
        db.query(PrepBrief)
        .filter(PrepBrief.id == brief_id, PrepBrief.user_id == user.id)
        .first()
    )
    if not brief:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prep brief not found.")
    db.delete(brief)
    db.commit()
