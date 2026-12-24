import React from 'react';
import { Sidebar, type NavPage } from './Sidebar';
import { Header } from './Header';
import type { Session } from '../../types/session';

interface MainLayoutProps {
  currentPage: NavPage;
  pageTitle: string;
  pageSubtitle?: string;
  onNavigate: (page: NavPage) => void;
  activeSession: Session | null;
  elapsedSeconds: number;
  appVersion: string;
  activityActive?: boolean;
  onQuickStart: () => void;
  children: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({
  currentPage,
  pageTitle,
  pageSubtitle,
  onNavigate,
  activeSession,
  elapsedSeconds,
  appVersion,
  activityActive = false,
  onQuickStart,
  children,
}) => {
  return (
    <div className="h-screen w-screen flex bg-[#0B0D12] text-[#F1F3F9] overflow-hidden">
      <Sidebar
        currentPage={currentPage}
        onNavigate={onNavigate}
        activeSession={activeSession}
        elapsedSeconds={elapsedSeconds}
        appVersion={appVersion}
        activityActive={activityActive}
      />

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <Header
          title={pageTitle}
          subtitle={pageSubtitle}
          activeSession={activeSession}
          elapsedSeconds={elapsedSeconds}
          onQuickStart={onQuickStart}
          onOpenTimer={() => onNavigate('timer')}
        />

        <main className="flex-1 overflow-y-auto px-7 py-6">
          <div className="max-w-[1320px] mx-auto w-full">{children}</div>
        </main>
      </div>
    </div>
  );
};
