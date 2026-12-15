'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  List,
  Search,
  Shuffle,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { interviewApi } from '@/services/api';
import type { BookmarkedQuestion } from '@/types';

export default function BookmarksPage() {
  const [items, setItems] = useState<BookmarkedQuestion[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [practiceMode, setPracticeMode] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [selfDraft, setSelfDraft] = useState('');
  const [browsePage, setBrowsePage] = useState(1);
  const [browsePageSize, setBrowsePageSize] = useState(10);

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

  const safeIndex = filtered.length > 0 ? Math.min(cardIndex, filtered.length - 1) : 0;
  const currentCard = filtered[safeIndex] ?? null;
  const browseTotalPages = Math.max(1, Math.ceil(filtered.length / browsePageSize));
  const safeBrowsePage = Math.min(browsePage, browseTotalPages);
  const paginatedBrowse = filtered.slice((safeBrowsePage - 1) * browsePageSize, safeBrowsePage * browsePageSize);

  function stepCard(delta: number) {
    if (filtered.length === 0) return;
    setCardIndex((prev) => (prev + delta + filtered.length) % filtered.length);
    setRevealed(false);
    setSelfDraft('');
  }

  function handleShuffleCard() {
    if (filtered.length <= 1) return;
    let next = Math.floor(Math.random() * filtered.length);
    if (next === safeIndex) {
      next = (safeIndex + 1) % filtered.length;
    }
    setCardIndex(next);
    setRevealed(false);
    setSelfDraft('');
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Saved Revision</p>
            <h1 className="font-heading text-2xl font-semibold">Bookmarked Questions</h1>
            <p className="text-sm text-slate mt-1">
              Questions you bookmarked during mock interviews, saved with your answer and AI feedback.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {items.length > 0 && (
              <div className="inline-flex rounded border border-lightgrey bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPracticeMode(false)}
                  className={`px-3 py-1.5 rounded inline-flex items-center gap-1.5 ${
                    !practiceMode ? 'bg-softsage text-deepolive font-medium' : 'text-slate hover:text-charcoal'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  <span>Browse All</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPracticeMode(true);
                    setCardIndex(0);
                    setRevealed(false);
                    setSelfDraft('');
                  }}
                  className={`px-3 py-1.5 rounded inline-flex items-center gap-1.5 ${
                    practiceMode ? 'bg-softsage text-deepolive font-medium' : 'text-slate hover:text-charcoal'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Flashcard Practice</span>
                </button>
              </div>
            )}
            <div className="relative w-full sm:w-60">
              <Search className="h-4 w-4 text-slate absolute left-3 top-2.5" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCardIndex(0);
                  setRevealed(false);
                }}
                placeholder="Filter by role or topic..."
                className="w-full rounded border border-lightgrey bg-white pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-deepolive"
              />
            </div>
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
              Click Bookmark on any question during an interview or report to save it here for later revision.
            </p>
          </div>
        ) : practiceMode && currentCard ? (
          <div className="card-editorial p-6 space-y-5 max-w-3xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-lightgrey pb-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="bg-softsage text-deepolive px-2 py-0.5 rounded font-medium">{currentCard.job_role}</span>
                <span className="text-slate">{currentCard.category} · {currentCard.difficulty}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate">
                <span>
                  Card {safeIndex + 1} of {filtered.length}
                </span>
                <button
                  type="button"
                  onClick={handleShuffleCard}
                  disabled={filtered.length <= 1}
                  className="btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                  title="Pick a random flashcard"
                >
                  <Shuffle className="h-3 w-3" />
                  <span>Shuffle</span>
                </button>
              </div>
            </div>

            <h2 className="font-heading text-lg font-medium text-charcoal leading-snug">
              {currentCard.question_text}
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate mb-1.5">
                Self-Test Notes <span className="font-normal">(try outlining your answer before revealing)</span>
              </label>
              <textarea
                rows={4}
                value={selfDraft}
                onChange={(e) => setSelfDraft(e.target.value)}
                placeholder="Write key bullet points or trade-offs you would cover..."
                className="w-full rounded border border-lightgrey bg-warmwhite px-3 py-2 text-sm focus:outline-none focus:border-deepolive"
              />
            </div>

            {revealed && (
              <div className="space-y-3 pt-1">
                {currentCard.answer_text && (
                  <div className="text-xs bg-warmwhite border border-lightgrey rounded p-3.5 space-y-1">
                    <span className="font-semibold text-charcoal">Your Past Answer:</span>
                    <p className="text-slate leading-relaxed whitespace-pre-wrap">{currentCard.answer_text}</p>
                  </div>
                )}
                {currentCard.feedback && (
                  <div className="text-xs bg-softsage/40 border border-mutedlime/40 rounded p-3.5 space-y-1">
                    <span className="font-semibold text-deepolive">Evaluator Feedback:</span>
                    <p className="text-charcoal leading-relaxed">{currentCard.feedback}</p>
                  </div>
                )}
                {!currentCard.answer_text && !currentCard.feedback && (
                  <p className="text-xs text-slate">No saved answer or feedback was recorded for this question.</p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-lightgrey">
              <button
                type="button"
                onClick={() => setRevealed((v) => !v)}
                className="btn-primary px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5"
              >
                {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{revealed ? 'Hide Answer & Feedback' : 'Reveal Answer & Feedback'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepCard(-1)}
                  className="btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepCard(1)}
                  className="btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate">
              <span>
                Showing {(safeBrowsePage - 1) * browsePageSize + 1}–{Math.min(safeBrowsePage * browsePageSize, filtered.length)} of{' '}
                {filtered.length} bookmark{filtered.length === 1 ? '' : 's'}
              </span>
              <div className="flex items-center gap-2">
                <span>Per page:</span>
                <select
                  value={browsePageSize}
                  onChange={(e) => {
                    setBrowsePageSize(Number(e.target.value));
                    setBrowsePage(1);
                  }}
                  className="rounded border border-lightgrey bg-white px-2 py-1 text-xs text-charcoal focus:outline-none focus:border-deepolive"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>
            </div>

            {paginatedBrowse.map((item) => (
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

            {browseTotalPages > 1 && (
              <div className="flex items-center justify-end gap-2 text-xs pt-2">
                <button
                  type="button"
                  disabled={safeBrowsePage <= 1}
                  onClick={() => setBrowsePage((p) => Math.max(1, p - 1))}
                  className="btn-secondary px-3 py-1 disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="font-medium text-charcoal">
                  Page {safeBrowsePage} of {browseTotalPages}
                </span>
                <button
                  type="button"
                  disabled={safeBrowsePage >= browseTotalPages}
                  onClick={() => setBrowsePage((p) => Math.min(browseTotalPages, p + 1))}
                  className="btn-secondary px-3 py-1 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
