/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Check, ChevronDown, ChevronRight, PauseCircle, AlertCircle } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import type { ExecutionTraceStep } from '../types';

interface ExecutionTraceProps {
  t: Translations;
  steps: ExecutionTraceStep[];
  toolCount: number;
  safetyLabel?: string;
  defaultOpen?: boolean;
}

export function ExecutionTrace({
  t,
  steps,
  toolCount,
  safetyLabel,
  defaultOpen = false,
}: ExecutionTraceProps) {
  const [open, setOpen] = useState(defaultOpen);

  if (steps.length === 0) return null;

  const summaryParts = [
    `${t.traceCompletedPrefix} ${steps.length} ${t.stepsWord}`,
    `${toolCount} ${t.toolsWord}`,
  ];
  if (safetyLabel) summaryParts.push(safetyLabel);

  return (
    <div className="mb-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--wm-surface)',
          borderColor: 'var(--wm-border)',
          color: 'var(--wm-muted)',
        }}
      >
        {open ? (
          <ChevronDown size={13} aria-hidden="true" />
        ) : (
          <ChevronRight size={13} aria-hidden="true" />
        )}
        <span className="tabular-nums">{summaryParts.join(' · ')}</span>
      </button>

      {open && (
        <ol
          aria-label="Agent execution trace"
          className="mt-2 space-y-2 rounded-xl border p-3.5"
          style={{
            backgroundColor: 'var(--wm-surface)',
            borderColor: 'var(--wm-border)',
          }}
        >
          {steps.map((step) => (
            <li key={step.id} className="flex items-start gap-2.5 text-xs">
              <span
                className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                style={{
                  color:
                    step.status === 'error'
                      ? 'var(--wm-critical-ink)'
                      : step.status === 'paused'
                        ? 'var(--wm-high-ink)'
                        : 'var(--wm-accent)',
                }}
              >
                {step.status === 'error' ? (
                  <AlertCircle size={13} aria-hidden="true" />
                ) : step.status === 'paused' ? (
                  <PauseCircle size={13} aria-hidden="true" />
                ) : (
                  <Check size={13} aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-bold" style={{ color: 'var(--wm-ink)' }}>
                    {step.label}
                  </span>
                  {typeof step.durationMs === 'number' && (
                    <span
                      className="font-mono text-[11px] tabular-nums"
                      style={{ color: 'var(--wm-muted)' }}
                    >
                      {step.durationMs}ms
                    </span>
                  )}
                </div>
                <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--wm-muted)' }}>
                  {step.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
