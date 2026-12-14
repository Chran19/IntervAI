'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, User as UserIcon } from 'lucide-react';
import { authApi, setToken } from '@/services/api';

const ONBOARDING_STEPS = [
  {
    step: 'Step 1',
    title: 'Create your candidate account',
    text: 'Register with your full name, a valid email address, and a password (6+ characters).',
  },
  {
    step: 'Step 2',
    title: 'Upload your PDF resume once',
    text: 'Groq extracts skills, projects, education, experience, certifications, and achievements.',
  },
  {
    step: 'Step 3',
    title: 'Paste a Job Description',
    text: 'Preview skill match against your target role and tailor interview questions to that JD.',
  },
  {
    step: 'Step 4',
    title: 'Complete & review reports',
    text: 'Track dimension scores over time, bookmark tough questions, and follow your Coach roadmap.',
  },
];

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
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
      const res = await authApi.register({ name, email, password });
      setToken(res.access_token);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-warmwhite flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid md:grid-cols-2 card-editorial overflow-hidden">
        {/* Left Section: Onboarding Instructions */}
        <aside className="bg-softsage/60 border-b md:border-b-0 md:border-r border-lightgrey p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2">
              <span className="h-7 w-7 rounded bg-deepolive text-white text-xs font-semibold flex items-center justify-center">
                IA
              </span>
              <span className="font-heading text-lg font-semibold tracking-tight">IntervAI</span>
            </Link>

            <div>
              <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Getting Started</p>
              <h2 className="font-heading text-xl font-semibold mt-1">How registration &amp; setup work</h2>
              <p className="text-xs text-slate mt-1.5 leading-relaxed">
                Follow these four steps to create your account and start your first personalized mock interview.
              </p>
            </div>

            <ol className="space-y-2.5 pt-1">
              {ONBOARDING_STEPS.map((item) => (
                <li key={item.step} className="bg-white border border-lightgrey rounded p-3">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-deepolive">{item.step}</span>
                  <h3 className="text-xs font-semibold text-charcoal mt-0.5">{item.title}</h3>
                  <p className="text-xs text-slate mt-0.5 leading-relaxed">{item.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </aside>

        {/* Right Section: Register Form */}
        <section className="p-8 flex flex-col justify-center bg-white">
          <h1 className="font-heading text-2xl font-semibold mb-1">Create your account</h1>
          <p className="text-sm text-slate mb-6">Fill in your details below to get started.</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Full Name</label>
              <div className="relative">
                <UserIcon className="h-4 w-4 text-slate absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded border border-lightgrey pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-deepolive"
                  placeholder="Aarav Sharma"
                />
              </div>
            </div>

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
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded border border-lightgrey pl-9 pr-9 py-2 text-sm focus:outline-none focus:border-deepolive"
                  placeholder="At least 6 characters"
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
              <span>{loading ? 'Creating account...' : 'Create account'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="text-xs text-slate mt-6 text-center">
            Already registered?{' '}
            <Link href="/login" className="text-deepolive font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
