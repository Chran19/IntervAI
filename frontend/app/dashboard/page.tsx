'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Award, Bookmark, BookOpen, CheckCircle2, Circle, FileText, Play, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { ScoreTrendChart } from '@/components/reports/ScoreTrendChart';
import { authApi, interviewApi, resumeApi } from '@/services/api';
import type { BookmarkedQuestion, InterviewHistoryItem, ResumeSummary, User } from '@/types';

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [history, setHistory] = useState<InterviewHistoryItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkedQuestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([authApi.me(), resumeApi.list(), interviewApi.history(), interviewApi.bookmarks()])
      .then(([u, r, h, b]) => {
        setUser(u);
        setResumes(r);
        setHistory(h);
        setBookmarks(b);
      })
      .finally(() => setLoading(false));
  }, []);

  const latestCompleted = history.find((item) => item.status === 'completed' && item.overall_score !== null);
  const activeSession = history.find((item) => item.status === 'in_progress');
  const completedCount = history.filter((h) => h.status === 'completed').length;

  const latestSkills = resumes[0]
    ? [
        ...resumes[0].parsed_profile.programming_languages,
        ...resumes[0].parsed_profile.frameworks_technologies,
        ...resumes[0].parsed_profile.technical_skills,
      ]
    : [];

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Workspace</p>
            <h1 className="font-heading text-2xl font-semibold">
              {user ? `Welcome, ${user.name}` : 'Candidate Dashboard'}
            </h1>
            <p className="text-xs text-slate mt-0.5">
              Track your resume profile, RAG readiness, bookmarked questions, and interview scores.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {activeSession && (
              <Link href={`/interview/${activeSession.id}`} className="btn-secondary px-4 py-2 text-sm font-medium">
                Resume active interview
              </Link>
            )}
            <Link href="/copilot" className="btn-secondary px-4 py-2 text-sm font-medium inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-deepolive" />
              <span>AI Copilot</span>
            </Link>
            <Link href="/interview" className="btn-primary px-4 py-2 text-sm font-medium inline-flex items-center gap-1.5">
              <Play className="h-3.5 w-3.5" />
              <span>Start Interview</span>
            </Link>
          </div>
        </header>

        {loading ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="card-editorial p-5 space-y-3 animate-pulse">
                  <div className="h-3 w-24 rounded bg-lightgrey/70" />
                  <div className="h-7 w-14 rounded bg-lightgrey/80" />
                  <div className="h-3 w-20 rounded bg-lightgrey/60" />
                </div>
              ))}
            </div>
            <div className="grid gap-5 md:grid-cols-12">
              <div className="md:col-span-7 card-editorial p-6 h-60 animate-pulse bg-white" />
              <div className="md:col-span-5 card-editorial p-6 h-60 animate-pulse bg-white" />
            </div>
          </div>
        ) : (
          <>
            {(resumes.length === 0 || completedCount === 0) && (
              <section className="card-editorial p-5 bg-softsage/40 border-mutedlime/60 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Getting Started</p>
                    <h2 className="font-heading text-base font-semibold">Quick 3-Step Onboarding</h2>
                  </div>
                  <span className="text-xs text-deepolive font-medium">
                    {[resumes.length > 0, history.length > 0, completedCount > 0].filter(Boolean).length} / 3 complete
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <Link href="/resume" className="bg-white border border-lightgrey rounded p-3 flex items-start gap-2.5 hover:border-deepolive transition-colors">
                    {resumes.length > 0 ? (
                      <CheckCircle2 className="h-4 w-4 text-deepolive shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold text-charcoal">1. Upload PDF Resume</div>
                      <p className="text-slate mt-0.5">Parse &amp; review your 12-section structured profile once.</p>
                    </div>
                  </Link>
                  <Link href="/interview" className="bg-white border border-lightgrey rounded p-3 flex items-start gap-2.5 hover:border-deepolive transition-colors">
                    {history.length > 0 ? (
                      <CheckCircle2 className="h-4 w-4 text-deepolive shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold text-charcoal">2. Configure Role &amp; JD</div>
                      <p className="text-slate mt-0.5">Preview JD skill match and start an adaptive session.</p>
                    </div>
                  </Link>
                  <Link href={activeSession ? `/interview/${activeSession.id}` : '/interview'} className="bg-white border border-lightgrey rounded p-3 flex items-start gap-2.5 hover:border-deepolive transition-colors">
                    {completedCount > 0 ? (
                      <CheckCircle2 className="h-4 w-4 text-deepolive shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold text-charcoal">3. Generate Coach Report</div>
                      <p className="text-slate mt-0.5">Unlock 1–5 rubric scores, radar &amp; study roadmap.</p>
                    </div>
                  </Link>
                </div>
              </section>
            )}

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="card-editorial p-5 hover:border-mutedlime transition-colors">
                <div className="flex items-center justify-between text-xs text-slate mb-1.5">
                  <span>Saved Resumes</span>
                  <span className="p-1.5 rounded bg-softsage text-deepolive">
                    <FileText className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="font-heading text-2xl font-semibold">{resumes.length}</p>
                <Link href="/resume" className="text-xs text-deepolive font-medium hover:underline mt-2 inline-flex items-center gap-1">
                  <span>{resumes.length > 0 ? 'Manage resumes' : 'Upload PDF'}</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              <div className="card-editorial p-5 hover:border-mutedlime transition-colors">
                <div className="flex items-center justify-between text-xs text-slate mb-1.5">
                  <span>Completed</span>
                  <span className="p-1.5 rounded bg-softsage text-deepolive">
                    <Play className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="font-heading text-2xl font-semibold">{completedCount}</p>
                <Link href="/history" className="text-xs text-deepolive font-medium hover:underline mt-2 inline-flex items-center gap-1">
                  <span>View history</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              <div className="card-editorial p-5 hover:border-mutedlime transition-colors">
                <div className="flex items-center justify-between text-xs text-slate mb-1.5">
                  <span>Latest Score</span>
                  <span className="p-1.5 rounded bg-softsage text-deepolive">
                    <Award className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="font-heading text-2xl font-semibold">
                  {latestCompleted ? `${latestCompleted.overall_score} / 5` : '—'}
                </p>
                {latestCompleted ? (
                  <Link
                    href={`/reports/${latestCompleted.id}`}
                    className="text-xs text-deepolive font-medium hover:underline mt-2 inline-flex items-center gap-1"
                  >
                    <span>Open report</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                ) : (
                  <span className="text-xs text-slate mt-2 inline-block">No report yet</span>
                )}
              </div>

              <div className="card-editorial p-5 hover:border-mutedlime transition-colors">
                <div className="flex items-center justify-between text-xs text-slate mb-1.5">
                  <span>Bookmarked Qs</span>
                  <span className="p-1.5 rounded bg-softsage text-deepolive">
                    <Bookmark className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="font-heading text-2xl font-semibold">{bookmarks.length}</p>
                <Link href="/bookmarks" className="text-xs text-deepolive font-medium hover:underline mt-2 inline-flex items-center gap-1">
                  <span>Review bookmarks</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </section>

            {/* Score Progression Chart + Resume Snapshot */}
            <section className="grid gap-5 md:grid-cols-12">
              <div className="md:col-span-7 card-editorial p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-heading text-base font-semibold">Score Progression</h2>
                    <p className="text-xs text-slate">Overall 1–5 rubric trend across completed mock interviews</p>
                  </div>
                  <Link href="/history" className="text-xs text-deepolive hover:underline">
                    Compare attempts
                  </Link>
                </div>
                <ScoreTrendChart items={history} />
              </div>

              <div className="md:col-span-5 card-editorial p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-base font-semibold">Active Resume Snapshot</h2>
                    <Link href="/resume" className="text-xs text-deepolive hover:underline">
                      Edit
                    </Link>
                  </div>
                  {resumes[0] ? (
                    <>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium truncate">{resumes[0].file_name}</span>
                        <span className="text-xs bg-softsage text-deepolive px-2 py-0.5 rounded shrink-0">
                          v{resumes[0].version}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {latestSkills.slice(0, 10).map((skill) => (
                          <span
                            key={skill}
                            className="text-[11px] bg-warmwhite border border-lightgrey text-charcoal px-2 py-0.5 rounded"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-slate">No resume uploaded yet. Upload a PDF once to personalize interviews.</p>
                  )}
                </div>

                <div className="pt-3 border-t border-lightgrey flex items-center justify-between text-xs">
                  <span className="text-slate inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-deepolive" />
                    <span>RAG Knowledge Base</span>
                  </span>
                  <Link href="/knowledge" className="text-deepolive font-medium hover:underline">
                    Manage guides
                  </Link>
                </div>
              </div>
            </section>

            {/* Recent Sessions */}
            <section className="card-editorial p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading text-base font-semibold">Recent Interview Sessions</h2>
                <Link href="/history" className="text-xs text-deepolive hover:underline">
                  View all
                </Link>
              </div>
              {history.length > 0 ? (
                <ul className="divide-y divide-lightgrey text-sm">
                  {history.slice(0, 5).map((item) => (
                    <li key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-medium">{item.job_role}</div>
                        <div className="text-xs text-slate">
                          {item.interview_type} · {item.difficulty} · {new Date(item.started_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded capitalize font-medium ${
                            item.status === 'completed'
                              ? 'bg-softsage text-deepolive'
                              : item.status === 'in_progress'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-warmwhite text-slate border border-lightgrey'
                          }`}
                        >
                          {item.status.replace('_', ' ')}
                        </span>
                        <Link
                          href={item.status === 'completed' ? `/reports/${item.id}` : `/interview/${item.id}`}
                          className="text-xs font-medium text-deepolive hover:underline"
                        >
                          {item.status === 'completed'
                            ? `Report (${item.overall_score ?? '-'}/5)`
                            : item.status === 'in_progress'
                              ? 'Resume'
                              : 'View'}
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate">No interviews started yet.</p>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
