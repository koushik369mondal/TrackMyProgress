import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import type { WeeklyDayStat } from '../../types/session';
import { formatDurationShort } from '../../utils/formatDuration';
import { EmptyState } from '../common/EmptyState';

interface WeeklyChartProps {
  data: WeeklyDayStat[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: WeeklyDayStat & { minutes: number } }>;
}

const WeeklyTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-[#171C26] border border-[#2A3344] rounded-lg px-3 py-2 shadow-xl">
      <div className="text-xs font-medium text-[#F1F3F9]">
        {item.fullLabel} {item.isToday ? '(Today)' : ''}
      </div>
      <div className="mt-1 flex items-center justify-between gap-4 text-xs">
        <span className="text-[#94A3B8]">Study time</span>
        <span className="font-mono tabular-nums text-blue-400 font-medium">
          {formatDurationShort(item.totalSeconds)}
        </span>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-4 text-[11px]">
        <span className="text-[#64748B]">Sessions</span>
        <span className="tabular-nums text-[#CBD5E1]">{item.sessionCount}</span>
      </div>
    </div>
  );
};

export const WeeklyChart: React.FC<WeeklyChartProps> = ({ data }) => {
  const totalWeekSeconds = data.reduce((acc, d) => acc + d.totalSeconds, 0);
  const chartData = data.map((d) => ({
    ...d,
    minutes: Math.round((d.totalSeconds / 60) * 10) / 10,
  }));

  const maxMinutes = Math.max(...chartData.map((d) => d.minutes), 0);
  const formatYAxis = (value: number) => {
    if (value === 0) return '0';
    if (maxMinutes >= 120) return `${(value / 60).toFixed(value % 60 === 0 ? 0 : 1)}h`;
    return `${Math.round(value)}m`;
  };

  return (
    <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-5 flex flex-col">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-[#F1F3F9]">Weekly Study Activity</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Current week (Mon–Sun, local time)
          </p>
        </div>
        <div className="text-right">
          <span className="text-xs font-mono tabular-nums text-[#CBD5E1] bg-[#171C26] border border-[#232B3A] px-2.5 py-1 rounded-lg">
            {formatDurationShort(totalWeekSeconds)} this week
          </span>
        </div>
      </div>

      {totalWeekSeconds === 0 ? (
        <div className="flex-1 flex items-center justify-center min-h-[240px]">
          <EmptyState
            compact
            icon={<BarChart3 className="w-5 h-5" />}
            title="No study time logged this week"
            description="Complete a study session to see your daily activity chart fill in."
          />
        </div>
      ) : (
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1B212C" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11 }}
                tickFormatter={formatYAxis}
                allowDecimals={false}
              />
              <Tooltip content={<WeeklyTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }} />
              <Bar dataKey="minutes" radius={[6, 6, 0, 0]} maxBarSize={44}>
                {chartData.map((entry) => (
                  <Cell
                    key={entry.date}
                    fill={
                      entry.isToday
                        ? '#3B82F6'
                        : entry.totalSeconds > 0
                        ? '#2A3F66'
                        : '#181D27'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
