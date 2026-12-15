'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, FlaskConical, Mic, Play, Sparkles, Target } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { interviewApi, resumeApi } from '@/services/api';
import type { FitAnalysis, ResumeSummary, SimulateFitResult } from '@/types';

function InterviewSetupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [resumeId, setResumeId] = useState<number | ''>('');
  const [jobRole, setJobRole] = useState('Backend Developer');
  const [jobDescription, setJobDescription] = useState('');
  const [interviewType, setInterviewType] = useState('Technical');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [focusTopic, setFocusTopic] = useState('');
  const [targetQuestions, setTargetQuestions] = useState<number | undefined>(undefined);
  const [timedMode, setTimedMode] = useState(true);
  const [voiceMode, setVoiceMode] = useState(true);

  const [fitAnalysis, setFitAnalysis] = useState<FitAnalysis | null>(null);
  const [whatIfInput, setWhatIfInput] = useState('');
  const [simResult, setSimResult] = useState<SimulateFitResult | null>(null);
  const [simulating, setSimulating] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const paramRole = searchParams.get('role');
    const paramJd = searchParams.get('jd');
    const paramFocus = searchParams.get('focus_topic');
    const paramQs = searchParams.get('questions');
    const paramResumeId = searchParams.get('resume_id');
    if (paramRole) setJobRole(paramRole);
    if (paramJd) setJobDescription(paramJd);
    if (paramFocus) setFocusTopic(paramFocus);
    if (paramQs && Number.isFinite(Number(paramQs))) {
      setTargetQuestions(Math.max(2, Math.min(10, Number(paramQs))));
    }

    resumeApi.list().then((list) => {
      setResumes(list);
      if (paramResumeId && list.some((r) => r.id === Number(paramResumeId))) {
        setResumeId(Number(paramResumeId));
      } else if (list[0]) {
        setResumeId(list[0].id);
      }
    });
  }, [searchParams]);

  // Debounced automatic live JD fit update whenever resume, role, or JD changes
  useEffect(() => {
    if (!resumeId || !jobRole.trim()) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setAnalyzing(true);
      setSimResult(null);
      interviewApi
        .analyzeFit({
          resume_id: Number(resumeId),
          job_role: jobRole.trim(),
          job_description: jobDescription.trim() || undefined,
        })
        .then((res) => {
          if (cancelled) return;
          setFitAnalysis(res);
          if (res.missing_skills.length > 0) {
            setWhatIfInput((prev) => prev || res.missing_skills.slice(0, 2).join(', '));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setAnalyzing(false);
        });
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [resumeId, jobRole, jobDescription]);

  async function handleSimulateWhatIf() {
    if (!resumeId || !whatIfInput.trim()) return;
    setSimulating(true);
    try {
      const added = whatIfInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await interviewApi.simulateFit({
        resume_id: Number(resumeId),
        job_role: jobRole,
        job_description: jobDescription || undefined,
        added_skills: added,
        removed_skills: [],
      });
      setSimResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'What-if simulation failed');
    } finally {
      setSimulating(false);
    }
  }

  async function handleStart(e: FormEvent) {
    e.preventDefault();
    if (!resumeId) {
      setError('Please upload or select a saved resume first.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await interviewApi.start({
        resume_id: Number(resumeId),
        job_role: jobRole,
        job_description: jobDescription || undefined,
        interview_type: interviewType,
        difficulty,
        duration_minutes: durationMinutes,
        target_questions: targetQuestions,
        focus_topic: focusTopic.trim() || undefined,
      });
      const query = new URLSearchParams();
      if (!timedMode) query.set('timed', '0');
      if (voiceMode) query.set('voice', '1');
      const qs = query.toString();
      router.push(`/interview/${res.session.id}${qs ? `?${qs}` : ''}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start interview');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Interview Configuration</p>
        <h1 className="font-heading text-2xl font-semibold">Set up a mock interview</h1>
        <p className="text-sm text-slate mt-1">
          Configure your target role and Job Description on the left while reviewing your live skill fit on the right.
        </p>
      </div>

      {resumes.length === 0 ? (
        <div className="card-editorial p-6 space-y-3 max-w-xl">
          <p className="text-sm text-charcoal">You need a saved resume before starting an interview.</p>
          <Link href="/resume" className="btn-primary px-4 py-2 text-sm font-medium inline-block">
            Upload PDF Resume
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left: Setup Form */}
          <form onSubmit={handleStart} className="lg:col-span-7 card-editorial p-6 space-y-4">
            {focusTopic && (
              <div className="bg-softsage border border-mutedlime rounded p-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-deepolive">
                  <Target className="h-4 w-4 shrink-0" />
                  <span>
                    <strong>Focused Drill:</strong> {focusTopic} ({targetQuestions ?? 3} targeted questions)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFocusTopic('');
                    setTargetQuestions(undefined);
                  }}
                  className="text-slate hover:text-charcoal underline shrink-0"
                >
                  Clear drill
                </button>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium mb-1">Resume</label>
              <select
                value={resumeId}
                onChange={(e) => setResumeId(Number(e.target.value))}
                className="w-full rounded border border-lightgrey px-3 py-2 text-sm bg-white"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.file_name} (v{r.version})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Target Job Role</label>
              <input
                type="text"
                required
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                className="w-full rounded border border-lightgrey px-3 py-2 text-sm"
                placeholder="e.g., Backend Developer, ML Engineer"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {['Backend Developer', 'Frontend Developer', 'Full Stack Developer', 'ML Engineer', 'Data Analyst'].map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setJobRole(preset)}
                      className="text-[11px] px-2 py-0.5 rounded border border-lightgrey bg-warmwhite text-slate hover:text-charcoal"
                    >
                      {preset}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium mb-1">Interview Type</label>
                <select
                  value={interviewType}
                  onChange={(e) => setInterviewType(e.target.value)}
                  className="w-full rounded border border-lightgrey px-3 py-2 text-sm bg-white"
                >
                  <option value="Technical">Technical</option>
                  <option value="Project-based">Project-based</option>
                  <option value="Behavioral">Behavioral</option>
                  <option value="HR">HR</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded border border-lightgrey px-3 py-2 text-sm bg-white"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Duration</label>
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full rounded border border-lightgrey px-3 py-2 text-sm bg-white"
                >
                  <option value={12}>12 mins (~3 Qs)</option>
                  <option value={20}>20 mins (~5 Qs)</option>
                  <option value={30}>30 mins (~8 Qs)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Job Description <span className="text-slate font-normal">(recommended — aligns skills &amp; questions)</span>
              </label>
              <textarea
                rows={4}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                className="w-full rounded border border-lightgrey px-3 py-2 text-sm"
                placeholder="Paste the job description here. IntervAI automatically extracts required skills, compares them against your resume, and tailors questions to this JD..."
              />
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="flex items-center gap-2 text-xs text-charcoal cursor-pointer">
                <input
                  type="checkbox"
                  checked={timedMode}
                  onChange={(e) => setTimedMode(e.target.checked)}
                  className="rounded border-lightgrey"
                />
                <Clock className="h-3.5 w-3.5 text-deepolive" />
                <span>Enable countdown timer</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-charcoal cursor-pointer">
                <input
                  type="checkbox"
                  checked={voiceMode}
                  onChange={(e) => setVoiceMode(e.target.checked)}
                  className="rounded border-lightgrey"
                />
                <Mic className="h-3.5 w-3.5 text-deepolive" />
                <span>Enable Voice Mode (TTS &amp; STT)</span>
              </label>
            </div>

            {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded">{error}</p>}

            <div className="pt-1">
              <button type="submit" disabled={loading} className="w-full sm:w-auto btn-primary px-6 py-2.5 text-sm font-medium inline-flex items-center justify-center gap-2">
                <Play className="h-4 w-4" />
                <span>{loading ? 'Preparing first question...' : 'Start Mock Interview'}</span>
              </button>
            </div>
          </form>

          {/* Right: Live Auto-Updating Fit & What-If Panel */}
          <aside className="lg:col-span-5 card-editorial p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-lightgrey pb-3">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-deepolive" />
                <h2 className="font-heading text-base font-semibold">Live JD Skill Fit</h2>
              </div>
              {analyzing ? (
                <span className="text-xs text-slate">Updating...</span>
              ) : fitAnalysis ? (
                <span className="bg-softsage text-deepolive text-xs font-semibold px-2.5 py-1 rounded">
                  {fitAnalysis.match_percentage}% match
                </span>
              ) : null}
            </div>

            {!fitAnalysis ? (
              <p className="text-xs text-slate">Calculating resume-to-role skill alignment...</p>
            ) : (
              <>
                <div className="space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-charcoal mb-1.5">Matched Skills ({fitAnalysis.matched_skills.length})</p>
                    <div className="flex flex-wrap gap-1.5">
                      {fitAnalysis.matched_skills.length > 0 ? (
                        fitAnalysis.matched_skills.map((s) => (
                          <span key={s} className="bg-softsage text-deepolive px-2 py-0.5 rounded">
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate">None matched directly yet</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="font-semibold text-charcoal mb-1.5">Gaps / Topics to Probe ({fitAnalysis.missing_skills.length})</p>
                    <div className="flex flex-wrap gap-1.5">
                      {fitAnalysis.missing_skills.length > 0 ? (
                        fitAnalysis.missing_skills.map((s) => (
                          <span key={s} className="bg-warmwhite border border-lightgrey text-slate px-2 py-0.5 rounded">
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-deepolive">All detected skills covered</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* What-If Simulator */}
                <div className="pt-3 border-t border-lightgrey space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-deepolive">
                    <FlaskConical className="h-3.5 w-3.5" />
                    <span>What-If Readiness Simulator</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={whatIfInput}
                      onChange={(e) => setWhatIfInput(e.target.value)}
                      placeholder="e.g. docker, redis"
                      className="flex-1 rounded border border-lightgrey px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSimulateWhatIf}
                      disabled={simulating || !whatIfInput.trim()}
                      className="btn-secondary px-3 py-1.5 text-xs font-medium"
                    >
                      {simulating ? '...' : 'Simulate'}
                    </button>
                  </div>
                  {simResult && (
                    <div className="bg-softsage/40 border border-mutedlime/60 rounded p-2.5 text-xs flex items-center justify-between">
                      <span>
                        Fit shifts: <strong>{simResult.score_before}%</strong> →{' '}
                        <strong className="text-deepolive">{simResult.score_after}%</strong>
                      </span>
                      <span className="font-semibold text-deepolive">
                        {simResult.delta >= 0 ? `+${simResult.delta}%` : `${simResult.delta}%`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-lightgrey space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-charcoal">
                    <Sparkles className="h-3.5 w-3.5 text-deepolive" />
                    <span>AI Interviewer Focus</span>
                  </div>
                  {fitAnalysis.recommended_focus.map((item, idx) => (
                    <p key={idx} className="text-xs text-slate flex items-start gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-deepolive shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </p>
                  ))}
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

export default function InterviewSetupPage() {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-sm text-slate">Loading setup...</p>}>
        <InterviewSetupContent />
      </Suspense>
    </AppShell>
  );
}
