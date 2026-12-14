'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, Search } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { interviewApi } from '@/services/api';
import type { BookmarkedQuestion } from '@/types';

export default function BookmarksPage() {
  const [items, setItems] = useState<BookmarkedQuestion[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    interviewApi
      .bookmarks()
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  async function handleRemoveBookmark(sessionId: number, questionId: number) {
    await interviewApi.bookmarkQuestion(sessionId, questionId);
    setItems((prev) => prev.filter((item) => item.question_id !== questionId));
  }

  const filtered = items.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.question_text.toLowerCase().includes(q) ||
      item.job_role.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Saved Revision</p>
            <h1 className="font-heading text-2xl font-semibold">Bookmarked Questions</h1>
            <p className="text-sm text-slate mt-1">
              Questions you bookmarked during mock interviews, saved with your answer and AI feedback.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-slate absolute left-3 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by role or topic..."
              className="w-full rounded border border-lightgrey bg-white pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-deepolive"
            />
          </div>
        </header>

        {loading ? (
          <p className="text-sm text-slate">Loading bookmarked questions...</p>
        ) : filtered.length === 0 ? (
          <div className="card-editorial p-8 text-center space-y-2">
            <Bookmark className="h-6 w-6 text-slate mx-auto" />
            <p className="text-sm text-charcoal font-medium">
              {items.length === 0 ? 'No bookmarked questions yet.' : 'No bookmarks match your filter.'}
            </p>
            <p className="text-xs text-slate">
              Click Bookmark on any question during an interview to save it here for later revision.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => (
              <article key={item.question_id} className="card-editorial p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="bg-softsage text-deepolive px-2 py-0.5 rounded font-medium">{item.job_role}</span>
                    <span className="text-slate">{item.category} · {item.difficulty}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <Link
                      href={`/reports/${item.session_id}`}
                      className="text-deepolive font-medium hover:underline inline-flex items-center gap-1"
                    >
                      <span>Open Session</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleRemoveBookmark(item.session_id, item.question_id)}
                      className="text-slate hover:text-red-700 inline-flex items-center gap-1"
                    >
                      <Bookmark className="h-3.5 w-3.5 fill-current" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                <h2 className="font-heading text-base font-medium text-charcoal">{item.question_text}</h2>

                {item.answer_text && (
                  <div className="text-xs bg-warmwhite border border-lightgrey rounded p-3 space-y-1">
                    <span className="font-semibold text-charcoal">Your Answer:</span>
                    <p className="text-slate leading-relaxed">{item.answer_text}</p>
                  </div>
                )}

                {item.feedback && (
                  <div className="text-xs bg-softsage/40 border border-mutedlime/40 rounded p-3 space-y-1">
                    <span className="font-semibold text-deepolive">Evaluator Feedback:</span>
                    <p className="text-charcoal leading-relaxed">{item.feedback}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
