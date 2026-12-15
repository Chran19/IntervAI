'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Brush,
  CartesianGrid,
  Line,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { InterviewHistoryItem } from '@/types';

type RangeWindow = 'all' | '10' | '5';

interface ChartPoint {
  id: number;
  attempt: string;
  role: string;
  type: string;
  difficulty: string;
  score: number;
  ema: number;
  delta: number | null;
  date: string;
}

function CustomScoreTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: ChartPoint }> }) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;
  return (
    <div className="bg-white border border-lightgrey rounded-lg shadow-md p-3 text-xs space-y-1.5 min-w-[190px]">
      <div className="flex items-center justify-between gap-3 border-b border-lightgrey pb-1">
        <span className="font-semibold text-charcoal">{p.attempt} · {p.role}</span>
        <span className="text-[10px] text-slate">{p.date}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-slate">Rubric Score</span>
        <span className="font-semibold text-deepolive">{p.score.toFixed(2)} / 5</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-slate">AI Trend (EMA)</span>
        <span className="font-medium text-charcoal">{p.ema.toFixed(2)} / 5</span>
      </div>
      {p.delta !== null && (
        <div className="flex items-center justify-between">
          <span className="text-slate">Vs Previous</span>
          <span className={`font-semibold ${p.delta >= 0 ? 'text-deepolive' : 'text-red-700'}`}>
            {p.delta >= 0 ? `+${p.delta.toFixed(2)}` : p.delta.toFixed(2)}
          </span>
        </div>
      )}
      <div className="text-[10px] text-slate pt-0.5">
        {p.type} · {p.difficulty} · Click point to open report
      </div>
    </div>
  );
}

export function ScoreTrendChart({ items }: { items: InterviewHistoryItem[] }) {
  const router = useRouter();
  const [rangeWindow, setRangeWindow] = useState<RangeWindow>('all');
  const [showEma, setShowEma] = useState(true);
  const [showTarget, setShowTarget] = useState(true);
  const [chartStyle, setChartStyle] = useState<'area' | 'line'>('area');

  const allCompleted = useMemo<ChartPoint[]>(() => {
    const ordered = [...items]
      .filter((i) => i.status === 'completed' && i.overall_score !== null)
      .reverse();

    const alpha = 0.45;
    let prevEma = 0;
    return ordered.map((item, idx) => {
      const score = Number((item.overall_score ?? 0).toFixed(2));
      const ema = idx === 0 ? score : Number((alpha * score + (1 - alpha) * prevEma).toFixed(2));
      prevEma = ema;
      const prevScore = idx > 0 ? ordered[idx - 1].overall_score ?? 0 : null;
      const delta = prevScore !== null ? Number((score - prevScore).toFixed(2)) : null;
      return {
        id: item.id,
        attempt: `#${idx + 1}`,
        role: item.job_role,
        type: item.interview_type,
        difficulty: item.difficulty,
        score,
        ema,
        delta,
        date: new Date(item.started_at).toLocaleDateString(),
      };
    });
  }, [items]);

  const visibleData = useMemo(() => {
    if (rangeWindow === '5') return allCompleted.slice(-5);
    if (rangeWindow === '10') return allCompleted.slice(-10);
    return allCompleted;
  }, [allCompleted, rangeWindow]);

  if (allCompleted.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-slate border border-dashed border-lightgrey rounded">
        Complete at least one interview to see your score progression chart.
      </div>
    );
  }

  const scores = visibleData.map((d) => d.score);
  const avgScore = (scores.reduce((s, v) => s + v, 0) / scores.length).toFixed(2);
  const bestScore = Math.max(...scores).toFixed(2);
  const latest = visibleData[visibleData.length - 1];

  return (
    <div className="space-y-3">
      {/* KPI Summary & Interactive Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-warmwhite border border-lightgrey px-2 py-0.5 rounded text-charcoal">
            Avg: <strong>{avgScore}/5</strong>
          </span>
          <span className="bg-warmwhite border border-lightgrey px-2 py-0.5 rounded text-charcoal">
            Best: <strong className="text-deepolive">{bestScore}/5</strong>
          </span>
          {latest?.delta !== null && (
            <span
              className={`px-2 py-0.5 rounded border font-medium ${
                latest.delta >= 0
                  ? 'bg-softsage/60 border-mutedlime text-deepolive'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              Latest {latest.delta >= 0 ? `+${latest.delta.toFixed(2)}` : latest.delta.toFixed(2)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Range / Zoom Window */}
          <div className="inline-flex rounded border border-lightgrey bg-warmwhite p-0.5">
            {(['5', '10', 'all'] as const).map((win) => (
              <button
                key={win}
                type="button"
                onClick={() => setRangeWindow(win)}
                className={`px-2 py-0.5 rounded transition-colors ${
                  rangeWindow === win ? 'bg-white text-deepolive font-semibold shadow-2xs' : 'text-slate hover:text-charcoal'
                }`}
              >
                {win === 'all' ? 'All' : `Last ${win}`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setChartStyle((s) => (s === 'area' ? 'line' : 'area'))}
            className="px-2 py-1 rounded border border-lightgrey bg-white text-slate hover:text-charcoal"
          >
            {chartStyle === 'area' ? 'Area' : 'Line'}
          </button>

          <button
            type="button"
            onClick={() => setShowEma((v) => !v)}
            className={`px-2 py-1 rounded border transition-colors ${
              showEma ? 'bg-softsage text-deepolive border-mutedlime font-medium' : 'bg-white text-slate border-lightgrey'
            }`}
          >
            EMA Trend
          </button>

          <button
            type="button"
            onClick={() => setShowTarget((v) => !v)}
            className={`px-2 py-1 rounded border transition-colors ${
              showTarget ? 'bg-softsage text-deepolive border-mutedlime font-medium' : 'bg-white text-slate border-lightgrey'
            }`}
          >
            Bar 4.0
          </button>
        </div>
      </div>

      {/* Interactive Chart Container with Hover Focus */}
      <div className="h-60 w-full transition-transform duration-200 hover:scale-[1.005]">
        <ResponsiveContainer width="100%" height="100%">
          {chartStyle === 'area' && !showEma ? (
            <AreaChart
              data={visibleData}
              margin={{ top: 10, right: 14, left: -16, bottom: 0 }}
              onClick={(state) => {
                const clickedId = (state as { activePayload?: Array<{ payload: ChartPoint }> })?.activePayload?.[0]?.payload?.id;
                if (clickedId) router.push(`/reports/${clickedId}`);
              }}
            >
              <defs>
                <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#B8C99A" stopOpacity={0.65} />
                  <stop offset="95%" stopColor="#B8C99A" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E9E4" />
              <XAxis dataKey="attempt" tick={{ fill: '#737A73', fontSize: 11 }} />
              <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fill: '#737A73', fontSize: 11 }} />
              <Tooltip content={<CustomScoreTooltip />} />
              {showTarget && (
                <ReferenceLine
                  y={4}
                  stroke="#596B45"
                  strokeDasharray="4 4"
                  label={{ value: 'Target 4.0', position: 'insideTopRight', fill: '#596B45', fontSize: 10 }}
                />
              )}
              <Area
                type="monotone"
                dataKey="score"
                stroke="#596B45"
                strokeWidth={2.2}
                fill="url(#scoreGradient)"
                dot={{ r: 3.5, fill: '#596B45', strokeWidth: 0 }}
                activeDot={{ r: 6.5, fill: '#596B45', stroke: '#FFFFFF', strokeWidth: 2, cursor: 'pointer' }}
              />
              {visibleData.length > 3 && (
                <Brush dataKey="attempt" height={18} stroke="#B8C99A" fill="#FAFAF7" travellerWidth={8} />
              )}
            </AreaChart>
          ) : (
            <ComposedChart
              data={visibleData}
              margin={{ top: 10, right: 14, left: -16, bottom: 0 }}
              onClick={(state) => {
                const clickedId = (state as { activePayload?: Array<{ payload: ChartPoint }> })?.activePayload?.[0]?.payload?.id;
                if (clickedId) router.push(`/reports/${clickedId}`);
              }}
            >
              <defs>
                <linearGradient id="scoreGradientComposed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#B8C99A" stopOpacity={0.6} />
                  <stop offset="95%" stopColor="#B8C99A" stopOpacity={0.04} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E9E4" />
              <XAxis dataKey="attempt" tick={{ fill: '#737A73', fontSize: 11 }} />
              <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fill: '#737A73', fontSize: 11 }} />
              <Tooltip content={<CustomScoreTooltip />} />
              {showTarget && (
                <ReferenceLine
                  y={4}
                  stroke="#596B45"
                  strokeDasharray="4 4"
                  label={{ value: 'Target 4.0', position: 'insideTopRight', fill: '#596B45', fontSize: 10 }}
                />
              )}
              {chartStyle === 'area' ? (
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#596B45"
                  strokeWidth={2.2}
                  fill="url(#scoreGradientComposed)"
                  dot={{ r: 3.5, fill: '#596B45' }}
                  activeDot={{ r: 6.5, fill: '#596B45', stroke: '#FFFFFF', strokeWidth: 2, cursor: 'pointer' }}
                />
              ) : (
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#596B45"
                  strokeWidth={2.2}
                  dot={{ r: 3.5, fill: '#596B45' }}
                  activeDot={{ r: 6.5, fill: '#596B45', stroke: '#FFFFFF', strokeWidth: 2, cursor: 'pointer' }}
                />
              )}
              {showEma && (
                <Line
                  type="monotone"
                  dataKey="ema"
                  stroke="#292D2A"
                  strokeWidth={1.6}
                  strokeDasharray="5 3"
                  dot={false}
                  activeDot={{ r: 4, fill: '#292D2A' }}
                />
              )}
              {visibleData.length > 3 && (
                <Brush dataKey="attempt" height={18} stroke="#B8C99A" fill="#FAFAF7" travellerWidth={8} />
              )}
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
