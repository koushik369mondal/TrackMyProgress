import React from 'react';

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
  accentColor?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  hint,
  icon,
  accentColor = '#3B82F6',
}) => {
  return (
    <div className="bg-[#12161E] border border-[#1E2430] hover:border-[#2A3344] rounded-xl p-5 transition-colors duration-150">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#64748B]">{label}</p>
          <p className="mt-2 text-2xl font-semibold text-[#F1F3F9] tracking-tight tabular-nums">
            {value}
          </p>
        </div>
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center border shrink-0"
          style={{
            backgroundColor: `${accentColor}14`,
            borderColor: `${accentColor}30`,
            color: accentColor,
          }}
        >
          {icon}
        </div>
      </div>
      {hint && <p className="mt-2.5 text-[11px] text-[#64748B] truncate">{hint}</p>}
    </div>
  );
};
