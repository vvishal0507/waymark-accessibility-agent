/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AppSettings, Session } from '../types';

const SESSIONS_KEY = 'waymark_sessions_v1';
const SETTINGS_KEY = 'waymark_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  model: 'gemini-3.5-flash-lite',
  language: 'en',
  theme: 'paper',
  speechRate: 1,
  readAloudEnabled: false,
};

export function loadSessions(): Session[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Session[];
  } catch {
    return [];
  }
}

export function saveSessions(sessions: Session[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, 50)));
  } catch {
    // Handle private mode or storage quota cleanly
  }
}

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      model: parsed.model === 'gemini-helium' ? 'gemini-helium' : 'gemini-3.5-flash-lite',
      language: parsed.language === 'ar' || parsed.language === 'ta' ? parsed.language : 'en',
      theme:
        parsed.theme === 'obsidian' || parsed.theme === 'high-contrast'
          ? parsed.theme
          : 'paper',
      speechRate:
        typeof parsed.speechRate === 'number' && parsed.speechRate >= 0.6 && parsed.speechRate <= 2
          ? parsed.speechRate
          : 1,
      readAloudEnabled: Boolean(parsed.readAloudEnabled),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Handle storage quota cleanly
  }
}
