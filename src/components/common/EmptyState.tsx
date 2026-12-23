import React from 'react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  compact?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  compact = false,
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'py-8 px-4' : 'py-14 px-6'
      }`}
    >
      <div className="w-11 h-11 rounded-xl bg-[#171C26] border border-[#232B3A] flex items-center justify-center text-[#64748B] mb-3.5">
        {icon}
      </div>
      <h3 className="text-sm font-medium text-[#E2E8F0]">{title}</h3>
      <p className="mt-1 text-xs text-[#64748B] max-w-xs leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
