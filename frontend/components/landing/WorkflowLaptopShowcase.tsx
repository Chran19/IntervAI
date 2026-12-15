'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  FileText,
  FolderOpen,
  Layers,
  Pause,
  Play,
  Target,
} from 'lucide-react';

interface WorkflowStepSpec {
  id: string;
  step: string;
  shortLabel: string;
  tabCount: string;
  title: string;
  summary: string;
  ctaLabel: string;
  href: string;
  icon: typeof FileText;
  items: Array<{
    badge: string;
    label: string;
    meta: string;
  }>;
}

const WORKFLOW_STEPS: WorkflowStepSpec[] = [
  {
    id: 'upload',
    step: '01',
    shortLabel: 'Upload Resume',
    tabCount: '3 tasks',
    title: 'Upload Resume Once',
    summary: 'SHA-256 duplicate protection, structured 12-section JSON parsing, and full manual editing.',
    ctaLabel: 'Open Resume Vault',
    href: '/resume',
    icon: FileText,
    items: [
      { badge: 'P', label: 'SHA-256 Deduplicated PDF Storage', meta: 'pypdf + vault' },
      { badge: 'J', label: '12-Section Structured Profile JSON', meta: 'gpt-oss-20b' },
      { badge: 'E', label: 'Inline Skills & Project Highlights Editor', meta: 'persisted' },
    ],
  },
  {
    id: 'match',
    step: '02',
    shortLabel: 'Match Role & JD',
    tabCount: '3 tasks',
    title: 'Match Role & JD Fit',
    summary: 'Paste a job description to see matched vs missing skills and simulate What-If improvements live.',
    ctaLabel: 'Open Setup',
    href: '/interview',
    icon: Target,
    items: [
      { badge: 'S', label: 'Dynamic Regex & Acronym JD Extraction', meta: '450ms live' },
      { badge: 'W', label: 'What-If Skill Impact Simulator', meta: 'delta score' },
      { badge: 'R', label: 'FAISS Role & Rubric Pre-Retrieval', meta: 'IndexFlatIP' },
    ],
  },
  {
    id: 'interview',
    step: '03',
    shortLabel: 'Adaptive Room',
    tabCount: '3 tasks',
    title: 'Timed & Voice Interview',
    summary: 'One question at a time with Whisper STT, TTS playback, auto-saved drafts, and hidden scores.',
    ctaLabel: 'Launch Room',
    href: '/interview',
    icon: BookOpen,
    items: [
      { badge: 'M', label: 'Whisper Speech-to-Text + Browser TTS', meta: 'whisper-v3' },
      { badge: 'A', label: 'Multi-Turn Adaptive Difficulty Control', meta: 'gpt-oss-120b' },
      { badge: 'D', label: 'Collapsible Transcript & Auto-Save Drafts', meta: 'recoverable' },
    ],
  },
  {
    id: 'report',
    step: '04',
    shortLabel: 'Radar & Drills',
    tabCount: '3 tasks',
    title: 'Tabbed Report & Drills',
    summary: 'Competency radar, RAG citations, printable roadmap, and 1-click 3-question weak-topic drills.',
    ctaLabel: 'View History',
    href: '/history',
    icon: BarChart3,
    items: [
      { badge: 'C', label: 'RAG Source Citations Per Evaluated Turn', meta: 'transparent' },
      { badge: 'R', label: 'Prerequisite DAG Study Roadmap & PDF', meta: 'coach-agent' },
      { badge: '3', label: 'One-Click 3-Question Weak-Topic Drill', meta: 'active-loop' },
    ],
  },
];

export function WorkflowLaptopShowcase({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);

  useEffect(() => {
    if (!autoPlay) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % WORKFLOW_STEPS.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [autoPlay]);

  const active = WORKFLOW_STEPS[activeIndex];
  const ActiveIcon = active.icon;
  const targetHref = isAuthenticated ? active.href : '/register';

  function selectStep(index: number) {
    setActiveIndex(index);
    setAutoPlay(false);
  }

  return (
    <section className="card-editorial p-6 sm:p-8 lg:p-10">
      <div className="grid gap-8 lg:grid-cols-12 items-center">
        {/* Left: HTML/CSS MacBook Laptop Frame + Mac-Style Split-Pane Window */}
        <div className="lg:col-span-7 select-none">
          <div className="mx-auto max-w-2xl">
            {/* MacBook Display Bezel */}
            <div className="rounded-t-2xl bg-[#181B19] p-2.5 sm:p-3 border border-[#323834] shadow-2xl relative">
              {/* Centered MacBook Notch */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 sm:w-28 h-3.5 bg-[#181B19] rounded-b-lg z-10 flex items-center justify-center">
                <span className="h-1.5 w-1.5 rounded-full bg-[#3f4742] ring-1 ring-[#57615a]" />
              </div>

              {/* Inner macOS App Screen (Dark Charcoal Mac aesthetic w/ IntervAI Sage & Olive accents) */}
              <div className="rounded-lg bg-[#141715] border border-[#2c312e] overflow-hidden text-[#F3F4F0] shadow-inner">
                {/* macOS Window Title Bar */}
                <div className="bg-[#1C201D] border-b border-[#2b302d] px-3.5 py-2 flex items-center justify-between gap-2 pt-3 sm:pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
                    <span className="ml-2 text-[11px] text-[#9aa39b] font-medium hidden sm:inline">
                      IntervAI.app — Workflow
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setAutoPlay((v) => !v)}
                    className="text-[10px] px-2 py-0.5 rounded bg-[#252A27] border border-[#353c38] text-[#B8C99A] hover:bg-[#2d3330] inline-flex items-center gap-1"
                  >
                    {autoPlay ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                    <span>{autoPlay ? 'Auto-Cycle' : 'Paused'}</span>
                  </button>
                </div>

                {/* Split-Pane App Layout inspired by macOS Workspace Manager */}
                <div className="grid sm:grid-cols-12 min-h-[270px]">
                  {/* Left Sidebar */}
                  <div className="sm:col-span-5 bg-[#121513] border-b sm:border-b-0 sm:border-r border-[#262b28] p-3 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7f8880] px-2 pb-1">
                        Workflow Pipeline
                      </p>
                      {WORKFLOW_STEPS.map((s, idx) => {
                        const isSelected = idx === activeIndex;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => selectStep(idx)}
                            className={`w-full text-left px-2.5 py-2 rounded-md border transition-all flex items-center justify-between gap-2 text-xs ${
                              isSelected
                                ? 'bg-[#596B45]/25 border-[#B8C99A]/45 text-[#F7F9F5]'
                                : 'bg-transparent border-transparent text-[#969f97] hover:bg-[#1C201D] hover:text-[#E5E8E2]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <FolderOpen
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  isSelected ? 'text-[#B8C99A]' : 'text-[#6c756d]'
                                }`}
                              />
                              <span className="truncate font-medium">
                                {s.step}. {s.shortLabel}
                              </span>
                            </span>
                            <span className="text-[10px] text-[#7f8880] shrink-0">{s.tabCount}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-[#242926]">
                      <div className="w-full rounded-md bg-[#1C201D] border border-[#2d332f] px-2.5 py-1.5 text-[11px] text-[#B8C99A] flex items-center justify-center gap-1.5">
                        <Layers className="h-3 w-3" />
                        <span>SQLite + FAISS Persisted</span>
                      </div>
                    </div>
                  </div>

                  {/* Right Details Pane */}
                  <div className="sm:col-span-7 p-4 flex flex-col justify-between gap-3 bg-[#151816]">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] uppercase tracking-wider text-[#B8C99A] font-semibold">
                            Step {active.step}
                          </span>
                          <h3 className="text-sm font-semibold text-white truncate">{active.title}</h3>
                        </div>
                        <Link
                          href={targetHref}
                          className="shrink-0 rounded-full bg-[#596B45] hover:bg-[#6a7f52] text-white px-3 py-1 text-[11px] font-medium transition-colors inline-flex items-center gap-1"
                        >
                          <span>{isAuthenticated ? active.ctaLabel : 'Try Step'}</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>

                      <div className="space-y-2">
                        {active.items.map((item) => (
                          <div
                            key={item.label}
                            className="rounded-md bg-[#1C201D] border border-[#2d3330] px-3 py-2 flex items-center justify-between gap-2 hover:border-[#B8C99A]/45 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="h-5 w-5 rounded bg-[#272D29] border border-[#3a423d] text-[10px] font-semibold text-[#B8C99A] flex items-center justify-center shrink-0">
                                {item.badge}
                              </span>
                              <span className="text-xs text-[#EAECE7] truncate">{item.label}</span>
                            </div>
                            <span className="text-[10px] text-[#8b948c] shrink-0">{item.meta}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Bottom Progress Indicator inside Mac Screen */}
                    <div className="pt-2 border-t border-[#242926] flex items-center justify-between text-[10px] text-[#8b948c]">
                      <span>Click any step on left to inspect</span>
                      <div className="flex items-center gap-1">
                        {WORKFLOW_STEPS.map((s, idx) => (
                          <span
                            key={s.id}
                            className={`h-1.5 rounded-full transition-all ${
                              idx === activeIndex ? 'w-5 bg-[#B8C99A]' : 'w-1.5 bg-[#343b36]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* MacBook Tapered Aluminum Unibody Base & Thumb Notch */}
            <div className="relative h-3.5 w-[104%] -ml-[2%] rounded-b-xl bg-gradient-to-b from-[#e4e6df] via-[#ced2c9] to-[#afb4aa] border-x border-b border-[#a9aea4] shadow-md flex justify-center">
              <div className="w-20 sm:w-24 h-1.5 rounded-b-md bg-[#989e94] border-x border-b border-[#888e84]" />
            </div>
          </div>
        </div>

        {/* Right: Editorial Title, Description & Interactive Checkmarks */}
        <div className="lg:col-span-5 space-y-5">
          <div className="h-11 w-11 rounded-lg bg-softsage border border-mutedlime/70 text-deepolive flex items-center justify-center">
            <ActiveIcon className="h-5 w-5" />
          </div>

          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Workflow</p>
            <h2 className="font-heading text-2xl font-semibold leading-snug">
              Four steps from PDF upload to coaching roadmap
            </h2>
            <p className="text-sm text-slate leading-relaxed">{active.summary}</p>
          </div>

          <div className="space-y-2.5 pt-1">
            {WORKFLOW_STEPS.map((s, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectStep(idx)}
                  className={`w-full text-left rounded-md px-3 py-2 border transition-colors flex items-start gap-2.5 text-xs ${
                    isSelected
                      ? 'bg-softsage/60 border-mutedlime text-charcoal'
                      : 'bg-transparent border-transparent hover:bg-warmwhite text-slate'
                  }`}
                >
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      isSelected ? 'text-deepolive' : 'text-mutedlime'
                    }`}
                  />
                  <div>
                    <span className="font-semibold text-charcoal">
                      Step {s.step}: {s.title}
                    </span>
                    <span className="text-slate"> — {s.shortLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
