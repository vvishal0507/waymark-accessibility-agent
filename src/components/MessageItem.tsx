/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  Globe,
  RotateCcw,
  Volume2,
  Code2,
  ShieldAlert,
  Info,
} from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { ApprovalField, BarrierSeverity, Message } from '../types';
import { ExecutionTrace } from './ExecutionTrace';
import { ApprovalCard, DraftCard, HandoffBanner } from './SafetyCards';
import { WaymarkMark } from './WaymarkMark';

interface MessageItemProps {
  t: Translations;
  message: Message;
  onCopy: (text: string) => void;
  onReadAloud: (text: string) => void;
  onRetry: (message: Message) => void;
  onSaveDraft: (messageId: string, fields: ApprovalField[]) => void;
  onApproveGate: (messageId: string, fields: ApprovalField[]) => void;
  onCancelGate: (messageId: string) => void;
  onResumeHandoff: (messageId: string) => void;
}

function SeverityTag({ severity }: { severity: BarrierSeverity }) {
  const styles =
    severity === 'Critical'
      ? {
          color: 'var(--wm-critical-ink)',
          backgroundColor: 'var(--wm-critical-bg)',
          borderColor: 'var(--wm-critical-ink)',
          Icon: ShieldAlert,
        }
      : severity === 'High'
        ? {
            color: 'var(--wm-high-ink)',
            backgroundColor: 'var(--wm-high-bg)',
            borderColor: 'var(--wm-high-ink)',
            Icon: AlertTriangle,
          }
        : {
            color: 'var(--wm-medium-ink)',
            backgroundColor: 'var(--wm-medium-bg)',
            borderColor: 'var(--wm-medium-ink)',
            Icon: Info,
          };

  const Icon = styles.Icon;
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold"
      style={{
        color: styles.color,
        backgroundColor: styles.backgroundColor,
        borderColor: styles.borderColor,
      }}
    >
      <Icon size={11} aria-hidden="true" />
      <span>{severity}</span>
    </span>
  );
}

function renderInlineCode(text: string) {
  if (!text.includes('`')) return text;
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          dir="ltr"
          className="rounded px-1 py-0.5 font-mono text-[0.88em]"
          style={{
            backgroundColor: 'var(--wm-surface)',
            color: 'var(--wm-ink)',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function stripBackticks(text: string): string {
  return text.replace(/`([^`]+)`/g, '$1');
}

export function MessageItem({
  t,
  message,
  onCopy,
  onReadAloud,
  onRetry,
  onSaveDraft,
  onApproveGate,
  onCancelGate,
  onResumeHandoff,
}: MessageItemProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const triggerCopy = (text: string, key: string) => {
    onCopy(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  if (message.role === 'user') {
    return (
      <article className="flex justify-end" aria-label="Your request">
        <div
          className="max-w-[85%] sm:max-w-[72%] rounded-2xl border px-4 py-3 text-[14px] leading-relaxed"
          style={{
            backgroundColor: 'var(--wm-surface)',
            borderColor: 'var(--wm-border)',
            color: 'var(--wm-ink)',
          }}
        >
          {message.attachment && (
            <div
              className="mb-2 inline-flex max-w-full items-center gap-1.5 text-xs font-medium"
              style={{ color: 'var(--wm-muted)' }}
            >
              {message.attachment.kind === 'pdf' ? (
                <FileText size={13} className="shrink-0" aria-hidden="true" />
              ) : message.attachment.kind === 'url' ? (
                <Globe size={13} className="shrink-0" aria-hidden="true" />
              ) : (
                <Code2 size={13} className="shrink-0" aria-hidden="true" />
              )}
              <span className="truncate font-mono">{message.attachment.name}</span>
              {message.attachment.pageCount ? (
                <span className="tabular-nums">({message.attachment.pageCount}p)</span>
              ) : null}
            </div>
          )}
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
      </article>
    );
  }

  const structured = message.structured;
  const fullSpeechText = structured
    ? stripBackticks(
        [
          structured.summary,
          structured.barriers.length > 0
            ? `${t.barriersHeading}: ${structured.barriers.map((b) => `${b.severity}, ${b.title}. ${b.detail}`).join(' ')}`
            : '',
          structured.fields.length > 0
            ? `${t.fieldsHeading}: ${structured.fields.map((f) => `${f.label} ${f.value}`).join(', ')}`
            : '',
          structured.nextStep ? `${t.nextStepHeading}: ${structured.nextStep}` : '',
        ]
          .filter(Boolean)
          .join(' ')
      )
    : stripBackticks(message.content || message.error || '');

  return (
    <article className="flex items-start gap-3" aria-label="Waymark response">
      <div
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
        style={{
          backgroundColor: 'var(--wm-surface)',
          borderColor: 'var(--wm-border)',
          color: 'var(--wm-ink)',
        }}
        aria-hidden="true"
      >
        <WaymarkMark size={16} />
      </div>

      <div className="min-w-0 flex-1">
        {/* Collapsible execution trace */}
        {message.trace && message.trace.length > 0 && (
          <ExecutionTrace
            t={t}
            steps={message.trace}
            toolCount={message.toolCount ?? 0}
            safetyLabel={message.safetyLabel}
          />
        )}

        {/* Error state */}
        {message.error && (
          <div
            role="alert"
            className="rounded-xl border p-4 text-sm"
            style={{
              backgroundColor: 'var(--wm-critical-bg)',
              borderColor: 'var(--wm-critical-ink)',
              color: 'var(--wm-critical-ink)',
            }}
          >
            <p className="font-medium leading-relaxed">{message.error}</p>
            <button
              type="button"
              onClick={() => onRetry(message)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer"
              style={{
                borderColor: 'var(--wm-critical-ink)',
                color: 'var(--wm-critical-ink)',
                backgroundColor: 'transparent',
              }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{t.retry}</span>
            </button>
          </div>
        )}

        {/* Aborted state */}
        {message.aborted && !message.error && (
          <div
            className="flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm"
            style={{
              backgroundColor: 'var(--wm-surface)',
              borderColor: 'var(--wm-border)',
              color: 'var(--wm-muted)',
            }}
          >
            <span>{t.stoppedNotice}</span>
            <button
              type="button"
              onClick={() => onRetry(message)}
              className="inline-flex items-center gap-1.5 text-xs font-bold underline cursor-pointer"
              style={{ color: 'var(--wm-ink)' }}
            >
              <RotateCcw size={12} aria-hidden="true" />
              <span>{t.retry}</span>
            </button>
          </div>
        )}

        {/* Structured Semantic Output */}
        {structured && !message.error && !message.aborted && (
          <div className="space-y-5 text-[15px] leading-relaxed" style={{ color: 'var(--wm-ink)' }}>
            {/* Summary */}
            {structured.summary && (
              <section>
                <h2 className="mb-1.5 text-xs font-bold" style={{ color: 'var(--wm-muted)' }}>
                  {t.summaryHeading}
                </h2>
                <p className="max-w-[70ch]">{renderInlineCode(structured.summary)}</p>
              </section>
            )}

            {/* Detected Barriers */}
            {structured.barriers.length > 0 && (
              <section>
                <h2 className="mb-2 text-xs font-bold" style={{ color: 'var(--wm-muted)' }}>
                  {t.barriersHeading}
                </h2>
                <ul className="space-y-2">
                  {structured.barriers.map((barrier, idx) => (
                    <li
                      key={`${barrier.title}_${idx}`}
                      className="flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-2.5 pb-2 border-b last:border-b-0"
                      style={{ borderColor: 'var(--wm-border)' }}
                    >
                      <SeverityTag severity={barrier.severity} />
                      <div className="min-w-0 text-[14px]">
                        <span className="font-bold">{renderInlineCode(barrier.title)}</span>
                        {barrier.detail && (
                          <span style={{ color: 'var(--wm-muted)' }}>: {renderInlineCode(barrier.detail)}</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Required Form Fields / Actions */}
            {structured.fields.length > 0 && (
              <section>
                <h2 className="mb-2 text-xs font-bold" style={{ color: 'var(--wm-muted)' }}>
                  {t.fieldsHeading}
                </h2>
                <ol className="divide-y rounded-xl border" style={{ borderColor: 'var(--wm-border)', backgroundColor: 'var(--wm-elevated)' }}>
                  {structured.fields.map((field, idx) => {
                    const copyVal = stripBackticks(
                      field.value ? `${field.label}: ${field.value}` : field.label
                    );
                    const key = `field_${idx}`;
                    return (
                      <li key={key} className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-[14px]">
                        <div className="min-w-0 flex items-baseline gap-2.5">
                          <span
                            className="font-mono text-xs font-bold tabular-nums shrink-0"
                            style={{ color: 'var(--wm-muted)' }}
                          >
                            {idx + 1}.
                          </span>
                          <div className="min-w-0">
                            <span className="font-bold">{renderInlineCode(field.label)}</span>
                            {field.value && (
                              <span style={{ color: 'var(--wm-muted)' }}> — {renderInlineCode(field.value)}</span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => triggerCopy(copyVal, key)}
                          aria-label={`${t.copy}: ${stripBackticks(field.label)}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md cursor-pointer"
                          style={{ color: 'var(--wm-muted)' }}
                        >
                          {copiedKey === key ? (
                            <Check size={13} aria-hidden="true" style={{ color: 'var(--wm-accent)' }} />
                          ) : (
                            <Copy size={13} aria-hidden="true" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {/* Next Safe Step */}
            {structured.nextStep && (
              <section>
                <h2 className="mb-1 text-xs font-bold" style={{ color: 'var(--wm-muted)' }}>
                  {t.nextStepHeading}
                </h2>
                <p className="font-medium max-w-[70ch]">{renderInlineCode(structured.nextStep)}</p>
              </section>
            )}
          </div>
        )}

        {/* Interactive Tier-3 Editable Draft Card */}
        {message.draftGate && (
          <DraftCard
            t={t}
            gate={message.draftGate}
            onSaveDraft={(fields) => onSaveDraft(message.id, fields)}
          />
        )}

        {/* Interactive Tier-4 Human Approval Card */}
        {message.approvalGate && (
          <ApprovalCard
            t={t}
            gate={message.approvalGate}
            onApprove={(fields) => onApproveGate(message.id, fields)}
            onCancel={() => onCancelGate(message.id)}
          />
        )}

        {/* Interactive Tier-5 Graceful Handoff Banner */}
        {message.handoffGate && (
          <HandoffBanner
            t={t}
            gate={message.handoffGate}
            onResume={() => onResumeHandoff(message.id)}
          />
        )}

        {/* Message action bar */}
        {!message.error && !message.aborted && (
          <div className="mt-3 flex items-center gap-1">
            <button
              type="button"
              onClick={() => triggerCopy(fullSpeechText, 'full')}
              className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors cursor-pointer"
              style={{ color: 'var(--wm-muted)' }}
            >
              {copiedKey === 'full' ? (
                <Check size={13} aria-hidden="true" style={{ color: 'var(--wm-accent)' }} />
              ) : (
                <Copy size={13} aria-hidden="true" />
              )}
              <span>{copiedKey === 'full' ? t.copied : t.copy}</span>
            </button>

            <button
              type="button"
              onClick={() => onReadAloud(fullSpeechText)}
              className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors cursor-pointer"
              style={{ color: 'var(--wm-muted)' }}
            >
              <Volume2 size={13} aria-hidden="true" />
              <span>{t.readAloud}</span>
            </button>

            <button
              type="button"
              onClick={() => onRetry(message)}
              className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors cursor-pointer"
              style={{ color: 'var(--wm-muted)' }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{t.retry}</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
