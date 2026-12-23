import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { PieChart as PieChartIcon } from 'lucide-react';
import type { SubjectDistributionStat } from '../../types/session';
import { formatDurationShort } from '../../utils/formatDuration';
import { EmptyState } from '../common/EmptyState';

interface SubjectDistributionProps {
  data: SubjectDistributionStat[];
  totalSeconds: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: SubjectDistributionStat }>;
}

const DistTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-[#171C26] border border-[#2A3344] rounded-lg px-3 py-2 shadow-xl">
      <div className="flex items-center gap-2 text-xs font-medium text-[#F1F3F9]">
        <span
          className="w-2.5 h-2.5 rounded-sm shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.name}</span>
      </div>
      <div className="mt-1 text-xs font-mono tabular-nums text-[#CBD5E1]">
        {formatDurationShort(item.totalSeconds)} ({item.percentage}%)
      </div>
      <div className="text-[11px] text-[#64748B]">
        {item.sessionCount} {item.sessionCount === 1 ? 'session' : 'sessions'}
      </div>
    </div>
  );
};

export const SubjectDistribution: React.FC<SubjectDistributionProps> = ({
  data,
  totalSeconds,
}) => {
  return (
    <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-5 flex flex-col">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-[#F1F3F9]">Subject Distribution</h2>
        <p className="text-xs text-[#64748B] mt-0.5">Total study time per subject</p>
      </div>

      {data.length === 0 || totalSeconds === 0 ? (
        <div className="flex-1 flex items-center justify-center min-h-[240px]">
          <EmptyState
            compact
            icon={<PieChartIcon className="w-5 h-5" />}
            title="No distribution data yet"
            description="Your study breakdown across subjects will appear once sessions are completed."
          />
        </div>
      ) : (
        <div className="flex flex-col flex-1 justify-between gap-4">
          <div className="relative h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="totalSeconds"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={78}
                  paddingAngle={2}
                  stroke="none"
                >
                  {data.map((entry) => (
                    <Cell key={entry.subjectId} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<DistTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-lg font-semibold text-[#F1F3F9] tabular-nums">
                {formatDurationShort(totalSeconds)}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-[#64748B]">Total</span>
            </div>
          </div>

          <div className="space-y-2 max-h-[120px] overflow-y-auto pr-1">
            {data.map((item) => (
              <div
                key={item.subjectId}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-[#CBD5E1] truncate">{item.name}</span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                  <span className="text-[#64748B]">{item.percentage}%</span>
                  <span className="text-[#E2E8F0] w-14 text-right">
                    {formatDurationShort(item.totalSeconds)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
