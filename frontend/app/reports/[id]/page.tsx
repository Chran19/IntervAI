'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Bookmark,
  BookOpen,
  Download,
  ExternalLink,
  Lightbulb,
  MessageSquare,
  Printer,
  Send,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { CompetencyChart } from '@/components/reports/CompetencyChart';
import { interviewApi } from '@/services/api';
import type { InterviewReport, ModelAnswer, StructuredRoadmapPhase } from '@/types';

export default function ReportPage() {
  const params = useParams<{ id: string }>();
  const sessionId = Number(params.id);
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [structuredPhases, setStructuredPhases] = useState<StructuredRoadmapPhase[]>([]);
  const [modelAnswers, setModelAnswers] = useState<Record<number, ModelAnswer>>({});
  const [loadingModelId, setLoadingModelId] = useState<number | null>(null);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const [persona, setPersona] = useState<'coach' | 'hiring_manager'>('coach');
  const [chatHistory, setChatHistory] = useState<Array<{ speaker: 'user' | 'assistant'; message: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const [error, setError] = useState('');

  useEffect(() => {
    if (!Number.isFinite(sessionId)) return;
    interviewApi
      .report(sessionId)
      .then((rep) => {
        setReport(rep);
        return interviewApi.structuredRoadmap(sessionId).then((rm) => setStructuredPhases(rm.phases));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load report'));
  }, [sessionId]);

  async function handleToggleBookmark(questionId: number) {
    try {
      const updated = await interviewApi.bookmarkQuestion(sessionId, questionId);
      setReport((prev) =>
        prev
          ? {
              ...prev,
              turns: prev.turns.map((t) =>
                t.question.id === questionId
                  ? { ...t, question: { ...t.question, is_bookmarked: updated.is_bookmarked } }
                  : t,
              ),
            }
          : prev,
      );
    } catch {
      // ignore transient error
    }
  }

  async function handleShowModelAnswer(questionId: number) {
    if (modelAnswers[questionId]) return;
    setLoadingModelId(questionId);
    try {
      const ans = await interviewApi.modelAnswer(sessionId, questionId);
      setModelAnswers((prev) => ({ ...prev, [questionId]: ans }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load model answer');
    } finally {
      setLoadingModelId(null);
    }
  }

  async function handleSendChat(e: FormEvent) {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;
    const nextHistory = [...chatHistory, { speaker: 'user' as const, message: trimmed }];
    setChatHistory(nextHistory);
    setChatInput('');
    setChatLoading(true);
    try {
      const res = await interviewApi.coachChat(sessionId, {
        persona,
        message: trimmed,
        history: nextHistory,
      });
      setChatHistory([...nextHistory, { speaker: 'assistant', message: res.reply }]);
    } catch (err) {
      setChatHistory([
        ...nextHistory,
        { speaker: 'assistant', message: err instanceof Error ? err.message : 'Chat unavailable.' },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  function handleDownloadMarkdown() {
    if (!report) return;
    const lines = [
      `# IntervAI Performance Report #${report.session_id}`,
      `**Overall Score:** ${report.overall_score} / 5`,
      '',
      '## Competency Scores',
      ...Object.entries(report.competency_data).map(([k, v]) => `- ${k.replace('_', ' ')}: ${v}/5`),
      '',
      '## Strengths',
      ...report.strengths.map((s) => `- ${s}`),
      '',
      '## Weaknesses',
      ...report.weaknesses.map((w) => `- ${w}`),
      '',
      '## Missing Concepts',
      ...report.missing_concepts.map((m) => `- ${m}`),
      '',
      '## Improvement Roadmap',
      ...report.recommendations.map((r) => `- **[${r.priority}] ${r.weak_topic}**: ${r.action_plan}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `intervai-report-${report.session_id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const visibleTurns = report
    ? bookmarkedOnly
      ? report.turns.filter((t) => t.question.is_bookmarked)
      : report.turns
    : [];

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Performance Assessment</p>
            <h1 className="font-heading text-2xl font-semibold">Interview Report #{sessionId}</h1>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            {report && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadMarkdown}
                  className="btn-secondary px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export MD</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-secondary px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / PDF</span>
                </button>
              </>
            )}
            <Link href="/interview" className="btn-primary px-4 py-2 text-sm font-medium">
              Start New Interview
            </Link>
          </div>
        </header>

        {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded">{error}</p>}

        {!report ? (
          !error && <p className="text-sm text-slate">Loading evaluation report...</p>
        ) : (
          <>
            <section className="grid gap-5 md:grid-cols-2">
              <div className="card-editorial p-6 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-slate mb-1">Overall Score (AI Rubric Average)</p>
                  <p className="font-heading text-4xl font-semibold text-deepolive">{report.overall_score} / 5</p>
                </div>
                <div className="space-y-2 mt-6">
                  {Object.entries(report.competency_data).map(([dim, score]) => (
                    <div key={dim} className="flex items-center justify-between text-sm">
                      <span className="capitalize text-charcoal">{dim.replace('_', ' ')}</span>
                      <span className="font-medium">{score} / 5</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card-editorial p-6">
                <h2 className="font-heading text-sm font-semibold mb-2">Competency Profile</h2>
                <CompetencyChart data={report.competency_data} />
              </div>
            </section>

            <section className="grid gap-5 md:grid-cols-3">
              <div className="card-editorial p-5">
                <h2 className="font-heading text-sm font-semibold mb-2">Strengths</h2>
                <ul className="text-xs text-slate space-y-1.5 list-disc pl-4">
                  {report.strengths.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
              <div className="card-editorial p-5">
                <h2 className="font-heading text-sm font-semibold mb-2">Weak Areas</h2>
                <ul className="text-xs text-slate space-y-1.5 list-disc pl-4">
                  {report.weaknesses.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              </div>
              <div className="card-editorial p-5">
                <h2 className="font-heading text-sm font-semibold mb-2">Missing Concepts</h2>
                <ul className="text-xs text-slate space-y-1.5 list-disc pl-4">
                  {report.missing_concepts.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              </div>
            </section>

            {/* Coach Agent Recommendations */}
            <section className="card-editorial p-6 space-y-4">
              <h2 className="font-heading text-base font-semibold">Improvement Roadmap (Coach Agent)</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {report.recommendations.map((rec, i) => (
                  <div key={i} className="border border-lightgrey rounded p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <strong className="text-sm">{rec.weak_topic}</strong>
                      <span className="text-xs bg-softsage text-deepolive px-2 py-0.5 rounded">{rec.priority}</span>
                    </div>
                    <p className="text-xs text-slate leading-relaxed">{rec.action_plan}</p>
                    {rec.recommended_resources.length > 0 && (
                      <p className="text-xs text-deepolive">Resources: {rec.recommended_resources.join(', ')}</p>
                    )}
                  </div>
                ))}
              </div>

              {structuredPhases.length > 0 && (
                <div className="pt-4 border-t border-lightgrey space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-deepolive">
                    <BookOpen className="h-4 w-4" />
                    <span>Prerequisite Study Phases &amp; Curated Links</span>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    {structuredPhases.map((phase) => (
                      <div key={phase.phase} className="bg-warmwhite border border-lightgrey rounded p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between font-semibold text-charcoal">
                          <span>Phase {phase.phase}: {phase.title}</span>
                          <span className="text-[11px] text-slate">{phase.duration}</span>
                        </div>
                        {phase.topics.map((t) => (
                          <div key={t.name} className="bg-white border border-lightgrey rounded p-2 space-y-1">
                            <div className="font-medium text-charcoal">
                              {t.name} <span className="text-slate font-normal">({t.estimated_hours}h)</span>
                            </div>
                            {t.prerequisites.length > 0 && (
                              <div className="text-[11px] text-slate">Prereqs: {t.prerequisites.join(', ')}</div>
                            )}
                            <div className="flex flex-wrap gap-2">
                              {t.resources.map((res) => (
                                <a
                                  key={res.url}
                                  href={res.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11px] text-deepolive hover:underline inline-flex items-center gap-0.5"
                                >
                                  <span>{res.title}</span>
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Question-by-Question Evaluation + Late Bookmark + Model Answer */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-semibold">Question-by-Question Evaluation</h2>
                <button
                  type="button"
                  onClick={() => setBookmarkedOnly((v) => !v)}
                  className={`btn-secondary px-3 py-1 text-xs inline-flex items-center gap-1.5 print:hidden ${
                    bookmarkedOnly ? 'bg-softsage text-deepolive border-mutedlime' : ''
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${bookmarkedOnly ? 'fill-current' : ''}`} />
                  <span>{bookmarkedOnly ? 'Showing Bookmarked' : 'Filter Bookmarked'}</span>
                </button>
              </div>
              {visibleTurns.length === 0 ? (
                <p className="text-xs text-slate card-editorial p-4">No matching questions found.</p>
              ) : (
                visibleTurns.map((t) => {
                  const ideal = modelAnswers[t.question.id];
                  return (
                    <div key={t.question.id} className="card-editorial p-5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate">
                        <span>Q{t.question.sequence_number} · {t.question.category} · {t.question.difficulty}</span>
                        <div className="flex items-center gap-2 print:hidden">
                          <button
                            type="button"
                            onClick={() => handleShowModelAnswer(t.question.id)}
                            disabled={loadingModelId === t.question.id}
                            className="btn-secondary px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                          >
                            <Lightbulb className="h-3 w-3 text-deepolive" />
                            <span>
                              {loadingModelId === t.question.id
                                ? 'Generating...'
                                : ideal
                                  ? 'Model Answer Loaded'
                                  : 'Show Model Answer'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleBookmark(t.question.id)}
                            className={`px-2.5 py-1 rounded border text-[11px] inline-flex items-center gap-1 ${
                              t.question.is_bookmarked
                                ? 'bg-softsage text-deepolive border-mutedlime font-medium'
                                : 'border-lightgrey text-slate hover:text-charcoal'
                            }`}
                          >
                            <Bookmark className={`h-3 w-3 ${t.question.is_bookmarked ? 'fill-current' : ''}`} />
                            <span>{t.question.is_bookmarked ? 'Bookmarked' : 'Add to Bookmarks'}</span>
                          </button>
                        </div>
                      </div>

                      <p className="text-sm font-semibold">{t.question.question_text}</p>
                      {t.answer && (
                        <p className="text-sm text-slate bg-warmwhite p-3 rounded border border-lightgrey whitespace-pre-wrap">
                          {t.answer.answer_text}
                        </p>
                      )}
                      {t.evaluation && (
                        <div className="pt-1 text-xs space-y-1">
                          <p className="text-deepolive font-medium">
                            Accuracy {t.evaluation.technical_accuracy}/5 · Completeness {t.evaluation.completeness}/5 · Clarity {t.evaluation.clarity}/5 · Depth {t.evaluation.depth}/5 · Relevance {t.evaluation.relevance}/5
                          </p>
                          <p className="text-charcoal">{t.evaluation.feedback}</p>
                        </div>
                      )}
                      {ideal && (
                        <div className="bg-softsage/40 border border-mutedlime/60 rounded p-3.5 text-xs space-y-2">
                          <div className="font-semibold text-deepolive">Model Answer (RAG Rubric Grounded)</div>
                          <p className="text-charcoal leading-relaxed">{ideal.ideal_answer}</p>
                          {ideal.key_points.length > 0 && (
                            <ul className="list-disc pl-4 text-slate space-y-0.5">
                              {ideal.key_points.map((kp, i) => <li key={i}>{kp}</li>)}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </section>

            {/* Post-Interview Multi-Persona Review Chat */}
            <section className="card-editorial p-6 space-y-4 print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-lightgrey pb-3">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-deepolive" />
                  <div>
                    <h2 className="font-heading text-base font-semibold">Post-Interview Review Chat</h2>
                    <p className="text-xs text-slate">Ask follow-up questions about your answers or hiring bar</p>
                  </div>
                </div>
                <div className="flex gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setPersona('coach')}
                    className={`px-3 py-1 rounded border ${
                      persona === 'coach'
                        ? 'bg-softsage text-deepolive border-mutedlime font-medium'
                        : 'border-lightgrey text-slate'
                    }`}
                  >
                    Interview Coach
                  </button>
                  <button
                    type="button"
                    onClick={() => setPersona('hiring_manager')}
                    className={`px-3 py-1 rounded border ${
                      persona === 'hiring_manager'
                        ? 'bg-softsage text-deepolive border-mutedlime font-medium'
                        : 'border-lightgrey text-slate'
                    }`}
                  >
                    Hiring Manager
                  </button>
                </div>
              </div>

              {chatHistory.length > 0 && (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {chatHistory.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded text-xs leading-relaxed ${
                        m.speaker === 'user'
                          ? 'bg-softsage/60 text-charcoal ml-8'
                          : 'bg-warmwhite border border-lightgrey text-charcoal mr-8'
                      }`}
                    >
                      <span className="font-semibold block mb-0.5 text-[11px] uppercase tracking-wider text-deepolive">
                        {m.speaker === 'user' ? 'You' : persona === 'coach' ? 'Coach' : 'Hiring Manager'}
                      </span>
                      <p className="whitespace-pre-wrap">{m.message}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSendChat} className="flex gap-2">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={
                    persona === 'coach'
                      ? 'e.g., How should I rewrite my answer on Redis caching?'
                      : 'e.g., Would this interview pass a backend hiring bar?'
                  }
                  className="flex-1 rounded border border-lightgrey px-3 py-2 text-sm focus:outline-none focus:border-deepolive"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="btn-primary px-4 py-2 text-sm font-medium inline-flex items-center gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{chatLoading ? 'Thinking...' : 'Ask'}</span>
                </button>
              </form>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
