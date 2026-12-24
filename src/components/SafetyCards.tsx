/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CheckCircle2, FileEdit, Lock, Pencil, ShieldAlert, XCircle } from 'lucide-react';
import { maskDisplayValue } from '../agent/piiRedactor';
import type { Translations } from '../i18n/translations';
import type { ApprovalField, ApprovalGate, DraftGate, HandoffGate } from '../types';

interface DraftCardProps {
  t: Translations;
  gate: DraftGate;
  onSaveDraft: (updatedFields: ApprovalField[]) => void;
}

export function DraftCard({ t, gate, onSaveDraft }: DraftCardProps) {
  const [draftFields, setDraftFields] = useState<ApprovalField[]>(gate.fields);

  const handleFieldChange = (id: string, value: string) => {
    setDraftFields((prev) =>
      prev.map((field) => {
        if (field.id !== id) return field;
        const { isMasked } = maskDisplayValue(field.label, value);
        return { ...field, value, masked: isMasked };
      })
    );
  };

  return (
    <section
      aria-label={t.draftTitle}
      className="mt-4 rounded-xl border p-4"
      style={{
        backgroundColor: 'var(--wm-elevated)',
        borderColor: 'var(--wm-border-strong)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--wm-border)' }}>
        <div className="flex items-center gap-2">
          <FileEdit size={16} style={{ color: 'var(--wm-accent)' }} aria-hidden="true" />
          <h3 className="text-sm font-bold" style={{ color: 'var(--wm-ink)' }}>
            {t.draftTitle}
          </h3>
        </div>
        <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--wm-muted)' }}>
          Tier {gate.riskTier} · {gate.status === 'saved' ? 'Saved' : 'Draft'}
        </span>
      </div>

      <p dir="auto" className="mt-2.5 text-xs leading-relaxed" style={{ color: 'var(--wm-muted)' }}>
        {t.tier3Reason}
      </p>

      <div className="mt-3 space-y-2.5">
        {draftFields.map((field) => (
          <div key={field.id} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-xs">
            <label htmlFor={`draft-${field.id}`} dir="auto" className="sm:w-2/5 font-bold" style={{ color: 'var(--wm-ink)' }}>
              {field.label}
            </label>
            <input
              id={`draft-${field.id}`}
              type="text"
              value={field.value}
              onChange={(e) => handleFieldChange(field.id, e.target.value)}
              placeholder="Enter local draft value"
              className="sm:w-3/5 rounded-md border px-2.5 py-1.5 text-xs"
              style={{
                backgroundColor: 'var(--wm-surface)',
                borderColor: 'var(--wm-border)',
                color: 'var(--wm-ink)',
              }}
            />
          </div>
        ))}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onSaveDraft(draftFields)}
          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
          style={{
            backgroundColor: 'var(--wm-accent)',
            color: 'var(--wm-accent-ink)',
          }}
        >
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>{t.saveFields}</span>
        </button>
        {gate.status === 'saved' && (
          <span role="status" className="text-xs font-bold" style={{ color: 'var(--wm-accent)' }}>
            {t.draftSavedNotice}
          </span>
        )}
      </div>
    </section>
  );
}

interface ApprovalCardProps {
  t: Translations;
  gate: ApprovalGate;
  onApprove: (updatedFields: ApprovalField[]) => void;
  onCancel: () => void;
}

export function ApprovalCard({ t, gate, onApprove, onCancel }: ApprovalCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftFields, setDraftFields] = useState<ApprovalField[]>(gate.fields);

  const handleFieldChange = (id: string, value: string) => {
    setDraftFields((prev) =>
      prev.map((field) => {
        if (field.id !== id) return field;
        const { isMasked } = maskDisplayValue(field.label, value);
        return { ...field, value, masked: isMasked };
      })
    );
  };

  const handleSaveEdits = () => {
    setEditing(false);
  };

  const isPending = gate.status === 'pending';

  return (
    <section
      aria-label={t.approvalTitle}
      className="mt-4 rounded-xl border p-4"
      style={{
        backgroundColor: 'var(--wm-elevated)',
        borderColor: isPending ? 'var(--wm-high-ink)' : 'var(--wm-border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--wm-border)' }}>
        <div className="flex items-center gap-2">
          <ShieldAlert size={17} style={{ color: isPending ? 'var(--wm-high-ink)' : 'var(--wm-muted)' }} aria-hidden="true" />
          <h3 className="text-sm font-bold" style={{ color: 'var(--wm-ink)' }}>
            {t.approvalTitle}
          </h3>
        </div>
        <span
          className="font-mono text-[11px] font-bold"
          style={{ color: isPending ? 'var(--wm-high-ink)' : 'var(--wm-muted)' }}
        >
          Tier {gate.riskTier} · {gate.status === 'approved' ? 'Approved' : gate.status === 'cancelled' ? 'Cancelled' : 'Paused'}
        </span>
      </div>

      <p dir="auto" className="mt-2.5 text-xs leading-relaxed" style={{ color: 'var(--wm-muted)' }}>
        {t.tier4Reason}
      </p>

      {/* Fields table/list */}
      <dl className="mt-3 divide-y rounded-lg border" style={{ borderColor: 'var(--wm-border)', backgroundColor: 'var(--wm-surface)' }}>
        {draftFields.map((field) => {
          const displayLabel =
            field.label === 'Detected fee / surcharge' ? t.detectedFeeLabel : field.label;
          const display = editing
            ? field.value
            : field.value
              ? maskDisplayValue(field.label, field.value).maskedValue
              : '—';
          return (
            <div key={field.id} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 px-3 py-2.5 text-xs">
              <dt dir="auto" className="sm:w-2/5 font-bold" style={{ color: 'var(--wm-ink)' }}>
                {displayLabel}
              </dt>
              <dd className="sm:w-3/5">
                {editing && isPending ? (
                  <input
                    type="text"
                    value={field.value}
                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    aria-label={field.label}
                    placeholder="Enter value (stays local)"
                    className="w-full rounded-md border px-2.5 py-1.5 text-xs"
                    style={{
                      backgroundColor: 'var(--wm-elevated)',
                      borderColor: 'var(--wm-border)',
                      color: 'var(--wm-ink)',
                    }}
                  />
                ) : (
                  <span className="font-mono break-all" style={{ color: 'var(--wm-muted)' }}>
                    {display}
                    {field.masked ? ' (masked)' : ''}
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      {/* Controls or status outcome */}
      {isPending ? (
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onApprove(draftFields)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--wm-accent)',
              color: 'var(--wm-accent-ink)',
            }}
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>{t.approveAction}</span>
          </button>

          {editing ? (
            <button
              type="button"
              onClick={handleSaveEdits}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{
                borderColor: 'var(--wm-border-strong)',
                color: 'var(--wm-ink)',
              }}
            >
              <span>{t.saveFields}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{
                borderColor: 'var(--wm-border-strong)',
                color: 'var(--wm-ink)',
              }}
            >
              <Pencil size={13} aria-hidden="true" />
              <span>{t.editFields}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{
              borderColor: 'var(--wm-border)',
              color: 'var(--wm-muted)',
            }}
          >
            <XCircle size={13} aria-hidden="true" />
            <span>{t.cancel}</span>
          </button>
        </div>
      ) : (
        <p
          role="status"
          className="mt-3 text-xs font-bold"
          style={{
            color:
              gate.status === 'approved' ? 'var(--wm-accent)' : 'var(--wm-muted)',
          }}
        >
          {gate.status === 'approved' ? t.approvedNotice : t.cancelledNotice}
        </p>
      )}
    </section>
  );
}

interface HandoffBannerProps {
  t: Translations;
  gate: HandoffGate;
  onResume: () => void;
}

export function HandoffBanner({ t, gate, onResume }: HandoffBannerProps) {
  const isPending = gate.status === 'pending';

  return (
    <section
      aria-label={t.handoffTitle}
      className="mt-4 rounded-xl border p-4"
      style={{
        backgroundColor: 'var(--wm-elevated)',
        borderColor: isPending ? 'var(--wm-critical-ink)' : 'var(--wm-border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--wm-border)' }}>
        <div className="flex items-center gap-2">
          <Lock size={16} style={{ color: isPending ? 'var(--wm-critical-ink)' : 'var(--wm-muted)' }} aria-hidden="true" />
          <h3 className="text-sm font-bold" style={{ color: 'var(--wm-ink)' }}>
            {t.handoffTitle}
          </h3>
        </div>
        <span
          className="font-mono text-[11px] font-bold"
          style={{ color: isPending ? 'var(--wm-critical-ink)' : 'var(--wm-muted)' }}
        >
          Tier {gate.riskTier} · {gate.blockerType}
        </span>
      </div>

      <p dir="auto" className="mt-2.5 text-sm leading-relaxed" style={{ color: 'var(--wm-ink)' }}>
        {gate.instruction}
      </p>

      {isPending ? (
        <div className="mt-3.5">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--wm-accent)',
              color: 'var(--wm-accent-ink)',
            }}
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>{t.resumeAfterStep}</span>
          </button>
        </div>
      ) : (
        <p role="status" className="mt-3 text-xs font-bold" style={{ color: 'var(--wm-accent)' }}>
          {t.resumedNotice}
        </p>
      )}
    </section>
  );
}
