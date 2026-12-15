'use client';

import { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Database, Mic, Play, Sparkles, Target } from 'lucide-react';

type ScreenTab = 'interview' | 'rag' | 'report';

const DEMO_TURNS = [
  {
    qLabel: 'Q2 / 5 · Adaptive Technical',
    question:
      'In your FastAPI service, how would you prevent a Redis cache stampede during a hot-key expiration spike?',
    typed:
      'Use single-flight mutex locks per key with jittered TTLs, serving slightly stale data while one worker refreshes...',
    citation: 'Backend API & Redis Guide · 0.86 cosine',
  },
  {
    qLabel: 'Q3 / 5 · Follow-up Probe',
    question:
      'If that lock holder crashes mid-refresh, how does your design avoid blocking all concurrent readers?',
    typed:
      'Set an atomic SET NX PX lease timeout on the lock key so expired leases auto-release and fallback reads proceed...',
    citation: 'System Design Concepts · 0.81 cosine',
  },
];

const KEY_ROWS = [
  ['Esc', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Del'],
  ['Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Enter'],
  ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Space', 'Cmd'],
];

export function WorkstationShowcase() {
  const [screenTab, setScreenTab] = useState<ScreenTab>('interview');
  const [turnIndex, setTurnIndex] = useState(0);
  const [charCount, setCharCount] = useState(28);
  const [micActive, setMicActive] = useState(true);
  const [activeKey, setActiveKey] = useState<string>('Space');
  const [mouseClicked, setMouseClicked] = useState(false);

  const activeTurn = DEMO_TURNS[turnIndex];

  // Live typing & subtle mechanical keycap animation while on Interview screen
  useEffect(() => {
    if (screenTab !== 'interview') return;
    const keys = ['R', 'E', 'D', 'I', 'S', 'T', 'L', 'A', 'Space'];
    const id = window.setInterval(() => {
      setCharCount((prev) => {
        if (prev >= activeTurn.typed.length) {
          return 12;
        }
        return prev + 3;
      });
      setActiveKey(keys[Math.floor(Math.random() * keys.length)]);
    }, 180);
    return () => window.clearInterval(id);
  }, [screenTab, activeTurn.typed.length]);

  function triggerTab(tab: ScreenTab) {
    setScreenTab(tab);
    setMouseClicked(true);
    window.setTimeout(() => setMouseClicked(false), 260);
  }

  function handleKeyPress(label: string) {
    setActiveKey(label);
    if (label === 'Enter' || label === 'Space') {
      setTurnIndex((i) => (i + 1) % DEMO_TURNS.length);
      setCharCount(18);
    } else if (label === '1') {
      triggerTab('interview');
    } else if (label === '2') {
      triggerTab('rag');
    } else if (label === '3') {
      triggerTab('report');
    }
  }

  return (
    <div className="select-none w-full max-w-2xl mx-auto">
      {/* Studio Desk Surface Wrapper */}
      <div className="relative flex flex-col items-center">
        {/* Monitor Outer Frame */}
        <div className="w-full rounded-2xl bg-charcoal p-2.5 sm:p-3.5 shadow-xl border border-charcoal/90 relative">
          {/* Webcam Dot */}
          <div className="flex justify-center mb-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4a514c] ring-1 ring-[#616963]" />
          </div>

          {/* Monitor Screen */}
          <div className="rounded-lg bg-warmwhite border border-[#3a403c] overflow-hidden min-h-[300px] sm:min-h-[325px] flex flex-col justify-between">
            {/* Simulated App Top Chrome */}
            <div className="bg-white border-b border-lightgrey px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-deepolive" />
                <span className="text-[11px] font-semibold text-charcoal tracking-tight">
                  IntervAI Studio · Backend Engineer
                </span>
              </div>
              <div className="flex items-center gap-1 bg-warmwhite border border-lightgrey rounded p-0.5 text-[10px]">
                {(
                  [
                    { id: 'interview', label: '1. Live Room' },
                    { id: 'rag', label: '2. FAISS RAG' },
                    { id: 'report', label: '3. Report' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => triggerTab(t.id)}
                    className={`px-2 py-0.5 rounded transition-colors ${
                      screenTab === t.id
                        ? 'bg-softsage text-deepolive font-semibold'
                        : 'text-slate hover:text-charcoal'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Monitor Screen Body */}
            <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
              {screenTab === 'interview' && (
                <>
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-deepolive">
                        <Bot className="h-3.5 w-3.5" />
                        <span>{activeTurn.qLabel}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setTurnIndex((i) => (i + 1) % DEMO_TURNS.length);
                          setCharCount(12);
                        }}
                        className="text-[10px] px-2 py-0.5 rounded border border-lightgrey bg-white text-deepolive hover:bg-softsage inline-flex items-center gap-1"
                      >
                        <Play className="h-2.5 w-2.5" />
                        <span>Next Prompt</span>
                      </button>
                    </div>

                    <div className="bg-white border border-lightgrey rounded-md p-3 text-xs sm:text-sm font-medium text-charcoal leading-relaxed shadow-xs">
                      {activeTurn.question}
                    </div>

                    <div className="bg-white border border-mutedlime/80 rounded-md p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-slate">
                        <span>Candidate Draft (Auto-Saved)</span>
                        <span className="text-deepolive font-medium">Grounded: {activeTurn.citation}</span>
                      </div>
                      <p className="text-xs text-charcoal leading-relaxed min-h-[36px]">
                        {activeTurn.typed.slice(0, charCount)}
                        <span className="inline-block w-1.5 h-3.5 bg-deepolive align-middle ml-0.5 animate-cursor-blink" />
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setMicActive((v) => !v)}
                      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded border text-[11px] transition-colors ${
                        micActive
                          ? 'bg-softsage border-mutedlime text-deepolive font-medium'
                          : 'bg-white border-lightgrey text-slate'
                      }`}
                    >
                      <Mic className="h-3 w-3" />
                      <span>{micActive ? 'Whisper STT Ready' : 'Voice Paused'}</span>
                      {micActive && (
                        <span className="inline-flex items-end gap-0.5 h-3">
                          {[0, 0.15, 0.3, 0.1].map((delay, idx) => (
                            <span
                              key={idx}
                              className="w-0.5 h-full bg-deepolive rounded-full animate-wave-bar"
                              style={{ animationDelay: `${delay}s` }}
                            />
                          ))}
                        </span>
                      )}
                    </button>

                    <span className="text-[10px] text-slate">Press Enter or Space on desk keyboard below</span>
                  </div>
                </>
              )}

              {screenTab === 'rag' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-deepolive">
                      <Database className="h-3.5 w-3.5" />
                      <span>FAISS IndexFlatIP Retrieval Trace</span>
                    </span>
                    <span className="text-[10px] bg-softsage text-deepolive px-2 py-0.5 rounded font-medium">
                      BAAI/bge-small-en-v1.5
                    </span>
                  </div>

                  <div className="grid gap-2 text-xs">
                    {[
                      {
                        title: 'Backend API & Redis Guide',
                        topic: 'caching-invalidation',
                        score: '0.86',
                        snippet: 'Evaluates cache-aside vs write-through, distributed locks, and RDB/AOF durability tradeoffs.',
                      },
                      {
                        title: 'Candidate Resume (v2)',
                        topic: 'session-context',
                        score: '0.74',
                        snippet: 'Project: Async FastAPI Order Pipeline using Redis streams and PostgreSQL connection pooling.',
                      },
                    ].map((chunk) => (
                      <div key={chunk.title} className="bg-white border border-lightgrey rounded p-2.5 space-y-1">
                        <div className="flex items-center justify-between">
                          <strong className="text-[11px] text-charcoal">{chunk.title}</strong>
                          <span className="text-[10px] bg-softsage text-deepolive px-1.5 py-0.5 rounded font-semibold">
                            sim {chunk.score}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate leading-relaxed">{chunk.snippet}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {screenTab === 'report' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-deepolive">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Evaluator + Coach Roadmap</span>
                    </span>
                    <span className="text-xs font-semibold bg-softsage text-deepolive px-2 py-0.5 rounded">
                      4.4 / 5 Overall
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                    {[
                      { label: 'Technical Accuracy', pct: '90%', val: '4.5' },
                      { label: 'Completeness', pct: '80%', val: '4.0' },
                      { label: 'Clarity', pct: '96%', val: '4.8' },
                      { label: 'Depth', pct: '84%', val: '4.2' },
                    ].map((row) => (
                      <div key={row.label} className="bg-white border border-lightgrey rounded p-2 space-y-1">
                        <div className="flex justify-between font-medium text-charcoal">
                          <span>{row.label}</span>
                          <span className="text-deepolive">{row.val}</span>
                        </div>
                        <div className="h-1.5 rounded bg-warmwhite overflow-hidden">
                          <div className="h-full bg-deepolive rounded transition-all duration-500" style={{ width: row.pct }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="bg-softsage/60 border border-mutedlime/70 rounded p-2.5 flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 text-charcoal">
                      <CheckCircle2 className="h-3.5 w-3.5 text-deepolive shrink-0" />
                      <span>Coach Action: Practice AOF fsync rewrite policies</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-deepolive font-semibold shrink-0">
                      <Target className="h-3 w-3" />
                      <span>3-Q Drill Ready</span>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Monitor Aluminum Neck & Foot */}
        <div className="w-12 sm:w-14 h-6 bg-gradient-to-b from-[#d2d5cd] to-[#bcc0b7] border-x border-[#b5b9af]" />
        <div className="w-36 sm:w-44 h-2.5 rounded-full bg-gradient-to-b from-[#dcdfd7] to-[#c4c8bf] border border-[#b5b9af] shadow-sm" />

        {/* Desk Mat with Tactile Keyboard & Mouse */}
        <div className="mt-3 w-full max-w-lg rounded-xl bg-[#efefe9] border border-lightgrey px-4 py-3 flex items-center justify-center gap-4 shadow-inner">
          {/* Interactive Compact Mechanical Keyboard */}
          <div className="flex-1 bg-white border border-lightgrey rounded-lg p-2 space-y-1 shadow-xs">
            {KEY_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex gap-1 justify-center">
                {row.map((keyLabel) => {
                  const isWide = keyLabel === 'Space';
                  const isMedium = ['Tab', 'Caps', 'Shift', 'Enter', 'Del'].includes(keyLabel);
                  const isPressed = activeKey === keyLabel;
                  return (
                    <button
                      key={keyLabel}
                      type="button"
                      onClick={() => handleKeyPress(keyLabel)}
                      title={
                        keyLabel === '1' || keyLabel === '2' || keyLabel === '3'
                          ? `Switch monitor tab ${keyLabel}`
                          : keyLabel === 'Space' || keyLabel === 'Enter'
                            ? 'Advance live interview turn'
                            : `Key ${keyLabel}`
                      }
                      className={`h-3.5 sm:h-4 rounded-[3px] border text-[7px] font-medium transition-all flex items-center justify-center ${
                        isWide ? 'flex-1 max-w-[90px]' : isMedium ? 'px-1.5' : 'w-4 sm:w-5'
                      } ${
                        isPressed
                          ? 'bg-softsage border-deepolive text-deepolive translate-y-[1px]'
                          : 'bg-warmwhite border-lightgrey text-slate hover:border-mutedlime hover:text-charcoal'
                      }`}
                    >
                      {keyLabel.length <= 3 ? keyLabel : ''}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Interactive Wireless Mouse */}
          <button
            type="button"
            onClick={() => triggerTab(screenTab === 'interview' ? 'rag' : screenTab === 'rag' ? 'report' : 'interview')}
            title="Click desk mouse to cycle screen modes"
            className={`hidden sm:flex flex-col items-center w-9 h-14 rounded-full bg-white border border-lightgrey shadow-xs pt-2 transition-transform ${
              mouseClicked ? 'scale-95 border-deepolive bg-softsage/40' : 'hover:border-mutedlime'
            }`}
          >
            <span className="w-1 h-2.5 rounded-full bg-deepolive/80" />
            <span className="mt-auto mb-2 text-[8px] text-slate">IA</span>
          </button>
        </div>
      </div>
    </div>
  );
}
