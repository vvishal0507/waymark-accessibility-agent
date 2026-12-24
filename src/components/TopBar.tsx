/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Menu, PanelLeftOpen, Volume2, VolumeX } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { AgentStatus, Language, Theme } from '../types';

interface TopBarProps {
  t: Translations;
  title: string;
  status: AgentStatus;
  language: Language;
  theme: Theme;
  readAloudEnabled: boolean;
  isSpeaking: boolean;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileMenu: () => void;
  onLanguageChange: (lang: Language) => void;
  onThemeChange: (theme: Theme) => void;
  onToggleReadAloud: () => void;
}

const LANGUAGES: Array<{ value: Language; label: string }> = [
  { value: 'en', label: 'EN' },
  { value: 'ar', label: 'AR' },
  { value: 'ta', label: 'TA' },
];

const THEMES: Array<{ value: Theme; labelKey: 'themePaper' | 'themeObsidian' | 'themeHighContrast'; short: string }> = [
  { value: 'paper', labelKey: 'themePaper', short: 'Paper' },
  { value: 'obsidian', labelKey: 'themeObsidian', short: 'Obsidian' },
  { value: 'high-contrast', labelKey: 'themeHighContrast', short: 'AAA' },
];

export function TopBar({
  t,
  title,
  status,
  language,
  theme,
  readAloudEnabled,
  isSpeaking,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
  onLanguageChange,
  onThemeChange,
  onToggleReadAloud,
}: TopBarProps) {
  const statusLabel =
    status === 'planning'
      ? t.statusPlanning
      : status === 'running-tool'
        ? t.statusRunningTool
        : status === 'awaiting-approval'
          ? t.statusAwaitingApproval
          : t.statusReady;

  return (
    <header
      className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b px-3 sm:px-5"
      style={{
        backgroundColor: 'var(--wm-bg)',
        borderColor: 'var(--wm-border)',
        color: 'var(--wm-ink)',
      }}
    >
      {/* Left: Drawer/Expand + Active Title + Subtle Status */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label={t.openSidebar}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md md:hidden cursor-pointer"
          style={{ color: 'var(--wm-ink)' }}
        >
          <Menu size={18} aria-hidden="true" />
        </button>

        {sidebarCollapsed && (
          <button
            type="button"
            onClick={onExpandSidebar}
            aria-label={t.openSidebar}
            className="hidden md:inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md cursor-pointer"
            style={{ color: 'var(--wm-muted)' }}
          >
            <PanelLeftOpen size={17} aria-hidden="true" />
          </button>
        )}

        <h1 className="truncate text-[14px] sm:text-[15px] font-bold tracking-tight whitespace-nowrap">
          {title}
        </h1>
        <span aria-hidden="true" className="hidden sm:inline text-xs" style={{ color: 'var(--wm-border-strong)' }}>
          ·
        </span>
        <span
          role="status"
          aria-live="polite"
          className="hidden sm:inline shrink-0 text-xs font-medium whitespace-nowrap"
          style={{
            color:
              status === 'awaiting-approval'
                ? 'var(--wm-high-ink)'
                : 'var(--wm-muted)',
          }}
        >
          {statusLabel}
        </span>
      </div>

      {/* Right: Compact Language, Theme, Read Aloud toggles */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Language segmented toggle */}
        <div
          role="group"
          aria-label={t.languageLabel}
          className="flex items-center rounded-md border p-0.5"
          style={{
            backgroundColor: 'var(--wm-surface)',
            borderColor: 'var(--wm-border)',
          }}
        >
          {LANGUAGES.map((item) => {
            const active = language === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => onLanguageChange(item.value)}
                className="rounded px-2 py-1 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--wm-elevated)' : 'transparent',
                  color: active ? 'var(--wm-ink)' : 'var(--wm-muted)',
                  border: active && theme === 'high-contrast' ? '1px solid var(--wm-accent)' : '1px solid transparent',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Theme segmented toggle */}
        <div
          role="group"
          aria-label={t.themeLabel}
          className="hidden sm:flex items-center rounded-md border p-0.5"
          style={{
            backgroundColor: 'var(--wm-surface)',
            borderColor: 'var(--wm-border)',
          }}
        >
          {THEMES.map((item) => {
            const active = theme === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                aria-label={t[item.labelKey]}
                onClick={() => onThemeChange(item.value)}
                className="rounded px-2 py-1 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--wm-elevated)' : 'transparent',
                  color: active ? 'var(--wm-ink)' : 'var(--wm-muted)',
                  border: active && theme === 'high-contrast' ? '1px solid var(--wm-accent)' : '1px solid transparent',
                }}
              >
                {item.short}
              </button>
            );
          })}
        </div>

        {/* Read Aloud toggle */}
        <button
          type="button"
          aria-pressed={readAloudEnabled}
          aria-label={isSpeaking ? t.stopReading : t.readAloud}
          onClick={onToggleReadAloud}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
          style={{
            backgroundColor: readAloudEnabled ? 'var(--wm-accent-soft)' : 'var(--wm-surface)',
            borderColor: readAloudEnabled ? 'var(--wm-accent)' : 'var(--wm-border)',
            color: readAloudEnabled ? 'var(--wm-ink)' : 'var(--wm-muted)',
          }}
        >
          {readAloudEnabled ? (
            <Volume2 size={14} aria-hidden="true" />
          ) : (
            <VolumeX size={14} aria-hidden="true" />
          )}
          <span className="hidden lg:inline">{isSpeaking ? t.stopReading : t.readAloud}</span>
        </button>
      </div>
    </header>
  );
}
