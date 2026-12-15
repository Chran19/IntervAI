'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { CompetencyChart } from '@/components/reports/CompetencyChart';
import { ScoreTrendChart } from '@/components/reports/ScoreTrendChart';
import { interviewApi } from '@/services/api';
import type { InterviewHistoryItem, InterviewReport } from '@/types';

const STATUS_FILTERS = ['all', 'completed', 'in_progress', 'abandoned'] as const;

export default function HistoryPage() {
  const [items, setItems] = useState<InterviewHistoryItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareReports, setCompareReports] = useState<[InterviewReport, InterviewReport] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    interviewApi
      .history()
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (compareIds.length !== 2) {
      setCompareReports(null);
      return;
    }
    Promise.all([interviewApi.report(compareIds[0]), interviewApi.report(compareIds[1])])
      .then(([r1, r2]) => setCompareReports([r1, r2]))
      .catch(() => setCompareReports(null));
  }, [compareIds]);

  function toggleCompare(id: number) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  const uniqueRoles = Array.from(new Set(items.map((i) => i.job_role))).sort();
  const trendItems = roleFilter === 'all' ? items : items.filter((i) => i.job_role === roleFilter);

  const filtered = items.filter((item) => {
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (roleFilter !== 'all' && item.job_role !== roleFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.job_role.toLowerCase().includes(q) ||
      item.interview_type.toLowerCase().includes(q)
    );
  });

  const compared = items.filter((i) => compareIds.includes(i.id));
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Progress</p>
            <h1 className="font-heading text-2xl font-semibold">Interview History</h1>
            <p className="text-sm text-slate mt-1">
              Track your trend over time or select two completed attempts to compare dimension scores.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-slate absolute left-3 top-2.5" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search role or type..."
              className="w-full rounded border border-lightgrey bg-white pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:border-deepolive"
            />
          </div>
        </header>

        {/* Score Progression Chart */}
        <section className="card-editorial p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-base font-semibold">Score Progression Across Attempts</h2>
            {uniqueRoles.length > 1 && (
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded border border-lightgrey bg-white px-2.5 py-1 text-xs text-charcoal focus:outline-none focus:border-deepolive"
              >
                <option value="all">All Roles</option>
                {uniqueRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            )}
          </div>
          <ScoreTrendChart items={trendItems} />
        </section>

        {/* Attempt Comparison */}
        {compared.length === 2 && (
          <section className="card-editorial p-6 bg-softsage/30 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold">Side-by-Side Comparison</h2>
              <button type="button" onClick={() => setCompareIds([])} className="text-xs text-slate hover:text-charcoal">
                Clear selection
              </button>
            </div>
            <div className="grid gap-5 md:grid-cols-2 items-start">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {compared.map((c, idx) => (
                    <div key={c.id} className="bg-white border border-lightgrey rounded p-3.5">
                      <div className="text-[11px] uppercase tracking-wider text-deepolive font-semibold">
                        Attempt {idx === 0 ? 'A' : 'B'} (#{c.id})
                      </div>
                      <div className="font-medium text-sm truncate">{c.job_role}</div>
                      <div className="text-xs text-slate">{c.interview_type} · {c.difficulty}</div>
                      <div className="text-lg font-semibold text-deepolive mt-1">{c.overall_score ?? '—'} / 5</div>
                    </div>
                  ))}
                </div>

                {compareReports && (
                  <div className="bg-white border border-lightgrey rounded p-3 text-xs space-y-1.5">
                    <div className="font-semibold text-charcoal pb-1 border-b border-lightgrey">Dimension Breakdown</div>
                    {Object.entries(compareReports[0].competency_data).map(([dim, scoreA]) => {
                      const scoreB = compareReports[1].competency_data[dim] ?? 0;
                      const diff = Number((scoreB - scoreA).toFixed(2));
                      return (
                        <div key={dim} className="flex items-center justify-between">
                          <span className="capitalize text-slate">{dim.replace('_', ' ')}</span>
                          <span className="font-medium text-charcoal">
                            {scoreA} vs {scoreB}{' '}
                            <span className={diff >= 0 ? 'text-deepolive' : 'text-red-700'}>
                              ({diff >= 0 ? `+${diff}` : diff})
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {compareReports && (
                <div className="bg-white border border-lightgrey rounded p-3">
                  <CompetencyChart
                    data={compareReports[0].competency_data}
                    primaryLabel={`Attempt A (#${compareReports[0].session_id})`}
                    compareData={compareReports[1].competency_data}
                    compareLabel={`Attempt B (#${compareReports[1].session_id})`}
                  />
                </div>
              )}
            </div>
          </section>
        )}

        {/* Filter Pills & Page Size */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded text-xs font-medium capitalize border transition-colors ${
                  statusFilter === st
                    ? 'bg-softsage text-deepolive border-mutedlime'
                    : 'bg-white text-slate border-lightgrey hover:text-charcoal'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate">
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded border border-lightgrey bg-white px-2 py-1 text-xs text-charcoal focus:outline-none focus:border-deepolive"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>

        <section className="card-editorial overflow-x-auto">
          {loading ? (
            <p className="p-6 text-sm text-slate">Loading history...</p>
          ) : filtered.length === 0 ? (
            <p className="p-6 text-sm text-slate">No matching interviews found.</p>
          ) : (
            <table className="w-full text-sm text-left min-w-[640px]">
              <thead className="bg-warmwhite border-b border-lightgrey text-xs text-slate">
                <tr>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lightgrey">
                {paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-warmwhite/60 transition-colors">
                    <td className="px-4 py-3 font-medium">{item.job_role}</td>
                    <td className="px-4 py-3 text-slate">{item.interview_type} · {item.difficulty}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded capitalize font-medium ${
                          item.status === 'completed'
                            ? 'bg-softsage text-deepolive'
                            : item.status === 'in_progress'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-warmwhite text-slate border border-lightgrey'
                        }`}
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium">{item.overall_score !== null ? `${item.overall_score}/5` : '—'}</td>
                    <td className="px-4 py-3 text-slate">{new Date(item.started_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-right space-x-3">
                      {item.status === 'completed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleCompare(item.id)}
                            className={`text-xs ${
                              compareIds.includes(item.id) ? 'text-deepolive font-semibold' : 'text-slate hover:text-charcoal'
                            }`}
                          >
                            {compareIds.includes(item.id) ? 'Selected' : 'Compare'}
                          </button>
                          <Link href={`/reports/${item.id}`} className="text-xs text-deepolive font-medium hover:underline">
                            View Report
                          </Link>
                        </>
                      )}
                      {item.status === 'in_progress' && (
                        <Link href={`/interview/${item.id}`} className="text-xs text-deepolive font-medium hover:underline">
                          Resume
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate">
            <span>
              Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of{' '}
              {filtered.length} interview{filtered.length === 1 ? '' : 's'}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-secondary px-3 py-1 disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="font-medium text-charcoal">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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
