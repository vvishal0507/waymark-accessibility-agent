/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  FileText,
  Globe,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { DEMO_FIXTURES, type DemoFixture } from '../data/demoFixtures';
import type { Translations } from '../i18n/translations';
import type { Session } from '../types';
import { WaymarkMark } from './WaymarkMark';

interface SidebarProps {
  t: Translations;
  sessions: Session[];
  activeSessionId: string | null;
  collapsed: boolean;
  mobileOpen: boolean;
  isBusy: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNewTask: () => void;
  onRunFixture: (fixture: DemoFixture) => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  t,
  sessions,
  activeSessionId,
  collapsed,
  mobileOpen,
  isBusy,
  onToggleCollapse,
  onCloseMobile,
  onNewTask,
  onRunFixture,
  onSelectSession,
  onDeleteSession,
  onOpenSettings,
}: SidebarProps) {
  const [search, setSearch] = useState('');

  const filteredSessions = sessions.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return s.title.toLowerCase().includes(q);
  });

  const renderContent = (isMobileDrawer: boolean) => (
    <div
      className="flex h-full flex-col border-e"
      style={{
        backgroundColor: 'var(--wm-surface)',
        borderColor: 'var(--wm-border)',
        color: 'var(--wm-ink)',
      }}
    >
      {/* Brand row */}
      <div className="flex h-[52px] shrink-0 items-center justify-between px-4 border-b" style={{ borderColor: 'var(--wm-border)' }}>
        <div className="flex items-center gap-2.5 min-w-0">
          <WaymarkMark size={20} className="shrink-0" />
          <span className="text-[15px] font-bold tracking-tight whitespace-nowrap truncate">
            {t.appName}
          </span>
        </div>
        <button
          type="button"
          onClick={isMobileDrawer ? onCloseMobile : onToggleCollapse}
          aria-label={isMobileDrawer ? t.closeSidebar : t.collapseSidebar}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors hover:opacity-80 cursor-pointer"
          style={{ color: 'var(--wm-muted)' }}
        >
          {isMobileDrawer ? <X size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>

      {/* Primary action */}
      <div className="p-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewTask();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-bold transition-opacity hover:opacity-92 cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: 'var(--wm-accent)',
            color: 'var(--wm-accent-ink)',
          }}
        >
          <Plus size={16} aria-hidden="true" />
          <span>{t.newTask}</span>
        </button>
      </div>

      {/* Scrollable middle */}
      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-5">
        {/* Live Demo Fixtures */}
        <section aria-labelledby="sidebar-fixtures-heading">
          <h2
            id="sidebar-fixtures-heading"
            className="px-2 pb-1.5 text-xs font-bold"
            style={{ color: 'var(--wm-muted)' }}
          >
            {t.demoFixtures}
          </h2>
          <ul className="space-y-1">
            {DEMO_FIXTURES.map((fixture) => (
              <li key={fixture.id}>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    onRunFixture(fixture);
                    onCloseMobile();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-[13px] font-medium transition-colors hover:opacity-95 disabled:opacity-50 cursor-pointer"
                  style={{ color: 'var(--wm-ink)' }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--wm-hover)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {fixture.attachment.kind === 'pdf' ? (
                      <FileText size={15} className="shrink-0" style={{ color: 'var(--wm-muted)' }} aria-hidden="true" />
                    ) : (
                      <Globe size={15} className="shrink-0" style={{ color: 'var(--wm-muted)' }} aria-hidden="true" />
                    )}
                    <span className="truncate">{t[fixture.titleKey]}</span>
                  </span>
                  <span
                    className="shrink-0 font-mono text-[11px] font-medium"
                    style={{ color: 'var(--wm-muted)' }}
                  >
                    {fixture.badge}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Recent Sessions */}
        <section aria-labelledby="sidebar-sessions-heading">
          <h2
            id="sidebar-sessions-heading"
            className="px-2 pb-1.5 text-xs font-bold"
            style={{ color: 'var(--wm-muted)' }}
          >
            {t.recentSessions}
          </h2>

          {sessions.length > 0 && (
            <div className="relative mb-2 px-1">
              <Search
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3"
                style={{ color: 'var(--wm-muted)' }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchSessions}
                aria-label={t.searchSessions}
                className="w-full rounded-md border py-1.5 ps-7 pe-2.5 text-xs transition-colors"
                style={{
                  backgroundColor: 'var(--wm-elevated)',
                  borderColor: 'var(--wm-border)',
                  color: 'var(--wm-ink)',
                }}
              />
            </div>
          )}

          {filteredSessions.length === 0 ? (
            <p className="px-2 py-2 text-xs" style={{ color: 'var(--wm-muted)' }}>
              {sessions.length === 0 ? t.noSessions : t.noSearchMatches}
            </p>
          ) : (
            <ul className="space-y-0.5">
              {filteredSessions.map((session) => {
                const isActive = session.id === activeSessionId;
                return (
                  <li key={session.id} className="group flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSession(session.id);
                        onCloseMobile();
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className="flex-1 truncate rounded-lg px-2.5 py-2 text-start text-[13px] transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isActive ? 'var(--wm-hover)' : 'transparent',
                        color: 'var(--wm-ink)',
                        fontWeight: isActive ? 700 : 400,
                      }}
                    >
                      {session.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(session.id)}
                      aria-label={`${t.deleteSession}: ${session.title}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
                      style={{ color: 'var(--wm-muted)' }}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Footer settings button */}
      <div className="shrink-0 border-t p-3" style={{ borderColor: 'var(--wm-border)' }}>
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors cursor-pointer"
          style={{ color: 'var(--wm-ink)' }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--wm-hover)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
          }}
        >
          <Settings size={16} aria-hidden="true" style={{ color: 'var(--wm-muted)' }} />
          <span className="whitespace-nowrap">{t.settings}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        aria-label="Workspace navigation"
        className={`hidden md:block shrink-0 h-dvh transition-[width] duration-150 ${
          collapsed ? 'w-0 overflow-hidden' : 'w-[260px]'
        }`}
      >
        {!collapsed && renderContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <nav className="relative z-10 h-full w-[280px] max-w-[85vw]">
            {renderContent(true)}
          </nav>
        </div>
      )}
    </>
  );
}
