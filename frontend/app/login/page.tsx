'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { ArrowRight, Bookmark, CheckCircle2, Eye, EyeOff, FileText, History, Lock, Mail, ShieldCheck } from 'lucide-react';
import { authApi, setToken } from '@/services/api';

const LOGIN_INSTRUCTIONS = [
  {
    icon: FileText,
    title: 'Reuse Saved Resumes',
    text: 'Access previously parsed PDF resumes and structured profiles without re-uploading.',
  },
  {
    icon: History,
    title: 'Resume Sessions & Reports',
    text: 'Pick up interrupted interviews or compare dimension scores across past attempts.',
  },
  {
    icon: Bookmark,
    title: 'Review Bookmarked Questions',
    text: 'Revisit tough interview questions you saved along with evaluator feedback.',
  },
  {
    icon: ShieldCheck,
    title: 'Private Account Isolation',
    text: 'Your resumes, sessions, and scorecards stay strictly scoped to your JWT session.',
  },
];

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const expired = searchParams.get('expired') === '1';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.login({ email, password });
      setToken(res.access_token);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-warmwhite flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid md:grid-cols-2 card-editorial overflow-hidden">
        {/* Left Section: Instructions & Guidance */}
        <aside className="bg-softsage/60 border-b md:border-b-0 md:border-r border-lightgrey p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2">
              <span className="h-7 w-7 rounded bg-deepolive text-white text-xs font-semibold flex items-center justify-center">
                IA
              </span>
              <span className="font-heading text-lg font-semibold tracking-tight">IntervAI</span>
            </Link>

            <div>
              <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Sign In Guide</p>
              <h2 className="font-heading text-xl font-semibold mt-1">Continue your interview preparation</h2>
              <p className="text-xs text-slate mt-1.5 leading-relaxed">
                Enter your registered email and password on the right to open your personal workspace.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              {LOGIN_INSTRUCTIONS.map(({ icon: Icon, title, text }) => (
                <div key={title} className="flex items-start gap-3">
                  <div className="h-7 w-7 rounded bg-white border border-lightgrey text-deepolive flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-charcoal">{title}</h3>
                    <p className="text-xs text-slate leading-relaxed">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-lightgrey rounded p-3.5 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-deepolive">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Local Demo Credentials</span>
            </div>
            <p className="text-slate">Email: <span className="text-charcoal font-medium">demo@intervai.com</span></p>
            <p className="text-slate">Password: <span className="text-charcoal font-medium">TempPass123!</span></p>
          </div>
        </aside>

        {/* Right Section: Login Form */}
        <section className="p-8 flex flex-col justify-center bg-white">
          <h1 className="font-heading text-2xl font-semibold mb-1">Welcome back</h1>
          <p className="text-sm text-slate mb-6">Sign in with your email and password.</p>

          {expired && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2.5 mb-4">
              Your session expired. Please sign in again to continue.
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Email address</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded border border-lightgrey pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-deepolive"
                  placeholder="candidate@example.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate absolute left-3 top-2.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded border border-lightgrey pl-9 pr-9 py-2 text-sm focus:outline-none focus:border-deepolive"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-slate hover:text-charcoal"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2.5">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary py-2.5 text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <span>{loading ? 'Signing in...' : 'Sign in'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="text-xs text-slate mt-6 text-center">
            New to IntervAI?{' '}
            <Link href="/register" className="text-deepolive font-medium hover:underline">
              Create an account
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-warmwhite" />}>
      <LoginPageContent />
    </Suspense>
  );
}
