'use client';

import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const LABELS: Record<string, string> = {
  technical_accuracy: 'Accuracy',
  completeness: 'Completeness',
  clarity: 'Clarity',
  depth: 'Depth',
  relevance: 'Relevance',
};

interface CompPoint {
  key: string;
  dimension: string;
  score: number;
  compare?: number;
}

function CustomCompTooltip({
  active,
  payload,
  primaryLabel,
  compareLabel,
}: {
  active?: boolean;
  payload?: Array<{ payload: CompPoint }>;
  primaryLabel: string;
  compareLabel: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;
  const diff = p.compare !== undefined ? Number((p.compare - p.score).toFixed(2)) : null;

  return (
    <div className="bg-white border border-lightgrey rounded-lg shadow-md p-2.5 text-xs space-y-1 min-w-[165px]">
      <div className="font-semibold text-charcoal border-b border-lightgrey pb-1">{p.dimension}</div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-slate">{primaryLabel}</span>
        <span className="font-semibold text-deepolive">{p.score} / 5</span>
      </div>
      {p.compare !== undefined && (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate">{compareLabel}</span>
            <span className="font-semibold text-charcoal">{p.compare} / 5</span>
          </div>
          {diff !== null && (
            <div className="flex items-center justify-between gap-3 pt-0.5">
              <span className="text-slate">Delta</span>
              <span className={`font-semibold ${diff >= 0 ? 'text-deepolive' : 'text-red-700'}`}>
                {diff >= 0 ? `+${diff}` : diff}
              </span>
            </div>
          )}
        </>
      )}
      {p.compare === undefined && (
        <div className="text-[10px] text-slate">
          Headroom to 5.0: {(5 - p.score).toFixed(1)} pts
        </div>
      )}
    </div>
  );
}

export function CompetencyChart({
  data,
  primaryLabel = 'Score',
  compareData,
  compareLabel = 'Comparison',
}: {
  data: Record<string, number>;
  primaryLabel?: string;
  compareData?: Record<string, number> | null;
  compareLabel?: string;
}) {
  const [viewMode, setViewMode] = useState<'radar' | 'bars'>('radar');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const chartData = useMemo<CompPoint[]>(
    () =>
      Object.entries(data).map(([key, value]) => ({
        key,
        dimension: LABELS[key] ?? key,
        score: value,
        ...(compareData ? { compare: compareData[key] ?? 0 } : {}),
      })),
    [data, compareData],
  );

  const sortedBars = useMemo(
    () => [...chartData].sort((a, b) => b.score - a.score),
    [chartData],
  );

  const strongest = sortedBars[0];
  const weakest = sortedBars[sortedBars.length - 1];
  const activeHover = hoveredKey ? chartData.find((c) => c.key === hoveredKey) : null;

  return (
    <div className="space-y-3">
      {/* Header Controls + Strongest/Weakest Quick Signal */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {strongest && (
            <span className="bg-softsage text-deepolive px-2 py-0.5 rounded font-medium">
              Peak: {strongest.dimension} ({strongest.score})
            </span>
          )}
          {weakest && sortedBars.length > 1 && (
            <span className="bg-warmwhite border border-lightgrey text-charcoal px-2 py-0.5 rounded">
              Focus: {weakest.dimension} ({weakest.score})
            </span>
          )}
        </div>

        <div className="inline-flex rounded border border-lightgrey bg-warmwhite p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('radar')}
            className={`px-2 py-0.5 rounded transition-colors ${
              viewMode === 'radar' ? 'bg-white text-deepolive font-semibold shadow-2xs' : 'text-slate hover:text-charcoal'
            }`}
          >
            Radar
          </button>
          <button
            type="button"
            onClick={() => setViewMode('bars')}
            className={`px-2 py-0.5 rounded transition-colors ${
              viewMode === 'bars' ? 'bg-white text-deepolive font-semibold shadow-2xs' : 'text-slate hover:text-charcoal'
            }`}
          >
            Ranked Bars
          </button>
        </div>
      </div>

      {/* Interactive Chart Area with subtle hover zoom */}
      <div className="h-64 w-full transition-transform duration-200 hover:scale-[1.015]">
        <ResponsiveContainer width="100%" height="100%">
          {viewMode === 'radar' ? (
            <RadarChart data={chartData} outerRadius="72%">
              <PolarGrid stroke="#E7E9E4" />
              <PolarAngleAxis dataKey="dimension" tick={{ fill: '#292D2A', fontSize: 12 }} />
              <PolarRadiusAxis domain={[0, 5]} tickCount={6} tick={{ fill: '#737A73', fontSize: 10 }} />
              <Tooltip content={<CustomCompTooltip primaryLabel={primaryLabel} compareLabel={compareLabel} />} />
              <Radar
                name={primaryLabel}
                dataKey="score"
                stroke="#596B45"
                strokeWidth={2.2}
                fill="#B8C99A"
                fillOpacity={0.55}
                dot={{ r: 3, fill: '#596B45' }}
                activeDot={{ r: 5.5, fill: '#596B45', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
              {compareData && (
                <Radar
                  name={compareLabel}
                  dataKey="compare"
                  stroke="#292D2A"
                  strokeWidth={2}
                  fill="#737A73"
                  fillOpacity={0.2}
                  dot={{ r: 2.5, fill: '#292D2A' }}
                />
              )}
              {compareData && <Legend wrapperStyle={{ fontSize: '12px' }} />}
            </RadarChart>
          ) : (
            <BarChart data={sortedBars} layout="vertical" margin={{ top: 6, right: 18, left: 20, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E9E4" horizontal={false} />
              <XAxis type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fill: '#737A73', fontSize: 11 }} />
              <YAxis type="category" dataKey="dimension" tick={{ fill: '#292D2A', fontSize: 11 }} width={86} />
              <Tooltip content={<CustomCompTooltip primaryLabel={primaryLabel} compareLabel={compareLabel} />} />
              <Bar dataKey="score" name={primaryLabel} radius={[0, 4, 4, 0]} barSize={compareData ? 12 : 18}>
                {sortedBars.map((entry) => (
                  <Cell
                    key={entry.key}
                    fill={hoveredKey === entry.key ? '#485737' : '#596B45'}
                    fillOpacity={hoveredKey && hoveredKey !== entry.key ? 0.45 : 0.9}
                  />
                ))}
              </Bar>
              {compareData && (
                <Bar dataKey="compare" name={compareLabel} fill="#292D2A" fillOpacity={0.55} radius={[0, 4, 4, 0]} barSize={12} />
              )}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Interactive Dimension Hover Pills */}
      <div className="flex flex-wrap gap-1.5 pt-1">
        {chartData.map((dim) => (
          <button
            key={dim.key}
            type="button"
            onMouseEnter={() => setHoveredKey(dim.key)}
            onMouseLeave={() => setHoveredKey(null)}
            className={`text-[11px] px-2 py-0.5 rounded border transition-colors ${
              hoveredKey === dim.key
                ? 'bg-softsage border-deepolive text-deepolive font-semibold'
                : 'bg-warmwhite border-lightgrey text-slate hover:text-charcoal'
            }`}
          >
            {dim.dimension}: {dim.score}/5
          </button>
        ))}
        {activeHover && (
          <span className="text-[11px] text-deepolive ml-auto self-center">
            {activeHover.dimension} gap to 5.0: {(5 - activeHover.score).toFixed(1)}
          </span>
        )}
      </div>
    </div>
  );
}
