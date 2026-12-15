'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Briefcase, ExternalLink, MapPin, Play, Search } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { jobsApi } from '@/services/api';
import type { LiveJob } from '@/types';

export default function LiveJobsPage() {
  const router = useRouter();
  const [role, setRole] = useState('Backend Developer');
  const [location, setLocation] = useState('India');
  const [jobs, setJobs] = useState<LiveJob[]>([]);
  const [loading, setLoading] = useState(true);

  async function searchJobs(targetRole: string, targetLocation: string) {
    setLoading(true);
    try {
      const list = await jobsApi.live(targetRole, targetLocation, 10);
      setJobs(list);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void searchJobs(role, location);
  }, []);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    void searchJobs(role, location);
  }

  function handlePracticeJob(job: LiveJob) {
    const qs = new URLSearchParams({
      role: job.title,
      jd: `${job.title} at ${job.company} (${job.location}). ${job.description_snippet}`.trim(),
    });
    router.push(`/interview?${qs.toString()}`);
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header>
          <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Market Integration</p>
          <h1 className="font-heading text-2xl font-semibold">Live Jobs &amp; One-Click Interview Practice</h1>
          <p className="text-sm text-slate mt-1">
            Browse real openings and launch a mock interview tailored to that exact role and description.
          </p>
        </header>

        <form onSubmit={handleSearch} className="card-editorial p-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-12 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-medium mb-1">Role / Skill</label>
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                placeholder="e.g., Backend Developer, Python"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium mb-1">Location</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                placeholder="India, Remote..."
              />
            </div>
            <div className="sm:col-span-3">
              <button type="submit" disabled={loading} className="w-full btn-primary py-2 text-sm font-medium inline-flex items-center justify-center gap-1.5">
                <Search className="h-3.5 w-3.5" />
                <span>{loading ? 'Searching...' : 'Find Jobs'}</span>
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate mr-1">Quick roles:</span>
            {['Backend Developer', 'ML Engineer', 'Full Stack Developer', 'Frontend Developer', 'DevOps Engineer'].map(
              (preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setRole(preset);
                    void searchJobs(preset, location);
                  }}
                  className="px-2 py-0.5 rounded border border-lightgrey bg-warmwhite text-slate hover:text-charcoal hover:border-mutedlime transition-colors"
                >
                  {preset}
                </button>
              ),
            )}
          </div>
        </form>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="card-editorial p-5 space-y-3 animate-pulse">
                <div className="h-4 w-2/3 rounded bg-lightgrey/80" />
                <div className="h-3 w-1/2 rounded bg-lightgrey/60" />
                <div className="h-12 w-full rounded bg-lightgrey/50" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {jobs.map((job, idx) => (
              <article
                key={`${job.url}-${idx}`}
                className="card-editorial p-5 flex flex-col justify-between space-y-4 hover:border-mutedlime transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-heading text-base font-semibold text-charcoal">{job.title}</h2>
                    <span className="text-[11px] bg-softsage text-deepolive px-2 py-0.5 rounded shrink-0">
                      {job.source}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate">
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="h-3.5 w-3.5" />
                      {job.company}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {job.location}
                    </span>
                  </div>
                  {job.description_snippet && (
                    <p className="text-xs text-slate leading-relaxed line-clamp-3">{job.description_snippet}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-lightgrey text-xs">
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-slate hover:text-charcoal inline-flex items-center gap-1"
                  >
                    <span>View Listing</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handlePracticeJob(job)}
                    className="btn-primary px-3 py-1.5 font-medium inline-flex items-center gap-1.5"
                  >
                    <Play className="h-3 w-3" />
                    <span>Practice for This Job</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
