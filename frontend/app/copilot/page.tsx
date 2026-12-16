'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  Bot,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  FileText,
  Mic,
  MicOff,
  Printer,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useVoiceInterview } from '@/components/interview/useVoiceInterview';
import { AppShell } from '@/components/layout/AppShell';
import { copilotApi, interviewApi, resumeApi } from '@/services/api';
import type {
  CopilotActionCard,
  CopilotCommandResponse,
  PrepBrief,
  ResumeSummary,
} from '@/types';

interface CopilotThreadMessage {
  id: string;
  speaker: 'user' | 'assistant';
  message: string;
  cards?: CopilotActionCard[];
  ragSources?: string[];
  briefsCreated?: PrepBrief[];
}

const PROMPT_PRESETS = [
  {
    label: 'Night-Before Prep Pack',
    prompt:
      'Tomorrow is my Backend Developer interview using my latest resume. Review my past interviews and build a prep brief.',
  },
  {
    label: '3-Hour Crash Plan',
    prompt:
      'I have 3 hours tonight before my Backend technical interview. Build an hour-by-hour prerequisite study plan.',
  },
  {
    label: 'Diagnose My History',
    prompt:
      'Analyze all my past completed interviews and tell me which rubric dimensions and concepts I keep missing.',
  },
  {
    label: 'Bookmark + 3-Q Drill',
    prompt:
      'Bookmark every past question where I scored 3 or below and start a 3-question focused drill on my weakest concept.',
  },
];

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-semibold text-charcoal">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

function FormattedCopilotReply({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let bulletItems: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bulletItems.length === 0) return;
    blocks.push(
      <ul key={keyPrefix} className="list-disc pl-5 space-y-1 text-xs sm:text-[13px] text-charcoal leading-relaxed">
        {bulletItems.map((item, idx) => (
          <li key={idx}>{renderInlineBold(item)}</li>
        ))}
      </ul>,
    );
    bulletItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushBullets(`b-${idx}`);
      return;
    }
    if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
      flushBullets(`h-${idx}`);
      const headingText = line.replace(/^#{1,3}\s+/, '');
      blocks.push(
        <h3
          key={`hd-${idx}`}
          className="font-heading text-xs sm:text-sm font-semibold text-deepolive pt-2 first:pt-0 border-b border-lightgrey/60 pb-0.5"
        >
          {headingText}
        </h3>,
      );
      return;
    }
    const bulletMatch = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (bulletMatch) {
      bulletItems.push(bulletMatch[1]);
      return;
    }
    flushBullets(`p-${idx}`);
    blocks.push(
      <p key={`pr-${idx}`} className="text-xs sm:text-[13px] text-charcoal leading-relaxed">
        {renderInlineBold(line)}
      </p>,
    );
  });

  flushBullets('end');

  return <div className="space-y-1.5">{blocks}</div>;
}

function CopilotContent() {
  const searchParams = useSearchParams();
  const autoRanRef = useRef(false);
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string>('auto');
  const [jobDescription, setJobDescription] = useState('');
  const [jdOpen, setJdOpen] = useState(false);

  const [command, setCommand] = useState('');
  const [messages, setMessages] = useState<CopilotThreadMessage[]>([]);
  const [briefs, setBriefs] = useState<PrepBrief[]>([]);
  const [activeBrief, setActiveBrief] = useState<PrepBrief | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [completedCount, setCompletedCount] = useState(0);
  const [running, setRunning] = useState(false);
  const [statusStage, setStatusStage] = useState('');
  const [error, setError] = useState('');

  const appendVoiceCommand = useCallback((chunk: string) => {
    setCommand((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
  }, []);

  const voice = useVoiceInterview({
    onTranscriptAppend: appendVoiceCommand,
    onError: setError,
  });

  useEffect(() => {
    const paramBriefId = Number(searchParams.get('briefId'));
    const paramQuery = searchParams.get('q');

    Promise.all([resumeApi.list(), copilotApi.briefs(), interviewApi.history()])
      .then(([rList, bList, hList]) => {
        setResumes(rList);
        setBriefs(bList);
        if (Number.isFinite(paramBriefId) && paramBriefId > 0) {
          const found = bList.find((b) => b.id === paramBriefId);
          if (found) setActiveBrief(found);
          else if (bList[0]) setActiveBrief(bList[0]);
        } else if (bList[0]) {
          setActiveBrief(bList[0]);
        }
        setCompletedCount(hList.filter((h) => h.status === 'completed').length);
        if (paramQuery && paramQuery.trim() && !autoRanRef.current) {
          autoRanRef.current = true;
          void submitInstruction(paramQuery.trim());
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load Copilot context'));
  }, [searchParams]);

  async function submitInstruction(textToRun: string) {
    const trimmed = textToRun.trim();
    if (!trimmed || running) return;
    if (voice.isListening) voice.stopListening();
    voice.stopSpeaking();

    setError('');
    setRunning(true);
    setStatusStage('Planning backend tool calls...');

    const userMsg: CopilotThreadMessage = {
      id: `u-${Date.now()}`,
      speaker: 'user',
      message: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setCommand('');

    const t1 = window.setTimeout(() => setStatusStage('Executing actions across Resumes, History & FAISS...'), 1400);

    try {
      const res: CopilotCommandResponse = await copilotApi.command({
        command: trimmed,
        resume_id: selectedResumeId === 'auto' ? undefined : Number(selectedResumeId),
        job_description: jobDescription.trim() || undefined,
        history: nextHistory.slice(-8).map((m) => ({ speaker: m.speaker, message: m.message })),
      });

      const assistantMsg: CopilotThreadMessage = {
        id: `a-${Date.now()}`,
        speaker: 'assistant',
        message: res.reply,
        cards: res.action_cards,
        ragSources: res.rag_sources,
        briefsCreated: res.briefs_created,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (res.briefs_created.length > 0) {
        setBriefs((prev) => {
          const existingIds = new Set(res.briefs_created.map((b) => b.id));
          return [...res.briefs_created, ...prev.filter((b) => !existingIds.has(b.id))];
        });
        setActiveBrief(res.briefs_created[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Copilot request failed');
    } finally {
      window.clearTimeout(t1);
      setRunning(false);
      setStatusStage('');
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitInstruction(command);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitInstruction(command);
    }
  }

  function handleDownloadBrief(brief: PrepBrief) {
    const blob = new Blob([brief.content_markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `intervai-${brief.brief_type}-${brief.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteBrief(id: number) {
    try {
      await copilotApi.deleteBrief(id);
      setBriefs((prev) => {
        const next = prev.filter((b) => b.id !== id);
        if (activeBrief?.id === id) {
          setActiveBrief(next[0] ?? null);
        }
        return next;
      });
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete brief');
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
          <div>
            <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Agent 4 · Workspace Concierge</p>
            <h1 className="font-heading text-2xl font-semibold flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-deepolive" />
              <span>IntervAI Action Copilot</span>
            </h1>
            <p className="text-sm text-slate mt-1">
              Tell the agent what you need by voice or text — it resolves your saved resumes, analyzes past reports, cites FAISS rubrics, builds prep notes, and launches drills.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="bg-white border border-lightgrey px-3 py-1.5 rounded text-charcoal">
              Resumes: <strong>{resumes.length}</strong>
            </span>
            <span className="bg-white border border-lightgrey px-3 py-1.5 rounded text-charcoal">
              Completed: <strong>{completedCount}</strong>
            </span>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                className="btn-secondary px-3 py-1.5"
              >
                Clear Thread
              </button>
            )}
          </div>
        </header>

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded print:hidden">
            {error}
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left: Voice + Text Action Command Workspace */}
          <section className="lg:col-span-7 card-editorial p-5 sm:p-6 space-y-4 print:hidden">
            {/* Resume Pin + Optional JD Drawer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-lightgrey pb-3 text-xs">
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-deepolive shrink-0" />
                <span className="text-slate">Resume:</span>
                <select
                  value={selectedResumeId}
                  onChange={(e) => setSelectedResumeId(e.target.value)}
                  className="rounded border border-lightgrey bg-white px-2.5 py-1 text-xs text-charcoal focus:outline-none focus:border-deepolive"
                >
                  <option value="auto">
                    Auto-resolve from prompt {resumes[0] ? `(latest: v${resumes[0].version})` : ''}
                  </option>
                  {resumes.map((r) => (
                    <option key={r.id} value={String(r.id)}>
                      {r.file_name} (v{r.version})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setJdOpen((v) => !v)}
                className="text-deepolive font-medium inline-flex items-center gap-1 hover:underline"
              >
                <span>{jdOpen ? 'Hide Target JD' : 'Attach Target JD'}</span>
                {jdOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>

            {jdOpen && (
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate">
                  Optional Job Description Context (used in Prep Packs &amp; JD Fit checks)
                </label>
                <textarea
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste target job description here..."
                  className="w-full rounded border border-lightgrey bg-warmwhite px-3 py-2 text-xs focus:outline-none focus:border-deepolive"
                />
              </div>
            )}

            {/* Quick Prompt Presets */}
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-slate font-semibold">Quick Actions</p>
              <div className="flex flex-wrap gap-1.5">
                {PROMPT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={running}
                    onClick={() => void submitInstruction(preset.prompt)}
                    className="text-[11px] px-2.5 py-1 rounded border border-lightgrey bg-warmwhite hover:bg-softsage hover:border-mutedlime text-charcoal transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation & Tool Execution Stream */}
            <div className="space-y-3 min-h-[260px] max-h-[440px] overflow-y-auto pr-1 border-t border-lightgrey pt-4">
              {messages.length === 0 ? (
                <div className="h-56 flex flex-col items-center justify-center text-center px-6 space-y-2 text-xs text-slate">
                  <Bot className="h-7 w-7 text-deepolive" />
                  <p className="text-sm font-medium text-charcoal">Ask me to prepare you for an upcoming interview</p>
                  <p className="max-w-md leading-relaxed">
                    Try saying or typing: &quot;Tomorrow is my Backend interview using my latest resume — review my past weak spots and build prep notes.&quot;
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg p-3.5 text-xs space-y-2.5 ${
                      m.speaker === 'user'
                        ? 'bg-softsage/65 border border-mutedlime/50 ml-8 text-charcoal'
                        : 'bg-warmwhite border border-lightgrey mr-4 text-charcoal'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-deepolive">
                        {m.speaker === 'user' ? 'You' : 'IntervAI Copilot'}
                      </span>
                      {m.speaker === 'assistant' && voice.ttsSupported && (
                        <button
                          type="button"
                          onClick={() =>
                            voice.isSpeaking ? voice.stopSpeaking() : voice.speak(m.message, 1.0)
                          }
                          className="text-[10px] text-slate hover:text-deepolive inline-flex items-center gap-1"
                        >
                          {voice.isSpeaking ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                          <span>{voice.isSpeaking ? 'Stop' : 'Speak'}</span>
                        </button>
                      )}
                    </div>

                    {m.speaker === 'assistant' ? (
                      <FormattedCopilotReply text={m.message} />
                    ) : (
                      <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">{m.message}</p>
                    )}

                    {/* Real Executed Tool Result Cards */}
                    {m.cards && m.cards.length > 0 && (
                      <div className="grid gap-2 pt-1">
                        {m.cards.map((card, cIdx) => {
                          const linkedBrief = m.briefsCreated?.find((b) => b.id === card.meta?.brief_id);
                          return (
                            <div
                              key={`${card.tool}-${cIdx}`}
                              className="bg-white border border-lightgrey rounded p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="text-[10px] uppercase tracking-wider text-deepolive font-semibold">
                                  {card.tool.replaceAll('_', ' ')}
                                </div>
                                <div className="font-semibold text-xs text-charcoal">{card.title}</div>
                                <p className="text-[11px] text-slate leading-snug">{card.detail}</p>
                              </div>
                              {linkedBrief ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveBrief(linkedBrief)}
                                  className="shrink-0 btn-secondary px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1"
                                >
                                  <span>View Notes</span>
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              ) : card.href ? (
                                <Link
                                  href={card.href}
                                  className="shrink-0 btn-primary px-3 py-1 text-[11px] font-medium inline-flex items-center gap-1"
                                >
                                  <span>{card.tool.includes('start') ? 'Enter Room' : 'Open'}</span>
                                  <ArrowRight className="h-3 w-3" />
                                </Link>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {m.ragSources && m.ragSources.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate pt-1">
                        <Database className="h-3 w-3 text-deepolive" />
                        <span>RAG Sources: {m.ragSources.join(', ')}</span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Voice + Text Input Bar */}
            <form onSubmit={handleFormSubmit} className="space-y-2.5 border-t border-lightgrey pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={running || voice.isTranscribing}
                    onClick={() => (voice.isListening ? voice.stopListening() : voice.startListening())}
                    className={`px-3 py-1 rounded font-medium inline-flex items-center gap-1.5 transition-colors ${
                      voice.isListening
                        ? 'bg-red-700 text-white'
                        : 'bg-warmwhite border border-lightgrey text-charcoal hover:bg-softsage'
                    }`}
                  >
                    {voice.isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-deepolive" />}
                    <span>
                      {voice.isTranscribing
                        ? 'Transcribing...'
                        : voice.isListening
                          ? 'Stop Mic'
                          : 'Speak Command'}
                    </span>
                  </button>

                  {voice.isListening && (
                    <div className="w-16 h-2 rounded bg-lightgrey overflow-hidden">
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
                      <option value="browser">Browser STT</option>
                      <option value="whisper">Groq Whisper</option>
                    </select>
                  )}
                </div>

                {statusStage && <span className="text-[11px] text-deepolive font-medium">{statusStage}</span>}
              </div>

              {voice.isListening && voice.interimText && (
                <p className="text-xs text-slate italic">Hearing: &quot;{voice.interimText}&quot;</p>
              )}

              <div className="flex gap-2 items-end">
                <textarea
                  rows={2}
                  value={command}
                  onChange={(e) => setCommand(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type or speak an instruction (Enter to run, Shift+Enter for newline)..."
                  className="flex-1 rounded border border-lightgrey px-3 py-2 text-sm focus:outline-none focus:border-deepolive"
                />
                <button
                  type="submit"
                  disabled={running || voice.isTranscribing || !command.trim()}
                  className="btn-primary px-4 py-2.5 text-sm font-medium inline-flex items-center gap-1.5 shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{running ? 'Running...' : 'Run'}</span>
                </button>
              </div>
            </form>
          </section>

          {/* Right: Saved Prep Briefs & Crash Plans Reader */}
          <aside className="lg:col-span-5 space-y-4">
            <div className="card-editorial p-5 space-y-3 print:hidden">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-sm font-semibold">Saved Prep Notes &amp; Plans ({briefs.length})</h2>
                <span className="text-[11px] text-slate">Persisted in SQLite</span>
              </div>

              {briefs.length === 0 ? (
                <p className="text-xs text-slate">
                  Ask the Copilot to generate a Night-Before Prep Pack or Crash Study Plan — saved notes appear here.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {briefs.map((b) => (
                    <div
                      key={b.id}
                      onClick={() => setActiveBrief(b)}
                      className={`p-2.5 rounded border cursor-pointer transition-colors flex items-start justify-between gap-2 text-xs ${
                        activeBrief?.id === b.id
                          ? 'bg-softsage/60 border-mutedlime'
                          : 'bg-warmwhite border-lightgrey hover:border-mutedlime'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-charcoal truncate">{b.title}</div>
                        <div className="text-[10px] text-slate">
                          {b.job_role} · {b.brief_type.replace('_', ' ')} · {new Date(b.created_at).toLocaleDateString()}
                        </div>
                      </div>
                      {confirmDeleteId === b.id ? (
                        <div className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleDeleteBrief(b.id)}
                            className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px]"
                          >
                            Del
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 rounded border border-lightgrey text-[10px]"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(b.id);
                          }}
                          className="text-slate hover:text-red-700 p-0.5 shrink-0"
                          title="Delete brief"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {activeBrief && (
              <article className="card-editorial p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-lightgrey pb-3">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-deepolive font-semibold">
                      {activeBrief.job_role} · {activeBrief.brief_type.replace('_', ' ')}
                    </span>
                    <h2 className="font-heading text-base font-semibold mt-0.5">{activeBrief.title}</h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5 print:hidden">
                    {voice.ttsSupported && activeBrief.summary && (
                      <button
                        type="button"
                        onClick={() =>
                          voice.isSpeaking ? voice.stopSpeaking() : voice.speak(activeBrief.summary, 1.0)
                        }
                        className="btn-secondary px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                      >
                        {voice.isSpeaking ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                        <span>{voice.isSpeaking ? 'Stop Audio' : 'Listen'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDownloadBrief(activeBrief)}
                      className="btn-secondary px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                    >
                      <Download className="h-3 w-3" />
                      <span>Export .md</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="btn-secondary px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                    >
                      <Printer className="h-3 w-3" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>

                {activeBrief.summary && (
                  <p className="text-xs text-charcoal bg-softsage/40 border border-mutedlime/50 rounded p-3 leading-relaxed">
                    {activeBrief.summary}
                  </p>
                )}

                {Array.isArray(activeBrief.brief_data?.strengths_to_pitch) && (
                  <div className="space-y-1.5 text-xs">
                    <h3 className="font-semibold text-deepolive">Strengths to Pitch</h3>
                    <ul className="list-disc pl-4 text-slate space-y-1">
                      {activeBrief.brief_data.strengths_to_pitch.map((s: string, i: number) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {Array.isArray(activeBrief.brief_data?.weak_areas_to_fix) && (
                  <div className="space-y-1.5 text-xs">
                    <h3 className="font-semibold text-charcoal">Weak Areas &amp; Gaps to Review</h3>
                    <ul className="list-disc pl-4 text-slate space-y-1">
                      {activeBrief.brief_data.weak_areas_to_fix.map((w: string, i: number) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {Array.isArray(activeBrief.brief_data?.likely_questions) && (
                  <div className="space-y-2 text-xs">
                    <h3 className="font-semibold text-charcoal">High-Probability Questions</h3>
                    {activeBrief.brief_data.likely_questions.map(
                      (q: { question: string; why_asked: string; key_points: string[] }, idx: number) => (
                        <div key={idx} className="bg-warmwhite border border-lightgrey rounded p-3 space-y-1">
                          <div className="font-medium text-charcoal">
                            {idx + 1}. {q.question}
                          </div>
                          <div className="text-[11px] text-deepolive">{q.why_asked}</div>
                          {q.key_points?.length > 0 && (
                            <ul className="list-disc pl-4 text-[11px] text-slate space-y-0.5">
                              {q.key_points.map((kp, kIdx) => (
                                <li key={kIdx}>{kp}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ),
                    )}
                  </div>
                )}

                {Array.isArray(activeBrief.brief_data?.schedule) && (
                  <div className="space-y-2 text-xs">
                    <h3 className="font-semibold text-charcoal">Time-Boxed Study Schedule</h3>
                    {activeBrief.brief_data.schedule.map(
                      (slot: { slot: string; topic: string; focus: string; action: string }, idx: number) => (
                        <div key={idx} className="bg-warmwhite border border-lightgrey rounded p-3 space-y-1">
                          <div className="font-semibold text-deepolive">
                            {slot.slot} — {slot.topic}
                          </div>
                          <div className="text-charcoal">{slot.focus}</div>
                          <div className="text-[11px] text-slate">{slot.action}</div>
                        </div>
                      ),
                    )}
                  </div>
                )}

                {Array.isArray(activeBrief.brief_data?.rag_sources) && activeBrief.brief_data.rag_sources.length > 0 && (
                  <div className="pt-2 border-t border-lightgrey flex items-center gap-1.5 text-[11px] text-slate">
                    <Database className="h-3 w-3 text-deepolive shrink-0" />
                    <span>Grounded with: {activeBrief.brief_data.rag_sources.join(', ')}</span>
                  </div>
                )}
              </article>
            )}
          </aside>
        </div>
      </div>
    </AppShell>
  );
}

export default function CopilotPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <p className="text-sm text-slate">Loading AI Copilot workspace...</p>
        </AppShell>
      }
    >
      <CopilotContent />
    </Suspense>
  );
}
