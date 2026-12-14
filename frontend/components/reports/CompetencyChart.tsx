'use client';

import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

const LABELS: Record<string, string> = {
  technical_accuracy: 'Accuracy',
  completeness: 'Completeness',
  clarity: 'Clarity',
  depth: 'Depth',
  relevance: 'Relevance',
};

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
  const chartData = Object.entries(data).map(([key, value]) => ({
    dimension: LABELS[key] ?? key,
    score: value,
    ...(compareData ? { compare: compareData[key] ?? 0 } : {}),
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={chartData} outerRadius="70%">
          <PolarGrid stroke="#E7E9E4" />
          <PolarAngleAxis dataKey="dimension" tick={{ fill: '#292D2A', fontSize: 12 }} />
          <PolarRadiusAxis domain={[0, 5]} tickCount={6} tick={{ fill: '#737A73', fontSize: 10 }} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E7E9E4',
              borderRadius: '6px',
              fontSize: '12px',
            }}
          />
          <Radar name={primaryLabel} dataKey="score" stroke="#596B45" strokeWidth={2} fill="#B8C99A" fillOpacity={0.55} />
          {compareData && (
            <Radar
              name={compareLabel}
              dataKey="compare"
              stroke="#292D2A"
              strokeWidth={2}
              fill="#737A73"
              fillOpacity={0.2}
            />
          )}
          {compareData && <Legend wrapperStyle={{ fontSize: '12px' }} />}
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
