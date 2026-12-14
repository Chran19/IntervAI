'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { InterviewHistoryItem } from '@/types';

export function ScoreTrendChart({ items }: { items: InterviewHistoryItem[] }) {
  const completed = [...items]
    .filter((i) => i.status === 'completed' && i.overall_score !== null)
    .reverse()
    .map((item, idx) => ({
      attempt: `#${idx + 1}`,
      role: item.job_role,
      score: item.overall_score ?? 0,
      date: new Date(item.started_at).toLocaleDateString(),
    }));

  if (completed.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-slate border border-dashed border-lightgrey rounded">
        Complete at least one interview to see your score progression chart.
      </div>
    );
  }

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={completed} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#B8C99A" stopOpacity={0.65} />
              <stop offset="95%" stopColor="#B8C99A" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E7E9E4" />
          <XAxis dataKey="attempt" tick={{ fill: '#737A73', fontSize: 11 }} />
          <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fill: '#737A73', fontSize: 11 }} />
          <Tooltip
            formatter={(val: number) => [`${val} / 5`, 'Score']}
            labelFormatter={(_label, payload) => {
              const p = payload?.[0]?.payload;
              return p ? `${p.role} (${p.date})` : '';
            }}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E7E9E4',
              borderRadius: '6px',
              fontSize: '12px',
            }}
          />
          <Area
            type="monotone"
            dataKey="score"
            stroke="#596B45"
            strokeWidth={2}
            fill="url(#scoreGradient)"
            dot={{ r: 3.5, fill: '#596B45' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
