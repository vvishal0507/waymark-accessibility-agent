/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { runWaymarkAgent } from './agent/orchestrator';
import { Composer } from './components/Composer';
import { MessageItem } from './components/MessageItem';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { WaymarkMark } from './components/WaymarkMark';
import { DEMO_FIXTURES, type DemoFixture } from './data/demoFixtures';
import { TRANSLATIONS } from './i18n/translations';
import type {
  AgentStatus,
  AppSettings,
  ApprovalField,
  Attachment,
  ExecutionTraceStep,
  Language,
  Message,
  Session,
} from './types';
import { speakText, stopSpeaking } from './utils/speech';
import { loadSessions, loadSettings, saveSessions, saveSettings } from './utils/storage';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function deriveSessionTitle(text: string, attachment?: Attachment): string {
  if (attachment?.name) {
    return attachment.name.slice(0, 42);
  }
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 42 ? `${clean.slice(0, 42)}…` : clean || 'New Task';
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [sessions, setSessions] = useState<Session[]>(() => loadSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [status, setStatus] = useState<AgentStatus>('ready');
  const [liveTrace, setLiveTrace] = useState<ExecutionTraceStep[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [composerSeed, setComposerSeed] = useState<string | undefined>(undefined);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const t = TRANSLATIONS[settings.language];
  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;
  const isBusy = status === 'planning' || status === 'running-tool';

  // Sync theme, lang, and RTL dir directly onto <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    root.setAttribute('lang', settings.language);
    root.setAttribute('dir', settings.language === 'ar' ? 'rtl' : 'ltr');
    saveSettings(settings);
  }, [settings]);

  // Persist sessions in localStorage
  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  // Scroll smoothly when new messages or trace steps arrive
  useEffect(() => {
    if (activeSession?.messages.length || isBusy) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeSession?.messages.length, isBusy, liveTrace.length]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  // Abort any in-flight request and stop speech on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleReadAloud = useCallback(() => {
    setSettings((prev) => {
      const nextEnabled = !prev.readAloudEnabled;
      if (!nextEnabled) {
        stopSpeaking();
        setIsSpeaking(false);
      }
      return { ...prev, readAloudEnabled: nextEnabled };
    });
  }, []);

  const handleSpeak = useCallback(
    (text: string, overrideLang?: Language) => {
      if (!text.trim()) return;
      setIsSpeaking(true);
      const started = speakText(text, overrideLang ?? settings.language, settings.speechRate, () => {
        setIsSpeaking(false);
      });
      if (!started) {
        setIsSpeaking(false);
      }
    },
    [settings.language, settings.speechRate]
  );

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    stopSpeaking();
    setIsSpeaking(false);
    setStatus('ready');
  }, []);

  const handleNewTask = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeaking();
    setIsSpeaking(false);
    setLiveTrace([]);
    setActiveSessionId(null);
    setStatus('ready');
  }, []);

  const runTurn = useCallback(
    async (
      promptText: string,
      attachment?: Attachment,
      options?: { languageOverride?: Language; titleOverride?: string; fixtureId?: string; forceNewSession?: boolean }
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const effectiveLanguage = options?.languageOverride ?? settings.language;
      if (options?.languageOverride && options.languageOverride !== settings.language) {
        setSettings((prev) => ({ ...prev, language: options.languageOverride! }));
      }

      const targetSessionId =
        options?.forceNewSession || !activeSessionId ? makeId('ses') : activeSessionId;

      const userMessage: Message = {
        id: makeId('msg'),
        role: 'user',
        content: promptText,
        createdAt: Date.now(),
        attachment: attachment
          ? {
              name: attachment.name,
              kind: attachment.kind,
              pageCount: attachment.pageCount,
              sizeBytes: attachment.sizeBytes,
            }
          : undefined,
      };

      const existingHistory =
        !options?.forceNewSession && activeSession ? activeSession.messages : [];

      setSessions((prev) => {
        const exists = prev.some((s) => s.id === targetSessionId);
        if (!exists) {
          const newSession: Session = {
            id: targetSessionId,
            title: options?.titleOverride ?? deriveSessionTitle(promptText, attachment),
            createdAt: Date.now(),
            updatedAt: Date.now(),
            messages: [userMessage],
            fixtureId: options?.fixtureId,
          };
          return [newSession, ...prev];
        }
        return prev
          .map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  updatedAt: Date.now(),
                  messages: [...s.messages, userMessage],
                }
              : s
          )
          .sort((a, b) => b.updatedAt - a.updatedAt);
      });

      setActiveSessionId(targetSessionId);
      setLiveTrace([]);

      const result = await runWaymarkAgent({
        prompt: promptText,
        attachment,
        history: existingHistory,
        model: settings.model,
        language: effectiveLanguage,
        signal: controller.signal,
        onStatusChange: (nextStatus) => {
          if (abortRef.current === controller) {
            setStatus(nextStatus);
          }
        },
        onTraceUpdate: (steps) => {
          if (abortRef.current === controller) {
            setLiveTrace(steps);
          }
        },
      });

      if (abortRef.current !== controller) {
        return;
      }
      abortRef.current = null;
      setLiveTrace([]);

      // Attach retry context so Retry works cleanly even after success/error
      const assistantMessage: Message = {
        ...result.message,
        retryPrompt: result.message.retryPrompt ?? promptText,
        retryAttachment: result.message.retryAttachment ?? attachment,
      };

      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                updatedAt: Date.now(),
                messages: [...s.messages, assistantMessage],
              }
            : s
        )
      );

      // Auto-read aloud if global toggle is active
      if (settings.readAloudEnabled && assistantMessage.structured?.summary && !assistantMessage.error) {
        handleSpeak(assistantMessage.structured.summary, effectiveLanguage);
      }
    },
    [activeSession, activeSessionId, handleSpeak, settings.language, settings.model, settings.readAloudEnabled]
  );

  const handleRunFixture = useCallback(
    (fixture: DemoFixture) => {
      void runTurn(fixture.prompt, fixture.attachment, {
        titleOverride: t[fixture.titleKey],
        fixtureId: fixture.id,
        forceNewSession: true,
        languageOverride: fixture.recommendedLang,
      });
    },
    [runTurn, t]
  );

  const handleDeleteSession = useCallback(
    (id: string) => {
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSessionId === id) {
        setActiveSessionId(null);
        setStatus('ready');
      }
    },
    [activeSessionId]
  );

  const handleClearSessions = useCallback(() => {
    setSessions([]);
    setActiveSessionId(null);
    setStatus('ready');
  }, []);

  const handleSaveDraft = useCallback(
    (messageId: string, updatedFields: ApprovalField[]) => {
      if (!activeSessionId) return;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === messageId && m.draftGate
                    ? {
                        ...m,
                        draftGate: {
                          ...m.draftGate,
                          status: 'saved',
                          fields: updatedFields,
                        },
                      }
                    : m
                ),
              }
            : s
        )
      );
    },
    [activeSessionId]
  );

  const handleApproveGate = useCallback(
    (messageId: string, updatedFields: ApprovalField[]) => {
      if (!activeSessionId) return;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === messageId && m.approvalGate
                    ? {
                        ...m,
                        approvalGate: {
                          ...m.approvalGate,
                          status: 'approved',
                          fields: updatedFields,
                          approvedAt: Date.now(),
                        },
                      }
                    : m
                ),
              }
            : s
        )
      );
      setStatus('ready');
    },
    [activeSessionId]
  );

  const handleCancelGate = useCallback(
    (messageId: string) => {
      if (!activeSessionId) return;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === messageId && m.approvalGate
                    ? {
                        ...m,
                        approvalGate: {
                          ...m.approvalGate,
                          status: 'cancelled',
                        },
                      }
                    : m
                ),
              }
            : s
        )
      );
      setStatus('ready');
    },
    [activeSessionId]
  );

  const handleResumeHandoff = useCallback(
    (messageId: string) => {
      if (!activeSessionId) return;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === messageId && m.handoffGate
                    ? {
                        ...m,
                        handoffGate: {
                          ...m.handoffGate,
                          status: 'resumed',
                          resumedAt: Date.now(),
                        },
                      }
                    : m
                ),
              }
            : s
        )
      );
      setStatus('ready');
    },
    [activeSessionId]
  );

  const handleRetry = useCallback(
    (message: Message) => {
      if (!message.retryPrompt) return;
      void runTurn(message.retryPrompt, message.retryAttachment);
    },
    [runTurn]
  );

  const handleCopy = useCallback((text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
  }, []);

  const starterChips = [
    { label: t.starter1, fixture: DEMO_FIXTURES[0] },
    { label: t.starter2, fixture: DEMO_FIXTURES[1] },
    { label: t.starter3, fixture: DEMO_FIXTURES[2] },
  ];

  const headerTitle = activeSession ? activeSession.title : t.appName;

  return (
    <div className="flex h-dvh w-full overflow-hidden" style={{ backgroundColor: 'var(--wm-bg)', color: 'var(--wm-ink)' }}>
      {/* Accessible skip link */}
      <a href="#main-content" className="wm-skip-link">
        {t.skipToMain}
      </a>

      {/* Left sidebar */}
      <Sidebar
        t={t}
        sessions={sessions}
        activeSessionId={activeSessionId}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        isBusy={isBusy}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNewTask={handleNewTask}
        onRunFixture={handleRunFixture}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setStatus('ready');
        }}
        onDeleteSession={handleDeleteSession}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col h-dvh">
        <TopBar
          t={t}
          title={headerTitle}
          status={status}
          language={settings.language}
          theme={settings.theme}
          readAloudEnabled={settings.readAloudEnabled}
          isSpeaking={isSpeaking}
          sidebarCollapsed={sidebarCollapsed}
          onExpandSidebar={() => setSidebarCollapsed(false)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onLanguageChange={(language) => updateSettings({ language })}
          onThemeChange={(theme) => updateSettings({ theme })}
          onToggleReadAloud={handleToggleReadAloud}
        />

        <main id="main-content" className="flex min-h-0 flex-1 flex-col">
          {!activeSession || activeSession.messages.length === 0 ? (
            /* Centered ultra-clean empty state */
            <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 overflow-y-auto">
              <div className="w-full max-w-[720px] flex flex-col items-center text-center">
                <div
                  className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--wm-surface)',
                    borderColor: 'var(--wm-border)',
                    color: 'var(--wm-ink)',
                  }}
                >
                  <WaymarkMark size={26} />
                </div>

                <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-balance">
                  {t.emptyTagline}
                </h2>

                {/* 3 compact clickable starter chips */}
                <div className="mt-5 mb-7 flex flex-wrap items-center justify-center gap-2">
                  {starterChips.map((chip) => (
                    <button
                      key={chip.fixture.id}
                      type="button"
                      onClick={() => handleRunFixture(chip.fixture)}
                      className="rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: 'var(--wm-surface)',
                        borderColor: 'var(--wm-border)',
                        color: 'var(--wm-ink)',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = 'var(--wm-hover)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'var(--wm-surface)';
                      }}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                {/* Centered floating multiline composer */}
                <div className="w-full text-start">
                  <Composer
                    t={t}
                    language={settings.language}
                    isBusy={isBusy}
                    initialText={composerSeed}
                    onConsumeInitialText={() => setComposerSeed(undefined)}
                    onSend={(promptText, attachment) => void runTurn(promptText, attachment)}
                    onStop={handleStop}
                    centered
                  />
                </div>

                <p className="mt-4 text-xs" style={{ color: 'var(--wm-muted)' }}>
                  {t.footerNote}
                </p>
              </div>
            </div>
          ) : (
            /* Active conversation stream */
            <>
              <div
                role="log"
                aria-live="polite"
                aria-relevant="additions"
                className="flex-1 overflow-y-auto px-4 sm:px-6 py-6"
              >
                <div className="mx-auto max-w-[760px] space-y-8">
                  {activeSession.messages.map((message) => (
                    <MessageItem
                      key={message.id}
                      t={t}
                      message={message}
                      onCopy={handleCopy}
                      onReadAloud={(txt) => handleSpeak(txt)}
                      onRetry={handleRetry}
                      onSaveDraft={handleSaveDraft}
                      onApproveGate={handleApproveGate}
                      onCancelGate={handleCancelGate}
                      onResumeHandoff={handleResumeHandoff}
                    />
                  ))}

                  {/* Live agent step trace while running */}
                  {isBusy && (
                    <div className="flex items-start gap-3" aria-busy="true">
                      <div
                        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
                        style={{
                          backgroundColor: 'var(--wm-surface)',
                          borderColor: 'var(--wm-border)',
                          color: 'var(--wm-ink)',
                        }}
                        aria-hidden="true"
                      >
                        <Loader2 size={14} className="animate-spin" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                        <p className="text-sm font-bold" style={{ color: 'var(--wm-ink)' }}>
                          {status === 'running-tool' ? t.statusRunningTool : t.statusPlanning}…
                        </p>
                        {liveTrace.length > 0 && (
                          <ul className="space-y-1 text-xs" style={{ color: 'var(--wm-muted)' }}>
                            {liveTrace.map((step) => (
                              <li key={step.id} className="leading-relaxed">
                                <span className="font-bold" style={{ color: 'var(--wm-ink)' }}>
                                  {step.label}:
                                </span>{' '}
                                {step.detail}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}

                  <div ref={scrollEndRef} />
                </div>
              </div>

              {/* Sticky bottom composer */}
              <div
                className="shrink-0 px-4 sm:px-6 pt-2 pb-4"
                style={{ backgroundColor: 'var(--wm-bg)' }}
              >
                <Composer
                  t={t}
                  language={settings.language}
                  isBusy={isBusy}
                  initialText={composerSeed}
                  onConsumeInitialText={() => setComposerSeed(undefined)}
                  onSend={(promptText, attachment) => void runTurn(promptText, attachment)}
                  onStop={handleStop}
                />
                <p className="mt-2 text-center text-[11px]" style={{ color: 'var(--wm-muted)' }}>
                  {t.footerNote}
                </p>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Settings modal */}
      <SettingsModal
        open={settingsOpen}
        t={t}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onUpdate={updateSettings}
        onClearSessions={handleClearSessions}
      />
    </div>
  );
}
