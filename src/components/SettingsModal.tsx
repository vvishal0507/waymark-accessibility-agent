/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { AgentModel, AppSettings, Language, Theme } from '../types';

interface SettingsModalProps {
  open: boolean;
  t: Translations;
  settings: AppSettings;
  onClose: () => void;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onClearSessions: () => void;
}

const MODELS: Array<{ value: AgentModel; label: string }> = [
  { value: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (Default)' },
  { value: 'gemini-helium', label: 'gemini-helium (Flash)' },
];

const LANGUAGES: Array<{ value: Language; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'ar', label: 'العربية (RTL)' },
  { value: 'ta', label: 'தமிழ்' },
];

const THEMES: Array<{ value: Theme; labelKey: 'themePaper' | 'themeObsidian' | 'themeHighContrast' }> = [
  { value: 'paper', labelKey: 'themePaper' },
  { value: 'obsidian', labelKey: 'themeObsidian' },
  { value: 'high-contrast', labelKey: 'themeHighContrast' },
];

export function SettingsModal({
  open,
  t,
  settings,
  onClose,
  onUpdate,
  onClearSessions,
}: SettingsModalProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/55"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className="relative z-10 w-full max-w-[440px] rounded-2xl border p-5"
        style={{
          backgroundColor: 'var(--wm-elevated)',
          borderColor: 'var(--wm-border)',
          color: 'var(--wm-ink)',
          boxShadow: 'var(--wm-shadow)',
        }}
      >
        <div className="flex items-center justify-between pb-3.5 border-b" style={{ borderColor: 'var(--wm-border)' }}>
          <h2 id="settings-modal-title" className="text-base font-bold">
            {t.settingsTitle}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md cursor-pointer"
            style={{ color: 'var(--wm-muted)' }}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-5 text-sm">
          {/* Model selector */}
          <div className="space-y-1.5">
            <label htmlFor="wm-model-select" className="block text-xs font-bold" style={{ color: 'var(--wm-muted)' }}>
              {t.modelLabel}
            </label>
            <select
              id="wm-model-select"
              value={settings.model}
              onChange={(e) => onUpdate({ model: e.target.value as AgentModel })}
              className="w-full rounded-lg border px-3 py-2 font-mono text-xs"
              style={{
                backgroundColor: 'var(--wm-bg)',
                borderColor: 'var(--wm-border)',
                color: 'var(--wm-ink)',
              }}
            >
              {MODELS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Language selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-bold" style={{ color: 'var(--wm-muted)' }}>
              {t.languageLabel}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {LANGUAGES.map((lang) => {
                const active = settings.language === lang.value;
                return (
                  <button
                    key={lang.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdate({ language: lang.value })}
                    className="rounded-lg border px-2 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: active ? 'var(--wm-accent)' : 'var(--wm-bg)',
                      borderColor: active ? 'var(--wm-accent)' : 'var(--wm-border)',
                      color: active ? 'var(--wm-accent-ink)' : 'var(--wm-ink)',
                    }}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-bold" style={{ color: 'var(--wm-muted)' }}>
              {t.themeLabel}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {THEMES.map((themeItem) => {
                const active = settings.theme === themeItem.value;
                return (
                  <button
                    key={themeItem.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdate({ theme: themeItem.value })}
                    className="rounded-lg border px-2 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: active ? 'var(--wm-accent)' : 'var(--wm-bg)',
                      borderColor: active ? 'var(--wm-accent)' : 'var(--wm-border)',
                      color: active ? 'var(--wm-accent-ink)' : 'var(--wm-ink)',
                    }}
                  >
                    {t[themeItem.labelKey]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Speech rate slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold" style={{ color: 'var(--wm-muted)' }}>
              <label htmlFor="wm-speech-rate">{t.speechRateLabel}</label>
              <span className="font-mono tabular-nums" style={{ color: 'var(--wm-ink)' }}>
                {settings.speechRate.toFixed(1)}×
              </span>
            </div>
            <input
              id="wm-speech-rate"
              type="range"
              min="0.6"
              max="2"
              step="0.1"
              value={settings.speechRate}
              onChange={(e) => onUpdate({ speechRate: Number(e.target.value) })}
              className="w-full accent-[var(--wm-accent)] cursor-pointer"
            />
          </div>

          {/* Clear local sessions */}
          <div className="pt-3 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--wm-border)' }}>
            <button
              type="button"
              onClick={() => {
                if (!confirmClear) {
                  setConfirmClear(true);
                  return;
                }
                onClearSessions();
                setConfirmClear(false);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{
                borderColor: confirmClear ? 'var(--wm-critical-ink)' : 'var(--wm-border)',
                color: confirmClear ? 'var(--wm-critical-ink)' : 'var(--wm-ink)',
                backgroundColor: confirmClear ? 'var(--wm-critical-bg)' : 'transparent',
              }}
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>{confirmClear ? t.clearSessionsConfirm : t.clearSessions}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{
                borderColor: 'var(--wm-border-strong)',
                color: 'var(--wm-ink)',
              }}
            >
              {t.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
