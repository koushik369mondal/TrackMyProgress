import React from 'react';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, RotateCcw, Search } from 'lucide-react';
import type { SessionFilters as SessionFiltersType } from '../../types/session';
import type { Subject } from '../../types/subject';

interface SessionFiltersProps {
  filters: SessionFiltersType;
  subjects: Subject[];
  onChange: (next: SessionFiltersType) => void;
  onReset: () => void;
}

export const SessionFilters: React.FC<SessionFiltersProps> = ({
  filters,
  subjects,
  onChange,
  onReset,
}) => {
  const hasActiveFilters = Boolean(
    filters.search ||
      filters.subjectId ||
      filters.dateFrom ||
      filters.dateTo ||
      filters.sortOrder === 'oldest'
  );

  return (
    <div className="bg-[#12161E] border border-[#1E2430] rounded-xl p-4">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* Search */}
        <div className="md:col-span-4 relative">
          <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search ?? ''}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search subjects, topics, or notes..."
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#0D1017] border border-[#222A38] focus:border-blue-500 focus:outline-none text-xs text-[#F1F3F9] placeholder-[#475569] transition-colors"
          />
        </div>

        {/* Subject filter */}
        <div className="md:col-span-2">
          <select
            value={filters.subjectId ?? ''}
            onChange={(e) =>
              onChange({
                ...filters,
                subjectId: e.target.value ? Number(e.target.value) : null,
              })
            }
            className="w-full h-9 px-3 rounded-lg bg-[#0D1017] border border-[#222A38] focus:border-blue-500 focus:outline-none text-xs text-[#E2E8F0] transition-colors cursor-pointer"
          >
            <option value="">All Subjects</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
                {subject.is_archived ? ' (Archived)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Date from */}
        <div className="md:col-span-2">
          <input
            type="date"
            aria-label="Filter from date"
            value={filters.dateFrom ?? ''}
            onChange={(e) => onChange({ ...filters, dateFrom: e.target.value })}
            className="w-full h-9 px-3 rounded-lg bg-[#0D1017] border border-[#222A38] focus:border-blue-500 focus:outline-none text-xs text-[#E2E8F0] transition-colors"
          />
        </div>

        {/* Date to */}
        <div className="md:col-span-2">
          <input
            type="date"
            aria-label="Filter to date"
            value={filters.dateTo ?? ''}
            onChange={(e) => onChange({ ...filters, dateTo: e.target.value })}
            className="w-full h-9 px-3 rounded-lg bg-[#0D1017] border border-[#222A38] focus:border-blue-500 focus:outline-none text-xs text-[#E2E8F0] transition-colors"
          />
        </div>

        {/* Sort + Reset */}
        <div className="md:col-span-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onChange({
                ...filters,
                sortOrder: filters.sortOrder === 'oldest' ? 'newest' : 'oldest',
              })
            }
            className="flex-1 h-9 px-3 rounded-lg bg-[#0D1017] border border-[#222A38] hover:border-[#333E52] text-xs text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {filters.sortOrder === 'oldest' ? (
              <>
                <ArrowUpNarrowWide className="w-3.5 h-3.5" />
                Oldest
              </>
            ) : (
              <>
                <ArrowDownWideNarrow className="w-3.5 h-3.5" />
                Newest
              </>
            )}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              title="Reset filters"
              className="h-9 w-9 shrink-0 rounded-lg bg-[#0D1017] border border-[#222A38] hover:border-[#333E52] text-[#64748B] hover:text-[#F1F3F9] flex items-center justify-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
