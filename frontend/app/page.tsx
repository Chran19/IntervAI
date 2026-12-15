'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  Code2,
  Cpu,
  Database,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Mic,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { WorkflowLaptopShowcase } from '@/components/landing/WorkflowLaptopShowcase';
import { WorkstationShowcase } from '@/components/landing/WorkstationShowcase';
import { getToken, setToken } from '@/services/api';
import type { User } from '@/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

const CAPABILITIES = [
  {
    icon: FileText,
    title: 'Structured Resume Intelligence',
    body: 'Upload your PDF once. IntervAI parses education, schooling, skills, frameworks, projects, internships, certifications, and achievements into an editable profile reused across interviews.',
  },
  {
    icon: Database,
    title: 'FAISS RAG Knowledge Grounding',
    body: 'Retrieves domain guides and evaluation rubrics via FastEmbed + FAISS before asking questions or grading answers—citing exact sources on your report.',
  },
  {
    icon: Bot,
    title: 'Three Sequential AI Agents',
    body: 'Interviewer adapts follow-ups to your answers, Evaluator scores across five 1–5 dimensions, and Coach builds your prerequisite study roadmap.',
  },
];

const ARCHITECTURE_PILLARS = [
  {
    tag: 'GROQ TIERED LLMS',
    title: 'Fast + Reasoning Model Split',
    metric: '20B Extract · 120B Grade',
    detail: 'Structured JSON resume parsing runs on gpt-oss-20b at temp 0.0, while Interviewer, Evaluator, and Coach agents run on gpt-oss-120b.',
    icon: Cpu,
  },
  {
    tag: 'FAISS VECTOR RAG',
    title: 'L2-Normalized Cosine Retrieval',
    metric: 'BAAI/bge-small-en-v1.5',
    detail: 'Local FastEmbed ONNX embeddings stored in FAISS IndexFlatIP with metadata filtering and 0.32 similarity gating.',
    icon: Database,
  },
  {
    tag: 'SPEECH & CODE',
    title: 'Whisper STT + Prose/Code Split',
    metric: 'whisper-large-v3-turbo',
    detail: 'Speak answers via browser or Whisper audio capture, or explain complexity side-by-side next to fenced solution code.',
    icon: Code2,
  },
  {
    tag: 'PREREQUISITE DAG',
    title: 'Deterministic Study Roadmap',
    metric: 'Topological Skill Phases',
    detail: 'Missing concepts are ordered by foundational prerequisites into phased study hours with curated engineering links.',
    icon: GitBranch,
  },
];

const ROLE_TRACKS = [
  {
    role: 'Backend Developer',
    focus: 'FastAPI, REST design, SQL indexing, Redis caching & distributed locks',
    type: 'Technical',
  },
  {
    role: 'ML / AI Engineer',
    focus: 'Transformers, RAG chunking, FAISS retrieval, evaluation rubrics & latency',
    type: 'Technical',
  },
  {
    role: 'Full Stack Developer',
    focus: 'Next.js App Router, auth security, API contracts & PostgreSQL schemas',
    type: 'Project-based',
  },
  {
    role: 'Frontend Engineer',
    focus: 'React state boundaries, accessibility, rendering performance & TypeScript',
    type: 'Technical',
  },
  {
    role: 'Data Analyst',
    focus: 'Window functions, query optimization, cohort metrics & experiment rigor',
    type: 'Technical',
  },
  {
    role: 'Behavioral & HR',
    focus: 'STAR conflict resolution, ownership trade-offs, leadership & ambiguity',
    type: 'Behavioral',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I have to upload my PDF resume every time I start a new interview?',
    a: 'No. IntervAI hashes each uploaded PDF with SHA-256, persists the original file and 12-section parsed JSON profile per account, and lets you reuse or edit it before any session.',
  },
  {
    q: 'Why are evaluation scores hidden during an active interview?',
    a: 'Showing grades turn-by-turn breaks realism and encourages candidates to game prompts. IntervAI grades silently after each answer to adapt difficulty, then reveals full scores, citations, and model answers in your final report.',
  },
  {
    q: 'How does FAISS RAG prevent generic AI questions and grading?',
    a: 'Before generating questions or grading responses, IntervAI embeds the role, prompt, and answer via FastEmbed, queries persistent FAISS IndexFlatIP guides and your resume chunks, and displays the exact cited sources on your report.',
  },
  {
    q: 'Can I upload my own study notes or company rubrics into the Knowledge Base?',
    a: 'Yes. On the Knowledge Base page you can upload custom .md or .txt guides with category/topic tags, inspect indexed chunks, delete custom guides later, and rebuild the FAISS index anytime.',
  },
  {
    q: 'What happens if I refresh the browser or lose time during a session?',
    a: 'Active sessions, turns, and timers persist in SQLite, while unsent text and code drafts auto-save locally per question. If the timer finishes, a non-blocking banner lets you finish & grade or continue untimed.',
  },
];

export default function LandingPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }

    // Check session validity silently without triggering the global /login redirect on '/'
    fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) {
          setToken(null);
          return null;
        }
        return (await res.json()) as User;
      })
      .then((u) => {
        if (u) setUser(u);
      })
      .catch(() => {
        // Keep unauthenticated CTA fallback if backend is offline
      })
      .finally(() => setAuthChecked(true));
  }, []);

  function handleLogout() {
    setToken(null);
    setUser(null);
  }

  return (
    <div className="min-h-screen bg-warmwhite text-charcoal flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-lightgrey bg-white/95 backdrop-blur-xs sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/images/intervai-logo.jpg"
              alt="IntervAI logo"
              width={32}
              height={32}
              className="h-8 w-8 rounded object-cover border border-lightgrey"
            />
            <span className="font-heading text-lg font-semibold tracking-tight">IntervAI</span>
          </Link>

          <nav className="flex items-center gap-2.5 sm:gap-3">
            {!authChecked ? (
              <span className="text-xs text-slate px-3 py-1.5">Checking session...</span>
            ) : user ? (
              <>
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate bg-warmwhite border border-lightgrey px-2.5 py-1 rounded">
                  <span className="h-1.5 w-1.5 rounded-full bg-deepolive" />
                  <span>{user.name}</span>
                </span>
                <Link
                  href="/interview"
                  className="hidden sm:inline-flex btn-secondary px-3.5 py-1.5 text-xs sm:text-sm font-medium items-center gap-1.5"
                >
                  <Target className="h-3.5 w-3.5 text-deepolive" />
                  <span>Start Interview</span>
                </Link>
                <Link
                  href="/dashboard"
                  className="btn-primary px-4 py-1.5 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Go to Dashboard</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  className="btn-secondary p-1.5 text-slate hover:text-charcoal"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="btn-secondary px-4 py-1.5 text-sm font-medium">
                  Sign in
                </Link>
                <Link href="/register" className="btn-primary px-4 py-1.5 text-sm font-medium inline-flex items-center gap-1.5">
                  <span>Get started</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12 space-y-16 flex-1 w-full">
        {/* Hero: Editorial Copy + Mascot + Interactive CSS Workstation Setup */}
        <section className="grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded border border-lightgrey bg-white text-xs font-medium text-deepolive">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Groq LLMs · FAISS RAG · 3 Sequential Agents</span>
            </div>

            <h1 className="font-heading text-3xl sm:text-4xl font-semibold leading-tight tracking-tight">
              Mock interviews built from your resume, job description, and real engineering rubrics.
            </h1>

            <p className="text-slate text-sm sm:text-base leading-relaxed">
              Practice technical, project-based, behavioral, and HR interviews in a distraction-free workspace with
              voice input, RAG-grounded grading, and tracked progress across attempts.
            </p>

            {/* Auth-aware Primary CTAs */}
            <div className="flex flex-wrap gap-3 pt-1">
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    className="btn-primary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Go to Dashboard</span>
                  </Link>
                  <Link
                    href="/interview"
                    className="btn-secondary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2"
                  >
                    <span>Start Mock Interview</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/register"
                    className="btn-primary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2"
                  >
                    <span>Create candidate account</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link href="/login" className="btn-secondary px-5 py-2.5 text-sm font-medium">
                    Sign in to workspace
                  </Link>
                </>
              )}
            </div>

            {/* Companion Mascot Card */}
            <div className="card-editorial p-3.5 flex items-center gap-3.5 bg-white">
              <div className="relative h-16 w-16 shrink-0 rounded-lg overflow-hidden border border-lightgrey bg-warmwhite animate-float-gentle">
                <Image
                  src="/images/intervai-mascot.jpg"
                  alt="IntervAI Coach Mascot"
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </div>
              <div className="space-y-1 text-xs">
                <div className="font-semibold text-charcoal flex items-center gap-1.5">
                  <span>Meet Sage — Your IntervAI Prep Companion</span>
                </div>
                <p className="text-slate leading-relaxed">
                  Click the monitor tabs, desk keyboard, or wireless mouse on the right to preview an interactive
                  interview, FAISS retrieval trace, and Coach report.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <WorkstationShowcase />
          </div>
        </section>

        {/* Studio Visual Feature Section */}
        <section className="card-editorial overflow-hidden grid md:grid-cols-12 items-stretch">
          <div className="md:col-span-5 relative min-h-[240px] bg-softsage/40 border-b md:border-b-0 md:border-r border-lightgrey">
            <Image
              src="/images/intervai-studio.jpg"
              alt="Minimalist developer interview preparation desk"
              fill
              sizes="(max-width: 768px) 100vw, 42vw"
              className="object-cover"
            />
          </div>
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Calm Interview Focus</p>
              <h2 className="font-heading text-xl sm:text-2xl font-semibold">
                Built like a real interview room—not a noisy quiz feed.
              </h2>
              <p className="text-sm text-slate leading-relaxed">
                Your evaluation rubric scores stay hidden while you speak or write, keeping pressure realistic.
                Once finished, inspect every cited FAISS rubric source, generate ideal answers, and launch targeted
                3-question drills on any weak concept.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              {[
                { icon: Mic, text: 'Whisper STT voice capture + TTS question playback' },
                { icon: Database, text: 'Transparent RAG citations on every scored turn' },
                { icon: Target, text: 'Live JD skill-gap fit + What-If simulator' },
                { icon: CheckCircle2, text: 'Bookmark flashcards for active-recall revision' },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-start gap-2 bg-warmwhite border border-lightgrey rounded p-2.5">
                  <Icon className="h-3.5 w-3.5 text-deepolive shrink-0 mt-0.5" />
                  <span className="text-charcoal leading-snug">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Capabilities */}
        <section className="grid gap-5 md:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, body }) => (
            <article key={title} className="card-editorial p-6 space-y-3">
              <div className="h-9 w-9 rounded bg-softsage text-deepolive flex items-center justify-center">
                <Icon className="h-4 w-4" />
              </div>
              <h2 className="font-heading text-base font-semibold">{title}</h2>
              <p className="text-sm text-slate leading-relaxed">{body}</p>
            </article>
          ))}
        </section>

        {/* Workflow — Interactive MacBook Laptop & macOS Pipeline Window */}
        <WorkflowLaptopShowcase isAuthenticated={Boolean(user)} />

        {/* AI/ML & RAG Engineering Pillars */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Under The Hood</p>
              <h2 className="font-heading text-2xl font-semibold mt-1">
                Built around measurable AI, ML, and Retrieval engineering
              </h2>
            </div>
            <span className="text-xs text-slate">Every grading turn cites retrieved chunks or falls back explicitly</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ARCHITECTURE_PILLARS.map(({ tag, title, metric, detail, icon: Icon }) => (
              <article key={tag} className="card-editorial p-5 space-y-2.5 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-deepolive">{tag}</span>
                    <span className="p-1.5 rounded bg-softsage text-deepolive">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <h3 className="font-heading text-sm font-semibold text-charcoal">{title}</h3>
                  <p className="text-xs text-slate leading-relaxed">{detail}</p>
                </div>
                <div className="pt-2 border-t border-lightgrey text-[11px] font-medium text-deepolive">
                  {metric}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Supported Role Tracks */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Practice Tracks</p>
              <h2 className="font-heading text-2xl font-semibold mt-1">
                Start from any target role or paste a live job description
              </h2>
            </div>
            <Link
              href={user ? '/jobs' : '/register'}
              className="text-xs font-medium text-deepolive hover:underline inline-flex items-center gap-1"
            >
              <span>{user ? 'Browse live jobs' : 'Try with your resume'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROLE_TRACKS.map((track) => (
              <Link
                key={track.role}
                href={user ? `/interview?role=${encodeURIComponent(track.role)}` : '/register'}
                className="card-editorial p-5 space-y-2 hover:border-deepolive transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading text-base font-semibold text-charcoal group-hover:text-deepolive transition-colors">
                    {track.role}
                  </h3>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-softsage text-deepolive font-medium">
                    {track.type}
                  </span>
                </div>
                <p className="text-xs text-slate leading-relaxed">{track.focus}</p>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-deepolive pt-1">
                  <span>{user ? 'Configure interview' : 'Start this track'}</span>
                  <ArrowRight className="h-3 w-3" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Interactive FAQ */}
        <section className="card-editorial p-6 sm:p-8 space-y-5">
          <div>
            <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Frequently Asked Questions</p>
            <h2 className="font-heading text-xl font-semibold mt-1">How IntervAI handles resumes, RAG &amp; grading</h2>
          </div>
          <div className="divide-y divide-lightgrey border-t border-lightgrey">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left text-sm font-medium text-charcoal hover:text-deepolive"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate shrink-0 transition-transform ${isOpen ? 'rotate-180 text-deepolive' : ''}`}
                    />
                  </button>
                  {isOpen && <p className="text-xs text-slate leading-relaxed mt-2 pr-6">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </section>

        {/* Closing Editorial CTA */}
        <section className="card-editorial p-7 sm:p-9 bg-softsage/45 border-mutedlime/70 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-deepolive">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ready to practice smarter?</span>
            </div>
            <h2 className="font-heading text-2xl font-semibold text-charcoal">
              {user
                ? 'Jump back into your workspace or drill a weak concept in 3 questions.'
                : 'Upload your PDF resume once and run your first RAG-grounded mock interview.'}
            </h2>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            {user ? (
              <>
                <Link href="/dashboard" className="btn-primary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2">
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Open Dashboard</span>
                </Link>
                <Link href="/interview" className="btn-secondary px-5 py-2.5 text-sm font-medium">
                  New Interview
                </Link>
              </>
            ) : (
              <>
                <Link href="/register" className="btn-primary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2">
                  <span>Get started free</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/login" className="btn-secondary px-5 py-2.5 text-sm font-medium">
                  Sign in
                </Link>
              </>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-lightgrey bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between text-xs text-slate gap-2">
          <span>IntervAI — Personalized AI Mock Interview Platform</span>
          <span>Next.js · FastAPI · SQLite · FAISS · Groq</span>
        </div>
      </footer>
    </div>
  );
}
