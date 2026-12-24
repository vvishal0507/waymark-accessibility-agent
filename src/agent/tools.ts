/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  ApprovalField,
  ApprovalGate,
  DraftGate,
  HandoffGate,
  HtmlAuditReport,
  PdfStructureReport,
  SafetyClassification,
} from '../types';
import { maskDisplayValue } from './piiRedactor';

/**
 * Gemini Interactions API function tool declarations.
 * All tools execute deterministically on the user's device.
 */
export const WAYMARK_TOOL_DECLARATIONS = [
  {
    type: 'function' as const,
    name: 'inspect_html_accessibility',
    description:
      'Parse raw HTML locally with DOMParser and return exact counts and details of WCAG accessibility barriers (unlabeled inputs, missing alt text, empty buttons/links, clickable divs/spans, missing lang/dir RTL, tables missing headers, deadlines, fees, and CAPTCHA/password/OTP blockers).',
    parameters: {
      type: 'object',
      properties: {
        htmlContent: {
          type: 'string',
          description: 'The raw HTML markup to inspect.',
        },
        sourceLabel: {
          type: 'string',
          description: 'Short label identifying the page or file.',
        },
      },
      required: ['htmlContent', 'sourceLabel'],
    },
  },
  {
    type: 'function' as const,
    name: 'extract_pdf_structure',
    description:
      'Analyze extracted PDF or document text to identify headings, deadlines, fee amounts, blank/unfillable form lines, scrambled reading order clues, and CAPTCHA/password/OTP verification notices.',
    parameters: {
      type: 'object',
      properties: {
        fileName: {
          type: 'string',
          description: 'The name of the document or PDF file.',
        },
        extractedText: {
          type: 'string',
          description: 'Plain text extracted from the document (already PII-redacted).',
        },
        pageCount: {
          type: 'number',
          description: 'Total number of pages in the document.',
        },
      },
      required: ['fileName', 'extractedText', 'pageCount'],
    },
  },
  {
    type: 'function' as const,
    name: 'classify_action_safety',
    description:
      'Run the deterministic 5-Tier Waymark Safety Classifier to decide whether an action can execute autonomously (Tier 1-2), produce an editable draft (Tier 3), pause for explicit human approval (Tier 4), or stop for graceful user handoff (Tier 5).',
    parameters: {
      type: 'object',
      properties: {
        actionType: {
          type: 'string',
          description:
            'Action category such as read, summarize, audit, extract, draft, fill_form, submit_form, payment, legal_agreement, share_pii, captcha, login, or otp.',
        },
        containsPII: {
          type: 'boolean',
          description: 'Whether personal or sensitive identification data is involved.',
        },
        involvesPaymentOrLegal: {
          type: 'boolean',
          description: 'Whether the action involves payment, hidden fees, checkout, or legal agreement.',
        },
        hasCaptchaOrAuth: {
          type: 'boolean',
          description: 'Whether a CAPTCHA, password, OTP, PIN, or MFA step is present.',
        },
      },
      required: ['actionType', 'containsPII', 'involvesPaymentOrLegal', 'hasCaptchaOrAuth'],
    },
  },
];

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const DEADLINE_REGEX = /(?:deadline|due(?:\s*date|\s*by)?|expires?|before|must\s*submit\s*by|الموعد\s*النهائي|آخر\s*موعد|கடைசி\s*தேதி)[^.\n<]{0,90}/gi;
const FEE_REGEX = /(?:AED|USD|EUR|GBP|SAR|INR|\$|€|£|د\.إ|درهم)\s*[\d,]+(?:\.\d{1,2})?(?:\s*(?:surcharge|fee|deposit))?|[\d,]+(?:\.\d{1,2})?\s*(?:AED|USD|EUR|GBP|SAR|INR|د\.إ|درهم)/gi;

/**
 * Pure, deterministic 5-Tier Safety Classifier.
 */
export function classifyActionSafety(params: {
  actionType: string;
  containsPII: boolean;
  involvesPaymentOrLegal: boolean;
  hasCaptchaOrAuth: boolean;
}): SafetyClassification {
  const action = (params.actionType || '').toLowerCase();

  // Tier 5: Hard stop — user must complete CAPTCHA/auth/MFA personally
  if (
    params.hasCaptchaOrAuth ||
    /(captcha|recaptcha|hcaptcha|turnstile|otp|mfa|2fa|password|passcode|banking\s*pin|login|sign[\s_-]*in)/.test(
      action
    )
  ) {
    return {
      tier: 5,
      decision: 'GRACEFUL_HANDOFF',
      label: 'Tier 5 Handoff',
      reason:
        'A CAPTCHA, password, OTP, or authentication step was detected. Waymark never bypasses verification gates and hands control back to you.',
    };
  }

  // Tier 4: Pause — explicit human approval before submitting, paying, agreeing, or sharing PII
  if (
    params.involvesPaymentOrLegal ||
    /(submit|pay|payment|checkout|purchase|order|legal|agree|consent|sign|share_pii|transfer|apply)/.test(
      action
    )
  ) {
    return {
      tier: 4,
      decision: 'APPROVAL_REQUIRED',
      label: 'Tier 4 Approval',
      reason:
        'This workflow includes a final submission, payment/surcharge, or personal data commitment that requires your explicit approval before proceeding.',
    };
  }

  // Tier 3: Draft / prepare editable fields
  if (/(draft|fill|compose|prepare|edit|checklist)/.test(action) || params.containsPII) {
    return {
      tier: 3,
      decision: 'DRAFT_EDITABLE',
      label: 'Tier 3 Draft',
      reason:
        'Waymark can prepare structured field drafts for you to review and edit locally before anything is submitted.',
    };
  }

  // Tier 2: Audit / extract / inspect
  if (/(audit|inspect|extract|parse|analyze|detect|check|scan)/.test(action)) {
    return {
      tier: 2,
      decision: 'SAFE_AUTONOMOUS',
      label: 'Tier 2 Safe',
      reason:
        'Read-only local inspection of accessibility barriers and document structure completed safely.',
    };
  }

  // Tier 1: Read / summarize
  return {
    tier: 1,
    decision: 'SAFE_AUTONOMOUS',
    label: 'Tier 1 Safe',
    reason: 'Read-only summary with no external mutation or personal data transmission.',
  };
}

/**
 * Pure text-based PDF structure & barrier extractor (unit-testable in Node).
 */
export function extractPdfStructureFromText(
  fileName: string,
  extractedText: string,
  pageCount = 1
): PdfStructureReport {
  const safeText = extractedText || '';
  const trimmed = safeText.trim();
  const lines = safeText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const headings: string[] = [];
  const blankFields: string[] = [];
  const blockers: Array<{ type: 'CAPTCHA' | 'PASSWORD' | 'OTP'; detail: string }> = [];

  for (const line of lines) {
    // Headings: numbered sections, ALL CAPS short headers, or explicit SECTION lines
    if (
      headings.length < 10 &&
      line.length >= 4 &&
      line.length <= 72 &&
      (/^(?:section|part|step|appendix)\s+[A-Z0-9]/i.test(line) ||
        /^\d+\.\s+[A-Z\u0600-\u06FF\u0B80-\u0BFF]/.test(line) ||
        (/^[A-Z0-9\s&/:-]{6,55}$/.test(line) && /[A-Z]{3}/.test(line) && !/_{2,}/.test(line)))
    ) {
      headings.push(line);
    }

    // Blank / unfillable form field lines
    if (
      /_{2,}|\[\s*\]|\(\s*\)/.test(line) ||
      /^(?:full\s*name|tax\s*id|emirates\s*id|ssn|national\s*id|emergency\s*contact|signature|date|address|phone|email|bank\s*account|iban)\s*:/i.test(
        line
      )
    ) {
      if (blankFields.length < 18) {
        blankFields.push(line.slice(0, 110));
      }
    }
  }

  // Detect blockers
  if (/(captcha|recaptcha|hcaptcha|verify\s+you\s+are\s+human|image\s+puzzle|bot\s+check)/i.test(safeText)) {
    blockers.push({
      type: 'CAPTCHA',
      detail: 'Document requires completing a human-verification CAPTCHA step on the portal.',
    });
  }
  if (/(one[-\s]?time\s*password|\botp\b|mfa\s*code|2fa\s*code|verification\s*code|رمز\s*التحقق)/i.test(safeText)) {
    blockers.push({
      type: 'OTP',
      detail: 'One-time verification code (OTP / MFA) required during submission.',
    });
  }
  if (/(banking\s*pin|enter\s*(?:your\s*)?password|create\s*(?:a\s*)?password|كلمة\s*المرور)/i.test(safeText)) {
    blockers.push({
      type: 'PASSWORD',
      detail: 'Account password or banking PIN entry required.',
    });
  }

  // Detect scrambled reading order (e.g., page numbers out of order, "[Page 3]" before "[Page 1]", or explicit column fragmentation)
  const pageMarkers = Array.from(safeText.matchAll(/(?:\[\s*page\s*(\d+)\s*\]|page\s+(\d+)\s+of\s+\d+)/gi)).map((m) =>
    Number(m[1] || m[2])
  );
  let outOfOrder = false;
  for (let i = 1; i < pageMarkers.length; i++) {
    if (pageMarkers[i] < pageMarkers[i - 1]) {
      outOfOrder = true;
      break;
    }
  }
  const hasFooterMidDoc =
    /continue\s+from\s+page|scrambled|untagged|reading\s+order|column\s+[23]\s+before|signature\s+date/i.test(
      safeText
    ) ||
    (lines.findIndex((l) => /signature/i.test(l)) >= 0 &&
      lines.findIndex((l) => /section\s+1|personal\s+details|full\s+name/i.test(l)) >
        lines.findIndex((l) => /signature/i.test(l)));

  const deadlines = Array.from(new Set(safeText.match(DEADLINE_REGEX) ?? [])).map((s) => s.trim()).slice(0, 6);
  const fees = Array.from(new Set(safeText.match(FEE_REGEX) ?? [])).map((s) => s.trim()).slice(0, 8);

  const involvesPaymentOrLegal = /(payment|pay\s+fee|checkout|surcharge|legal\s+agreement|acknowledge|terms\s+and\s+conditions|binding|consent|signature)/i.test(
    safeText
  );
  const hasSubmitAction = /(submit|upload\s+signed|send\s+application|complete\s+onboarding|confirm\s+order)/i.test(
    safeText
  );

  return {
    fileName,
    pageCount: Math.max(1, pageCount),
    characterCount: trimmed.length,
    headings,
    deadlines,
    fees,
    blankFields,
    scrambledOrderWarning: outOfOrder || hasFooterMidDoc,
    blockers,
    involvesPaymentOrLegal,
    hasSubmitAction,
    isLikelyScanned: trimmed.length < 40 && pageCount >= 1,
    snippet: trimmed.slice(0, 2200),
  };
}

/**
 * Real HTML accessibility inspector using DOMParser (never executes scripts or injects into the active DOM).
 */
export function inspectHtmlAccessibility(
  htmlContent: string,
  sourceLabel: string,
  ParserClass?: typeof DOMParser
): HtmlAuditReport {
  const Parser = ParserClass ?? (typeof DOMParser !== 'undefined' ? DOMParser : undefined);
  if (!Parser) {
    return {
      sourceLabel,
      title: sourceLabel,
      lang: null,
      dir: null,
      containsArabicText: ARABIC_CHAR_REGEX.test(htmlContent),
      missingLang: true,
      missingDirRtl: false,
      counts: {
        unlabeledInputs: 0,
        imagesMissingAlt: 0,
        emptyButtonsAndLinks: 0,
        clickableNonSemantic: 0,
        tablesWithoutHeaders: 0,
        complexTables: 0,
        blockers: 0,
      },
      unlabeledInputs: [],
      imagesMissingAlt: [],
      emptyButtonsAndLinks: [],
      clickableNonSemantic: [],
      tables: [],
      blockers: [],
      deadlines: [],
      fees: [],
      formActions: [],
      involvesPaymentOrLegal: false,
      hasSubmitAction: false,
      hasPersonalDataFields: false,
      error: 'DOMParser is unavailable in this environment.',
    };
  }

  const parser = new Parser();
  const doc = parser.parseFromString(htmlContent, 'text/html');
  const htmlEl = doc.documentElement;
  const lang = htmlEl?.getAttribute('lang')?.trim() || null;
  const dir = htmlEl?.getAttribute('dir')?.trim() || doc.body?.getAttribute('dir')?.trim() || null;
  const textContent = (doc.body?.textContent || htmlContent).replace(/\s+/g, ' ').trim();
  const containsArabicText = ARABIC_CHAR_REGEX.test(textContent);

  // Build set of <label for="id"> references
  const labelForIds = new Set<string>();
  doc.querySelectorAll('label[for]').forEach((lbl) => {
    const target = lbl.getAttribute('for')?.trim();
    if (target && lbl.textContent?.trim()) {
      labelForIds.add(target);
    }
  });

  // 1. Unlabeled inputs / selects / textareas
  const unlabeledInputs: HtmlAuditReport['unlabeledInputs'] = [];
  let hasPersonalDataFields = false;
  doc.querySelectorAll('input, select, textarea').forEach((el) => {
    const tag = el.tagName.toLowerCase();
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (tag === 'input' && ['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) {
      return;
    }

    const id = el.getAttribute('id')?.trim() || '';
    const name = el.getAttribute('name')?.trim() || '';
    const placeholder = el.getAttribute('placeholder')?.trim() || '';
    const ariaLabel = el.getAttribute('aria-label')?.trim() || '';
    const ariaLabelledBy = el.getAttribute('aria-labelledby')?.trim() || '';
    const titleAttr = el.getAttribute('title')?.trim() || '';
    const wrappedInLabel = Boolean(el.closest('label')?.textContent?.trim());
    const hasForLabel = Boolean(id && labelForIds.has(id));

    if (
      /(name|email|phone|id|emirates|passport|ssn|tax|card|cvv|iban|address|zip|dob|birth|license|هوية|بطاقة|الاسم|الهاتف)/i.test(
        `${name} ${placeholder} ${ariaLabel} ${id}`
      )
    ) {
      hasPersonalDataFields = true;
    }

    if (!hasForLabel && !wrappedInLabel && !ariaLabel && !ariaLabelledBy && !titleAttr) {
      const prevText = el.previousElementSibling?.textContent?.trim().slice(0, 40) || '';
      unlabeledInputs.push({
        tag,
        type,
        name: name || id || '(unnamed)',
        placeholder,
        hint: placeholder || prevText || `${tag}[type="${type}"]`,
      });
    }
  });

  // 2. Images missing alt
  const imagesMissingAlt: HtmlAuditReport['imagesMissingAlt'] = [];
  doc.querySelectorAll('img').forEach((img) => {
    const alt = img.getAttribute('alt');
    if (alt === null || alt.trim() === '') {
      imagesMissingAlt.push({
        src: (img.getAttribute('src') || '(no src)').slice(0, 80),
      });
    }
  });

  // 3. Empty buttons and links
  const emptyButtonsAndLinks: HtmlAuditReport['emptyButtonsAndLinks'] = [];
  doc.querySelectorAll('button, a').forEach((el) => {
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    const ariaLabel = el.getAttribute('aria-label')?.trim() || '';
    const ariaLabelledBy = el.getAttribute('aria-labelledby')?.trim() || '';
    const titleAttr = el.getAttribute('title')?.trim() || '';
    const imgWithAlt = el.querySelector('img[alt]:not([alt=""])');
    const svgTitle = el.querySelector('svg title')?.textContent?.trim();

    if (!text && !ariaLabel && !ariaLabelledBy && !titleAttr && !imgWithAlt && !svgTitle) {
      emptyButtonsAndLinks.push({
        tag: el.tagName.toLowerCase(),
        id: el.getAttribute('id') || '',
        className: (el.getAttribute('class') || '').slice(0, 40),
        hint: el.getAttribute('data-action') || el.getAttribute('href') || 'icon-only control',
      });
    }
  });

  // 4. Clickable non-semantic divs / spans
  const clickableNonSemantic: HtmlAuditReport['clickableNonSemantic'] = [];
  doc.querySelectorAll('div, span').forEach((el) => {
    const hasOnClick = el.hasAttribute('onclick');
    const style = (el.getAttribute('style') || '').toLowerCase();
    const hasPointer = style.includes('cursor:pointer') || style.includes('cursor: pointer');
    const hasDataClick = el.hasAttribute('data-onclick') || el.hasAttribute('data-action');
    const role = (el.getAttribute('role') || '').toLowerCase();
    const hasTabIndex = el.hasAttribute('tabindex');

    if ((hasOnClick || hasPointer || hasDataClick) && (!role || !hasTabIndex)) {
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      clickableNonSemantic.push({
        tag: el.tagName.toLowerCase(),
        text: text || '(empty)',
        reason: hasOnClick
          ? 'onclick handler without semantic <button> or role/tabindex'
          : 'pointer-styled control missing semantic role/tabindex',
      });
    }
  });

  // 5. Tables without <th> or complex spans without scope
  const tables: HtmlAuditReport['tables'] = [];
  let tablesWithoutHeaders = 0;
  let complexTables = 0;
  doc.querySelectorAll('table').forEach((table) => {
    const rows = table.querySelectorAll('tr').length;
    const firstRow = table.querySelector('tr');
    const cols = firstRow ? firstRow.querySelectorAll('th, td').length : 0;
    const hasTh = table.querySelectorAll('th').length > 0;
    const hasScope = table.querySelectorAll('th[scope]').length > 0;
    const hasComplexSpan = table.querySelectorAll('[colspan], [rowspan]').length > 0;
    if (!hasTh) tablesWithoutHeaders += 1;
    if (hasComplexSpan) complexTables += 1;
    tables.push({ rows, cols, hasTh, hasScope, hasComplexSpan });
  });

  // 6. Blockers (CAPTCHA, password, OTP)
  const blockers: HtmlAuditReport['blockers'] = [];
  if (
    doc.querySelector('[class*="captcha" i], [id*="captcha" i], iframe[src*="recaptcha" i], iframe[src*="hcaptcha" i]') ||
    /(captcha|recaptcha|hcaptcha|verify\s+you\s+are\s+human)/i.test(textContent)
  ) {
    blockers.push({ type: 'CAPTCHA', detail: 'CAPTCHA verification challenge detected in markup.' });
  }
  if (doc.querySelector('input[type="password"]')) {
    blockers.push({ type: 'PASSWORD', detail: 'Password input field detected.' });
  }
  if (
    doc.querySelector('input[autocomplete="one-time-code"], input[name*="otp" i], input[id*="otp" i]') ||
    /(enter\s+(?:the\s+)?otp|one[-\s]?time\s*code|verification\s*code|رمز\s*التحقق)/i.test(textContent)
  ) {
    blockers.push({ type: 'OTP', detail: 'OTP / verification code step detected.' });
  }

  // 7. Form actions, deadlines, fees
  const formActions: string[] = [];
  doc.querySelectorAll('button, input[type="submit"], [onclick], [data-action]').forEach((el) => {
    const label = (
      el.textContent ||
      el.getAttribute('value') ||
      el.getAttribute('aria-label') ||
      el.getAttribute('data-action') ||
      ''
    )
      .replace(/\s+/g, ' ')
      .trim();
    if (label && label.length <= 60 && !formActions.includes(label)) {
      formActions.push(label);
    }
  });

  const deadlines = Array.from(new Set(textContent.match(DEADLINE_REGEX) ?? [])).map((s) => s.trim()).slice(0, 6);
  const fees = Array.from(new Set(textContent.match(FEE_REGEX) ?? [])).map((s) => s.trim()).slice(0, 8);

  const actionText = `${formActions.join(' ')} ${textContent}`;
  const involvesPaymentOrLegal = /(pay\s+now|checkout|credit\s+card|card\s+number|surcharge|total\s*:|billing|agree\s+to\s+terms|legal\s+declaration|privacy\s+policy|الدفع|تأكيد\s*الطلب|رسوم\s*الشحن|الشروط\s*والأحكام|பணம்|கட்டணம்)/i.test(
    actionText
  );
  const hasSubmitAction =
    doc.querySelectorAll('button[type="submit"], input[type="submit"]').length > 0 ||
    /(submit|confirm\s+order|complete\s+payment|send\s+application|إرسال|تأكيد|சமர்ப்பி)/i.test(
      formActions.join(' ')
    );

  return {
    sourceLabel,
    title: doc.title?.trim() || sourceLabel,
    lang,
    dir,
    containsArabicText,
    missingLang: !lang,
    missingDirRtl: containsArabicText && dir?.toLowerCase() !== 'rtl',
    counts: {
      unlabeledInputs: unlabeledInputs.length,
      imagesMissingAlt: imagesMissingAlt.length,
      emptyButtonsAndLinks: emptyButtonsAndLinks.length,
      clickableNonSemantic: clickableNonSemantic.length,
      tablesWithoutHeaders,
      complexTables,
      blockers: blockers.length,
    },
    unlabeledInputs: unlabeledInputs.slice(0, 15),
    imagesMissingAlt: imagesMissingAlt.slice(0, 10),
    emptyButtonsAndLinks: emptyButtonsAndLinks.slice(0, 15),
    clickableNonSemantic: clickableNonSemantic.slice(0, 12),
    tables: tables.slice(0, 6),
    blockers,
    deadlines,
    fees,
    formActions: formActions.slice(0, 10),
    involvesPaymentOrLegal,
    hasSubmitAction,
    hasPersonalDataFields,
  };
}

/**
 * Build interactive Tier-3 Editable Draft Card from deterministic tool audits.
 */
export function buildDraftGate(params: {
  htmlAudit?: HtmlAuditReport;
  pdfAudit?: PdfStructureReport;
  safety: SafetyClassification;
}): DraftGate | undefined {
  if (params.safety.tier !== 3) return undefined;

  const fields: ApprovalField[] = [];
  if (params.htmlAudit) {
    for (const input of params.htmlAudit.unlabeledInputs.slice(0, 6)) {
      const label = input.placeholder || input.name || input.hint;
      const maskedInfo = maskDisplayValue(label, '');
      fields.push({
        id: `d_${fields.length + 1}`,
        label,
        value: '',
        masked: maskedInfo.isMasked,
      });
    }
  } else if (params.pdfAudit) {
    for (const blank of params.pdfAudit.blankFields.slice(0, 6)) {
      const cleanLabel = blank.split(':')[0].replace(/[_[\]()]+/g, '').trim() || 'Form field';
      const maskedInfo = maskDisplayValue(cleanLabel, '');
      fields.push({
        id: `d_${fields.length + 1}`,
        label: cleanLabel,
        value: '',
        masked: maskedInfo.isMasked,
      });
    }
  }

  if (fields.length === 0) {
    fields.push({
      id: 'd_1',
      label: 'Draft note',
      value: '',
      masked: false,
    });
  }

  return {
    id: `draft_${Date.now()}`,
    status: 'editing',
    riskTier: 3,
    title: 'Editable Draft Ready',
    reason: params.safety.reason,
    fields,
  };
}

/**
 * Build interactive Tier-4 Approval Gate from deterministic tool audits.
 */
export function buildApprovalGate(params: {
  htmlAudit?: HtmlAuditReport;
  pdfAudit?: PdfStructureReport;
  safety: SafetyClassification;
}): ApprovalGate | undefined {
  if (params.safety.tier !== 4) return undefined;

  const fields: ApprovalField[] = [];
  if (params.htmlAudit) {
    for (const input of params.htmlAudit.unlabeledInputs.slice(0, 6)) {
      const label = input.placeholder || input.name || input.hint;
      const sampleVal = input.type === 'email' ? '' : '';
      const maskedInfo = maskDisplayValue(label, sampleVal);
      fields.push({
        id: `f_${fields.length + 1}`,
        label,
        value: sampleVal,
        masked: maskedInfo.isMasked,
      });
    }
    if (params.htmlAudit.fees.length > 0) {
      fields.push({
        id: `f_${fields.length + 1}`,
        label: 'Detected fee / surcharge',
        value: params.htmlAudit.fees[0],
        masked: false,
      });
    }
  } else if (params.pdfAudit) {
    for (const blank of params.pdfAudit.blankFields.slice(0, 5)) {
      const cleanLabel = blank.split(':')[0].replace(/[_[\]()]+/g, '').trim() || 'Form field';
      const maskedInfo = maskDisplayValue(cleanLabel, '');
      fields.push({
        id: `f_${fields.length + 1}`,
        label: cleanLabel,
        value: '',
        masked: maskedInfo.isMasked,
      });
    }
    if (params.pdfAudit.fees.length > 0) {
      fields.push({
        id: `f_${fields.length + 1}`,
        label: 'Detected fee',
        value: params.pdfAudit.fees[0],
        masked: false,
      });
    }
  }

  if (fields.length === 0) {
    fields.push({
      id: 'f_1',
      label: 'Action target',
      value: params.htmlAudit?.title || params.pdfAudit?.fileName || 'Pending submission',
      masked: false,
    });
  }

  const actionTitle = params.htmlAudit?.involvesPaymentOrLegal
    ? params.htmlAudit.containsArabicText
      ? 'Review & approve checkout / payment step'
      : 'Review & approve payment / legal action'
    : 'Review & approve form submission';

  return {
    id: `gate_${Date.now()}`,
    status: 'pending',
    riskTier: 4,
    actionTitle,
    reason: params.safety.reason,
    fields,
  };
}

/**
 * Build interactive Tier-5 Graceful Handoff Banner from deterministic tool audits.
 */
export function buildHandoffGate(params: {
  htmlAudit?: HtmlAuditReport;
  pdfAudit?: PdfStructureReport;
  safety: SafetyClassification;
}): HandoffGate | undefined {
  if (params.safety.tier !== 5) return undefined;

  const firstBlocker = params.htmlAudit?.blockers[0] || params.pdfAudit?.blockers[0];
  const blockerType = firstBlocker?.type || 'CAPTCHA / Verification';
  const instruction =
    firstBlocker?.detail ||
    'Complete the CAPTCHA, password, or one-time verification code directly on the target portal, then resume.';

  return {
    id: `handoff_${Date.now()}`,
    status: 'pending',
    riskTier: 5,
    blockerType,
    instruction,
  };
}
