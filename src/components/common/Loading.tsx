import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingProps {
  label?: string;
}

export const Loading: React.FC<LoadingProps> = ({ label = 'Loading…' }) => {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-[#64748B]">
      <Loader2 className="w-5 h-5 animate-spin text-[#94A3B8]" />
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
};
