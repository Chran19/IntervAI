import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  Database,
  FileText,
  Layers,
  ShieldCheck,
  Target,
} from 'lucide-react';

const CAPABILITIES = [
  {
    icon: FileText,
    title: 'Structured Resume Intelligence',
    body: 'Upload your PDF once. IntervAI parses education, schooling, skills, frameworks, projects, internships, certifications, and achievements into an editable profile reused across interviews.',
  },
  {
    icon: Database,
    title: 'FAISS RAG Knowledge Grounding',
    body: 'Retrieves domain guides and evaluation rubrics via FastEmbed + FAISS before asking questions or grading answers—avoiding generic prompts.',
  },
  {
    icon: Bot,
    title: 'Three Sequential AI Agents',
    body: 'Interviewer adapts follow-ups to your answers, Evaluator scores across five 1–5 dimensions, and Coach builds your improvement roadmap.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: FileText,
    title: 'Upload Resume Once',
    detail: 'SHA-256 duplicate protection, structured 12-section JSON parsing, and full manual editing.',
  },
  {
    step: '02',
    icon: Target,
    title: 'Match Role & JD',
    detail: 'Paste a job description to preview skill gaps and align questions with exact role requirements.',
  },
  {
    step: '03',
    icon: BookOpen,
    title: 'Timed Adaptive Interview',
    detail: 'One question at a time with live timer, bookmarking, refresh recovery, and hidden per-turn scores.',
  },
  {
    step: '04',
    icon: BarChart3,
    title: 'Radar Report & Roadmap',
    detail: 'Competency radar, missing concepts, attempt-vs-attempt comparison, and Coach Agent plan.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-warmwhite text-charcoal flex flex-col">
      <header className="border-b border-lightgrey bg-white">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-7 w-7 rounded bg-deepolive text-white text-xs font-semibold flex items-center justify-center">
              IA
            </span>
            <span className="font-heading text-lg font-semibold tracking-tight">IntervAI</span>
          </div>
          <nav className="flex items-center gap-3">
            <Link href="/login" className="btn-secondary px-4 py-1.5 text-sm font-medium">
              Sign in
            </Link>
            <Link href="/register" className="btn-primary px-4 py-1.5 text-sm font-medium inline-flex items-center gap-1.5">
              <span>Get started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-14 space-y-16 flex-1">
        {/* Hero */}
        <section className="grid gap-10 md:grid-cols-12 items-center">
          <div className="md:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded border border-lightgrey bg-white text-xs font-medium text-deepolive">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Groq LLMs · FAISS RAG · 3 Sequential Agents</span>
            </div>
            <h1 className="font-heading text-4xl font-semibold leading-tight tracking-tight">
              Mock interviews built from your resume, job description, and real engineering rubrics.
            </h1>
            <p className="text-slate text-base leading-relaxed">
              Practice technical, project-based, behavioral, and HR interviews in a distraction-free workspace. Receive
              1–5 rubric evaluations, missing-concept diagnostics, and tracked progress across attempts.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/register" className="btn-primary px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2">
                <span>Create candidate account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/login" className="btn-secondary px-5 py-2.5 text-sm font-medium">
                Sign in to workspace
              </Link>
            </div>
          </div>

          <aside className="md:col-span-5 card-editorial p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-lightgrey pb-3">
              <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Sample Evaluation Output</p>
              <span className="text-xs bg-softsage text-deepolive px-2 py-0.5 rounded font-medium">4.2 / 5</span>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Technical Accuracy', score: '4 / 5', width: '80%' },
                { label: 'Completeness & Trade-offs', score: '4 / 5', width: '80%' },
                { label: 'Clarity of Explanation', score: '5 / 5', width: '100%' },
                { label: 'Conceptual Depth', score: '3 / 5', width: '60%' },
                { label: 'Direct Relevance', score: '5 / 5', width: '100%' },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-charcoal font-medium">
                    <span>{row.label}</span>
                    <span>{row.score}</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-warmwhite overflow-hidden">
                    <div className="h-full bg-deepolive rounded" style={{ width: row.width }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-lightgrey flex items-start gap-2 text-xs text-slate">
              <CheckCircle2 className="h-3.5 w-3.5 text-deepolive shrink-0 mt-0.5" />
              <span>Scores remain hidden during the interview and unlock in your final Coach report.</span>
            </div>
          </aside>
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

        {/* Workflow */}
        <section className="card-editorial p-7 space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Workflow</p>
              <h2 className="font-heading text-xl font-semibold mt-1">Four steps from PDF upload to coaching roadmap</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate">
              <Layers className="h-3.5 w-3.5 text-deepolive" />
              <span>Local SQLite &amp; FAISS persistence</span>
            </span>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map(({ step, icon: Icon, title, detail }) => (
              <div key={step} className="border border-lightgrey rounded p-4 bg-warmwhite/60 space-y-2">
                <div className="flex items-center justify-between text-xs text-deepolive font-semibold">
                  <span>STEP {step}</span>
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="font-heading text-sm font-semibold">{title}</h3>
                <p className="text-xs text-slate leading-relaxed">{detail}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-lightgrey bg-white">
        <div className="max-w-5xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between text-xs text-slate gap-2">
          <span>IntervAI — Personalized AI Mock Interview Platform</span>
          <span>Next.js · FastAPI · SQLite · FAISS · Groq</span>
        </div>
      </footer>
    </div>
  );
}
