import type { Session } from '../types/session';

export interface HistorySummaryStats {
  totalSessions: number;
  totalSeconds: number;
  averageSeconds: number;
}

export function computeHistorySummary(sessions: Session[]): HistorySummaryStats {
  const totalSessions = sessions.length;
  const totalSeconds = sessions.reduce((acc, s) => acc + Math.max(0, s.duration_seconds), 0);
  const averageSeconds = totalSessions > 0 ? Math.round(totalSeconds / totalSessions) : 0;
  return {
    totalSessions,
    totalSeconds,
    averageSeconds,
  };
}

export function truncateText(text: string, maxLength = 64): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength).trimEnd()}…`;
}
