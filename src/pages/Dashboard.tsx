import React, { useCallback, useEffect, useState } from 'react';
import { BookMarked, CheckCircle2, Clock, Flame } from 'lucide-react';
import type { DashboardStatistics, Session } from '../types/session';
import type { Subject } from '../types/subject';
import { formatDurationShort, formatHoursDecimal } from '../utils/formatDuration';
import { StatCard } from '../components/dashboard/StatCard';
import { WeeklyChart } from '../components/dashboard/WeeklyChart';
import { SubjectDistribution } from '../components/dashboard/SubjectDistribution';
import { RecentSessions } from '../components/dashboard/RecentSessions';
import { SubjectList } from '../components/subjects/SubjectList';
import { Loading } from '../components/common/Loading';

interface DashboardProps {
  refreshToken: number;
  activeSubjects: Subject[];
  activeSessionSubjectId: number | null;
  onStartStudying: (subject: Subject) => void;
  onNavigateSubjects: () => void;
  onNavigateHistory: () => void;
  onSelectSession: (session: Session) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  refreshToken,
  activeSubjects,
  activeSessionSubjectId,
  onStartStudying,
  onNavigateSubjects,
  onNavigateHistory,
  onSelectSession,
}) => {
  const [stats, setStats] = useState<DashboardStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    try {
      setError(null);
      const res = await window.trackMyProgress.dashboard.getStatistics();
      if (res.success) {
        setStats(res.data);
      } else {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats, refreshToken]);

  if (loading) {
    return <Loading label="Loading dashboard analytics…" />;
  }

  if (error || !stats) {
    return (
      <div className="p-6 rounded-xl bg-rose-500/10 border border-rose-500/25 text-sm text-rose-300">
        {error ?? 'Unable to load dashboard statistics.'}
      </div>
    );
  }

  const weekTotalSeconds = stats.weeklyActivity.reduce((acc, d) => acc + d.totalSeconds, 0);

  return (
    <div className="space-y-6">
      {/* Summary KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Study Time"
          value={formatHoursDecimal(stats.totalStudySeconds)}
          hint={`${formatDurationShort(stats.totalStudySeconds)} logged overall`}
          icon={<Clock className="w-4 h-4" />}
          accentColor="#3B82F6"
        />
        <StatCard
          label="Today's Study Time"
          value={formatDurationShort(stats.todayStudySeconds)}
          hint={`${formatDurationShort(weekTotalSeconds)} logged this week`}
          icon={<Flame className="w-4 h-4" />}
          accentColor="#10B981"
        />
        <StatCard
          label="Completed Sessions"
          value={String(stats.completedSessions)}
          hint="Saved sessions in local SQLite"
          icon={<CheckCircle2 className="w-4 h-4" />}
          accentColor="#8B5CF6"
        />
        <StatCard
          label="Active Subjects"
          value={String(stats.activeSubjects)}
          hint={`${stats.totalSubjects} total including archived`}
          icon={<BookMarked className="w-4 h-4" />}
          accentColor="#F59E0B"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <WeeklyChart data={stats.weeklyActivity} />
        </div>
        <div>
          <SubjectDistribution
            data={stats.subjectDistribution}
            totalSeconds={stats.totalStudySeconds}
          />
        </div>
      </div>

      {/* Subject overview */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#F1F3F9]">Subject Overview</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Quickly launch a focused session for any active subject
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateSubjects}
            className="text-xs font-medium text-[#94A3B8] hover:text-[#F1F3F9] transition-colors cursor-pointer"
          >
            Manage subjects
          </button>
        </div>

        <SubjectList
          subjects={activeSubjects}
          activeSessionSubjectId={activeSessionSubjectId}
          compact
          onStartStudying={onStartStudying}
          onAddNew={onNavigateSubjects}
          emptyTitle="No active subjects"
          emptyDescription="Add or restore a subject to start tracking your study time."
        />
      </section>

      {/* Recent sessions */}
      <RecentSessions
        sessions={stats.recentSessions}
        onViewAll={onNavigateHistory}
        onSelectSession={onSelectSession}
      />
    </div>
  );
};
