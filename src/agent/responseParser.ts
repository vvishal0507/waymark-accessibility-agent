/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { BarrierSeverity, DetectedBarrier, RequiredField, StructuredOutput } from '../types';

function normalizeSeverity(raw: string): BarrierSeverity {
  const lower = raw.toLowerCase();
  if (lower.includes('critical') || lower.includes('حرج') || lower.includes('தீவிர')) {
    return 'Critical';
  }
  if (lower.includes('high') || lower.includes('عالي') || lower.includes('மிக')) {
    return 'High';
  }
  return 'Medium';
}

function stripMarkdownBold(text: string): string {
  return text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1').trim();
}

/**
 * Parses Waymark's screen-reader-first Markdown response into structured semantic sections
 * without ever using raw HTML injection.
 */
export function parseStructuredResponse(rawText: string): StructuredOutput {
  const cleaned = rawText.trim();
  if (!cleaned) {
    return {
      summary: '',
      barriers: [],
      fields: [],
      nextStep: '',
      rawText: '',
    };
  }

  // Split by ## headings (supports English, Arabic, Tamil equivalents)
  const headingRegex = /^##\s+(.+)$/gm;
  const sections: Array<{ heading: string; body: string }> = [];
  const matches = Array.from(cleaned.matchAll(headingRegex));

  if (matches.length === 0) {
    return {
      summary: stripMarkdownBold(cleaned),
      barriers: [],
      fields: [],
      nextStep: '',
      rawText: cleaned,
    };
  }

  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const start = (current.index ?? 0) + current[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
    sections.push({
      heading: current[1].trim().toLowerCase(),
      body: cleaned.slice(start, end).trim(),
    });
  }

  let summary = '';
  const barriers: DetectedBarrier[] = [];
  const fields: RequiredField[] = [];
  let nextStep = '';

  for (const section of sections) {
    const h = section.heading;
    if (
      h.includes('summary') ||
      h.includes('ملخص') ||
      h.includes('சுருக்கம்')
    ) {
      summary = stripMarkdownBold(section.body.replace(/\s+/g, ' '));
    } else if (
      h.includes('barrier') ||
      h.includes('عوائق') ||
      h.includes('حواجز') ||
      h.includes('தடை')
    ) {
      const lines = section.body.split('\n').map((l) => l.trim()).filter(Boolean);
      for (const line of lines) {
        const bullet = line.replace(/^[-*•]\s*/, '').replace(/^\d+[.)]\s*/, '');
        if (!bullet) continue;

        const severityMatch = bullet.match(/^\[(Critical|High|Medium|حرج|عالي|متوسط|தீவிரம்|உயர்|நடுத்தரம்)\]\s*(.*)$/i);
        const severity = severityMatch ? normalizeSeverity(severityMatch[1]) : 'Medium';
        const rest = severityMatch ? severityMatch[2] : bullet;

        const colonIdx = rest.indexOf(':');
        if (colonIdx > 0 && colonIdx < 80) {
          barriers.push({
            severity,
            title: stripMarkdownBold(rest.slice(0, colonIdx)),
            detail: stripMarkdownBold(rest.slice(colonIdx + 1)),
          });
        } else {
          barriers.push({
            severity,
            title: stripMarkdownBold(rest),
            detail: '',
          });
        }
      }
    } else if (
      h.includes('field') ||
      h.includes('action') ||
      h.includes('حقول') ||
      h.includes('புலங்கள்')
    ) {
      const lines = section.body.split('\n').map((l) => l.trim()).filter(Boolean);
      for (const line of lines) {
        const item = line.replace(/^\d+[.)]\s*/, '').replace(/^[-*•]\s*/, '');
        if (!item) continue;
        const colonIdx = item.indexOf(':');
        if (colonIdx > 0 && colonIdx < 90) {
          fields.push({
            label: stripMarkdownBold(item.slice(0, colonIdx)),
            value: stripMarkdownBold(item.slice(colonIdx + 1)),
          });
        } else {
          fields.push({
            label: stripMarkdownBold(item),
            value: '',
          });
        }
      }
    } else if (
      h.includes('next') ||
      h.includes('التالي') ||
      h.includes('அடுத்த')
    ) {
      nextStep = stripMarkdownBold(section.body.replace(/\s+/g, ' '));
    }
  }

  // Fallback if headings came back in unexpected language wording
  if (!summary && sections.length > 0) {
    summary = stripMarkdownBold(sections[0].body.replace(/\s+/g, ' '));
  }

  return {
    summary,
    barriers,
    fields,
    nextStep,
    rawText: cleaned,
  };
}
