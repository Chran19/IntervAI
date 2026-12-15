'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Columns2,
  FileText,
  Flag,
  LogOut,
  Mic,
  MicOff,
  Radio,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useVoiceInterview } from '@/components/interview/useVoiceInterview';
import { AppShell } from '@/components/layout/AppShell';
import { interviewApi } from '@/services/api';
import type { InterviewQuestion, InterviewSession } from '@/types';

function parseUtcMs(iso: string): number {
  const hasTz = /[Zz]$|[+-]\d{2}:\d{2}$/.test(iso);
  return new Date(hasTz ? iso : `${iso}Z`).getTime();
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function InterviewRoomPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const sessionId = Number(params.id);
  const timedEnabled = searchParams.get('timed') !== '0';

  const [session, setSession] = useState<InterviewSession | null>(null);
  const [turns, setTurns] = useState<Array<{ question: InterviewQuestion; answer: { answer_text: string } | null }>>([]);
  const [currentQuestion, setCurrentQuestion] = useState<InterviewQuestion | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [codeText, setCodeText] = useState('');
  const [answerMode, setAnswerMode] = useState<'prose' | 'code' | 'split'>('prose');
  const [codeLang, setCodeLang] = useState('python');
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [readyToFinish, setReadyToFinish] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [timerDismissed, setTimerDismissed] = useState(false);
  const [autoRead, setAutoRead] = useState(searchParams.get('voice') === '1');
  const [handsFree, setHandsFree] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [submitStage, setSubmitStage] = useState('');
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState('');
  const lastSpokenQuestionIdRef = useRef<number | null>(null);

  const appendTranscript = useCallback((chunk: string) => {
    setAnswerText((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
  }, []);

  const voice = useVoiceInterview({
    onTranscriptAppend: appendTranscript,
    onError: setError,
  });

  async function loadSession() {
    const data = await interviewApi.getSession(sessionId);
    setSession(data.session);
    setTurns(data.turns);
    setCurrentQuestion(data.current_question);
    if (!data.current_question && data.session.status === 'in_progress') {
      setReadyToFinish(true);
    }
    if (data.session.status === 'completed') {
      router.replace(`/reports/${sessionId}`);
    }
  }

  useEffect(() => {
    if (!Number.isFinite(sessionId)) return;
    loadSession().catch((err) => setError(err instanceof Error ? err.message : 'Unable to load interview'));
  }, [sessionId]);

  // Restore / auto-save answer & code drafts per (sessionId, questionId)
  useEffect(() => {
    if (!currentQuestion || typeof window === 'undefined') return;
    const key = `intervai_draft_${sessionId}_${currentQuestion.id}`;
    const codeKey = `intervai_draft_code_${sessionId}_${currentQuestion.id}`;
    const saved = localStorage.getItem(key);
    const savedCode = localStorage.getItem(codeKey);
    if (saved) setAnswerText(saved);
    if (savedCode) setCodeText(savedCode);
  }, [sessionId, currentQuestion?.id]);

  useEffect(() => {
    if (!currentQuestion || typeof window === 'undefined') return;
    const key = `intervai_draft_${sessionId}_${currentQuestion.id}`;
    if (answerText) {
      localStorage.setItem(key, answerText);
    } else {
      localStorage.removeItem(key);
    }
  }, [sessionId, currentQuestion?.id, answerText]);

  useEffect(() => {
    if (!currentQuestion || typeof window === 'undefined') return;
    const codeKey = `intervai_draft_code_${sessionId}_${currentQuestion.id}`;
    if (codeText) {
      localStorage.setItem(codeKey, codeText);
    } else {
      localStorage.removeItem(codeKey);
    }
  }, [sessionId, currentQuestion?.id, codeText]);

  useEffect(() => {
    if (!timedEnabled || !session?.started_at || !session?.duration_minutes) return;
    const endMs = parseUtcMs(session.started_at) + session.duration_minutes * 60 * 1000;

    const updateTick = () => {
      const left = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      setRemainingSeconds(left);
    };

    updateTick();
    const timerId = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(timerId);
  }, [timedEnabled, session?.started_at, session?.duration_minutes]);

  useEffect(() => {
    if (!autoRead || !currentQuestion || !voice.ttsSupported) return;
    if (lastSpokenQuestionIdRef.current === currentQuestion.id) return;
    lastSpokenQuestionIdRef.current = currentQuestion.id;
    voice.speak(currentQuestion.question_text, speechRate, () => {
      if (handsFree) {
        voice.startListening();
      }
    });
  }, [autoRead, currentQuestion, handsFree, speechRate, voice]);

  const handleReplayQuestion = useCallback(() => {
    if (!currentQuestion || !voice.ttsSupported) return;
    voice.speak(currentQuestion.question_text, speechRate, () => {
      if (handsFree) {
        voice.startListening();
      }
    });
  }, [currentQuestion, handsFree, speechRate, voice]);

  // Keyboard shortcut Alt+R to replay active question aloud
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleReplayQuestion();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReplayQuestion]);

  async function handleBookmark(questionId: number) {
    try {
      const updated = await interviewApi.bookmarkQuestion(sessionId, questionId);
      setTurns((prev) =>
        prev.map((t) => (t.question.id === questionId ? { ...t, question: updated } : t)),
      );
      if (currentQuestion?.id === questionId) {
        setCurrentQuestion(updated);
      }
    } catch {
      // ignore transient bookmark errors
    }
  }

  async function handleSubmitAnswer(e: FormEvent) {
    e.preventDefault();
    const proseTrimmed = answerText.trim();
    const codeTrimmed = codeText.trim();
    if (!currentQuestion) return;
    if (answerMode === 'split' ? !proseTrimmed && !codeTrimmed : !proseTrimmed) return;
    if (voice.isListening) voice.stopListening();
    voice.stopSpeaking();
    setError('');
    setSubmitStage('Grading response against RAG rubric...');

    let formattedPayload = proseTrimmed;
    if (answerMode === 'code') {
      formattedPayload = `\`\`\`${codeLang}\n${proseTrimmed}\n\`\`\``;
    } else if (answerMode === 'split') {
      const parts: string[] = [];
      if (proseTrimmed) parts.push(proseTrimmed);
      if (codeTrimmed) parts.push(`\`\`\`${codeLang}\n${codeTrimmed}\n\`\`\``);
      formattedPayload = parts.join('\n\n');
    }

    const stageTimer = window.setTimeout(() => {
      setSubmitStage('Preparing adaptive next question...');
    }, 1500);

    try {
      const res = await interviewApi.submitAnswer(sessionId, currentQuestion.id, formattedPayload);
      if (typeof window !== 'undefined') {
        localStorage.removeItem(`intervai_draft_${sessionId}_${currentQuestion.id}`);
        localStorage.removeItem(`intervai_draft_code_${sessionId}_${currentQuestion.id}`);
      }
      setAnswerText('');
      setCodeText('');
      setReadyToFinish(res.ready_to_finish);
      await loadSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit answer');
    } finally {
      window.clearTimeout(stageTimer);
      setSubmitStage('');
    }
  }

  async function handleFinish() {
    if (voice.isListening) voice.stopListening();
    voice.stopSpeaking();
    setFinishing(true);
    setError('');
    try {
      await interviewApi.finish(sessionId);
      router.push(`/reports/${sessionId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to finalize report');
      setFinishing(false);
    }
  }

  async function handleAbandon() {
    if (voice.isListening) voice.stopListening();
    voice.stopSpeaking();
    await interviewApi.abandon(sessionId);
    router.push('/dashboard');
  }

  const completedTurns = turns.filter((t) => t.answer !== null);
  const submitting = Boolean(submitStage);
  const voicePhaseLabel = voice.isTranscribing
    ? 'Transcribing audio via Whisper...'
    : voice.isSpeaking
      ? handsFree
        ? 'Speaking question -> Listening next'
        : 'Speaking question aloud...'
      : voice.isListening
        ? 'Listening to your answer...'
        : handsFree
          ? 'Hands-free active (Speak after prompt)'
          : null;

  return (
    <AppShell>
      <div className={`${answerMode === 'split' ? 'max-w-5xl' : 'max-w-3xl'} space-y-5 transition-all`}>
        {session && (
          <header className="card-editorial p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">
                {session.interview_type} · {session.difficulty}
              </p>
              <h1 className="font-heading text-xl font-semibold">{session.job_role}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {timedEnabled && !timerDismissed && remainingSeconds !== null && (
                <span
                  className={`px-2.5 py-1 rounded font-medium inline-flex items-center gap-1 border tabular-nums ${
                    remainingSeconds < 120
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-warmwhite text-charcoal border-lightgrey'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>{remainingSeconds === 0 ? 'Time up' : formatTimer(remainingSeconds)}</span>
                </span>
              )}
              <span className="bg-softsage text-deepolive px-2.5 py-1 rounded font-medium">
                Question {Math.min(session.current_question_number, session.target_questions)} of {session.target_questions}
              </span>
              {completedTurns.length > 0 && (
                <button
                  type="button"
                  onClick={handleFinish}
                  disabled={finishing}
                  className="btn-secondary px-3 py-1.5 font-medium inline-flex items-center gap-1"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>{finishing ? 'Generating...' : 'Finish Early'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleAbandon}
                className="text-slate hover:text-charcoal px-2 py-1 inline-flex items-center gap-1"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Exit</span>
              </button>
            </div>
          </header>
        )}

        {/* Non-blocking Timer Expiry Banner */}
        {timedEnabled && !timerDismissed && remainingSeconds === 0 && !readyToFinish && (
          <div className="card-editorial p-4 bg-amber-50 border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-amber-900 font-medium">
              Your target interview duration has elapsed. You can wrap up now or continue untimed.
            </span>
            <div className="flex gap-2">
              {completedTurns.length > 0 && (
                <button
                  type="button"
                  onClick={handleFinish}
                  disabled={finishing}
                  className="btn-primary px-3 py-1.5 text-xs font-medium"
                >
                  {finishing ? 'Grading...' : 'Finish & Grade Now'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setTimerDismissed(true)}
                className="btn-secondary px-3 py-1.5 text-xs font-medium"
              >
                Continue Untimed
              </button>
            </div>
          </div>
        )}

        {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded">{error}</p>}

        {/* Active Question First (Distraction-Free Focus) */}
        {readyToFinish ? (
          <section className="card-editorial p-6 space-y-4">
            <h2 className="font-heading text-lg font-semibold">Interview Questions Complete</h2>
            <p className="text-sm text-slate">
              All responses have been recorded and evaluated. Generate your full performance report and coaching roadmap.
            </p>
            <button type="button" onClick={handleFinish} disabled={finishing} className="btn-primary px-5 py-2 text-sm font-medium">
              {finishing ? 'Synthesizing Final Report...' : 'Generate Performance Report'}
            </button>
          </section>
        ) : currentQuestion ? (
          <section className="card-editorial p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate">
              <span>
                Question {currentQuestion.sequence_number} · {currentQuestion.category}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {currentQuestion.is_followup && (
                  <span className="bg-softsage text-deepolive px-2 py-0.5 rounded">Follow-up</span>
                )}
                {voice.ttsSupported && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        voice.isSpeaking
                          ? voice.stopSpeaking()
                          : handleReplayQuestion()
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                        voice.isSpeaking
                          ? 'bg-softsage text-deepolive border-mutedlime'
                          : 'border-lightgrey text-slate hover:text-charcoal'
                      }`}
                    >
                      {voice.isSpeaking ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                      <span>{voice.isSpeaking ? 'Stop Audio' : 'Read Aloud'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReplayQuestion}
                      title="Replay active question aloud (Alt+R)"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-lightgrey text-slate hover:text-charcoal"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Replay (Alt+R)</span>
                    </button>
                    <label className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
                      <input type="checkbox" checked={autoRead} onChange={(e) => setAutoRead(e.target.checked)} />
                      <span>Auto-read</span>
                    </label>
                    <label className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
                      <input type="checkbox" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} />
                      <span>Auto-listen</span>
                    </label>
                    <select
                      value={speechRate}
                      onChange={(e) => setSpeechRate(Number(e.target.value))}
                      className="rounded border border-lightgrey bg-white px-1.5 py-0.5 text-[11px]"
                      aria-label="Speech speed"
                    >
                      <option value={0.9}>0.9x</option>
                      <option value={1}>1.0x</option>
                      <option value={1.15}>1.15x</option>
                    </select>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handleBookmark(currentQuestion.id)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                    currentQuestion.is_bookmarked
                      ? 'bg-softsage text-deepolive border-mutedlime'
                      : 'border-lightgrey text-slate hover:text-charcoal'
                  }`}
                >
                  <Bookmark className={`h-3 w-3 ${currentQuestion.is_bookmarked ? 'fill-current' : ''}`} />
                  <span>{currentQuestion.is_bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
                </button>
              </div>
            </div>

            <h2 className="font-heading text-lg font-medium leading-relaxed">{currentQuestion.question_text}</h2>

            <form onSubmit={handleSubmitAnswer} className="space-y-3">
              {/* Answer Mode + Voice STT Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-warmwhite border border-lightgrey rounded px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => (voice.isListening ? voice.stopListening() : voice.startListening())}
                    disabled={voice.isTranscribing || submitting}
                    className={`px-3 py-1 rounded font-medium inline-flex items-center gap-1.5 transition-colors ${
                      voice.isListening
                        ? 'bg-red-700 text-white'
                        : 'bg-white border border-lightgrey text-charcoal hover:bg-softsage'
                    }`}
                  >
                    {voice.isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-deepolive" />}
                    <span>
                      {voice.isTranscribing
                        ? 'Transcribing...'
                        : voice.isListening
                          ? voice.sttEngine === 'whisper'
                            ? 'Stop & Transcribe'
                            : 'Stop Listening'
                          : 'Speak Answer'}
                    </span>
                  </button>

                  {voice.isListening && (
                    <div className="w-16 h-2 rounded bg-lightgrey overflow-hidden" title="Microphone input level">
                      <div
                        className="h-full bg-deepolive transition-all duration-75"
                        style={{ width: `${Math.max(8, voice.audioLevel)}%` }}
                      />
                    </div>
                  )}

                  {voice.speechSupported && voice.recorderSupported && (
                    <select
                      value={voice.sttEngine}
                      onChange={(e) => voice.setSttEngine(e.target.value as 'browser' | 'whisper')}
                      disabled={voice.isListening || voice.isTranscribing}
                      className="rounded border border-lightgrey bg-white px-2 py-1 text-[11px] text-slate"
                    >
                      <option value="browser">Live Browser STT</option>
                      <option value="whisper">Groq Whisper STT</option>
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAnswerMode('prose')}
                    className={`px-2 py-1 rounded text-[11px] inline-flex items-center gap-1 border ${
                      answerMode === 'prose'
                        ? 'bg-softsage text-deepolive border-mutedlime'
                        : 'bg-white text-slate border-lightgrey'
                    }`}
                  >
                    <FileText className="h-3 w-3" /> Prose
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnswerMode('code')}
                    className={`px-2 py-1 rounded text-[11px] inline-flex items-center gap-1 border ${
                      answerMode === 'code'
                        ? 'bg-softsage text-deepolive border-mutedlime'
                        : 'bg-white text-slate border-lightgrey'
                    }`}
                  >
                    <Code2 className="h-3 w-3" /> Code
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnswerMode('split')}
                    className={`px-2 py-1 rounded text-[11px] inline-flex items-center gap-1 border ${
                      answerMode === 'split'
                        ? 'bg-softsage text-deepolive border-mutedlime'
                        : 'bg-white text-slate border-lightgrey'
                    }`}
                  >
                    <Columns2 className="h-3 w-3" /> Prose + Code
                  </button>
                  {(answerMode === 'code' || answerMode === 'split') && (
                    <select
                      value={codeLang}
                      onChange={(e) => setCodeLang(e.target.value)}
                      className="rounded border border-lightgrey bg-white px-1.5 py-1 text-[11px]"
                    >
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="javascript">JavaScript</option>
                      <option value="typescript">TypeScript</option>
                      <option value="sql">SQL</option>
                      <option value="cpp">C++</option>
                    </select>
                  )}
                </div>
              </div>

              {voicePhaseLabel && (
                <div className="flex items-center gap-2 text-xs bg-softsage/60 border border-mutedlime/70 text-deepolive px-3 py-1.5 rounded">
                  <Radio className={`h-3.5 w-3.5 shrink-0 ${voice.isListening || voice.isSpeaking ? 'animate-pulse' : ''}`} />
                  <span className="font-medium">{voicePhaseLabel}</span>
                </div>
              )}

              {voice.isListening && voice.interimText && (
                <p className="text-xs text-slate italic px-1">Hearing: &quot;{voice.interimText}&quot;</p>
              )}

              {answerMode === 'split' ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate">
                      Explanation &amp; Complexity (voice appends here)
                    </label>
                    <textarea
                      rows={9}
                      value={answerText}
                      onChange={(e) => setAnswerText(e.target.value)}
                      placeholder="Explain your approach, edge cases, and Big-O time/space complexity..."
                      className="w-full rounded border border-lightgrey px-3 py-2.5 text-sm focus:outline-none focus:border-deepolive"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate">
                      Solution Code ({codeLang})
                    </label>
                    <textarea
                      rows={9}
                      value={codeText}
                      onChange={(e) => setCodeText(e.target.value)}
                      placeholder={`Write your ${codeLang} implementation here...`}
                      className="w-full rounded border border-lightgrey px-3 py-2.5 font-mono text-xs bg-warmwhite/60 focus:outline-none focus:border-deepolive"
                    />
                  </div>
                </div>
              ) : (
                <textarea
                  rows={answerMode === 'code' ? 9 : 6}
                  required
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder={
                    answerMode === 'code'
                      ? `Write your ${codeLang} solution and explain time/space complexity...`
                      : 'Write or speak your response clearly as you would explain it in an interview (draft auto-saved)...'
                  }
                  className={`w-full rounded border border-lightgrey px-3 py-2.5 text-sm focus:outline-none focus:border-deepolive ${
                    answerMode === 'code' ? 'font-mono text-xs bg-warmwhite/60' : ''
                  }`}
                />
              )}

              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate">
                  {submitStage ? submitStage : answerText || codeText ? 'Draft auto-saved locally' : ''}
                </span>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    voice.isTranscribing ||
                    (answerMode === 'split' ? !answerText.trim() && !codeText.trim() : !answerText.trim())
                  }
                  className="btn-primary px-5 py-2 text-sm font-medium inline-flex items-center gap-2"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{submitting ? 'Processing...' : 'Submit Answer'}</span>
                </button>
              </div>
            </form>
          </section>
        ) : (
          <p className="text-sm text-slate">Loading interview room...</p>
        )}

        {/* Collapsible Transcript Drawer */}
        {completedTurns.length > 0 && (
          <section className="card-editorial overflow-hidden">
            <button
              type="button"
              onClick={() => setTranscriptOpen((v) => !v)}
              className="w-full px-5 py-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate hover:text-charcoal bg-warmwhite/60"
            >
              <span>Previous Questions Transcript ({completedTurns.length})</span>
              {transcriptOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {transcriptOpen && (
              <div className="p-4 space-y-3 border-t border-lightgrey">
                {completedTurns.map((t) => (
                  <div key={t.question.id} className="border border-lightgrey rounded p-3.5 space-y-1.5 bg-white">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-deepolive">
                        Q{t.question.sequence_number} {t.question.is_followup ? '(Follow-up)' : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleBookmark(t.question.id)}
                        className={`p-1 rounded ${t.question.is_bookmarked ? 'text-deepolive' : 'text-slate hover:text-charcoal'}`}
                        title="Bookmark question"
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${t.question.is_bookmarked ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <p className="text-sm font-medium text-charcoal">{t.question.question_text}</p>
                    <p className="text-xs text-slate border-l-2 border-mutedlime pl-3 whitespace-pre-wrap">{t.answer?.answer_text}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
