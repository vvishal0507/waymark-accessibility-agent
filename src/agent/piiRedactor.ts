/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { RedactionResult } from '../types';

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (Number.isNaN(digit)) return false;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Stage 1: Deterministic local PII scrubber.
 * Runs entirely on the user's device before any prompt leaves the browser.
 */
export function redactPII(input: string): RedactionResult {
  let text = input;
  let cards = 0;
  let ids = 0;
  let secrets = 0;
  let otps = 0;
  const samples: Array<{ type: string; token: string }> = [];

  const record = (type: string, token: string) => {
    if (samples.length < 10) {
      samples.push({ type, token });
    }
  };

  // 1. Passwords / passcodes / banking PINs (contextual key-value)
  text = text.replace(
    /(\b(?:password|passwd|passcode|banking\s*pin|atm\s*pin|pin\s*code|secret\s*pin|كلمة\s*المرور|الرقم\s*السري|கடவுச்சொல்)\b\s*[:=]\s*)([^\s,;]+)/gi,
    (_match, prefix: string) => {
      secrets += 1;
      const token = `[REDACTED_SECRET_${secrets}]`;
      record('Secret', token);
      return `${prefix}${token}`;
    }
  );

  // 2. OTP / one-time verification codes (contextual key-value)
  text = text.replace(
    /(\b(?:otp|one[-\s]?time\s*(?:password|code)|verification\s*code|2fa\s*code|mfa\s*code|رمز\s*التحقق|ஒருமுறை\s*கடவுச்சொல்)\b\s*[:=#-]?\s*)(\d{4,8})\b/gi,
    (_match, prefix: string) => {
      otps += 1;
      const token = `[REDACTED_OTP_${otps}]`;
      record('OTP', token);
      return `${prefix}${token}`;
    }
  );

  // 3. Emirates ID: 784-YYYY-NNNNNNN-N
  text = text.replace(/\b784[-\s]?\d{4}[-\s]?\d{7}[-\s]?\d\b/g, () => {
    ids += 1;
    const token = `[REDACTED_ID_${ids}]`;
    record('Emirates ID', token);
    return token;
  });

  // 4. US SSN: NNN-NN-NNNN (avoid matching obvious dates or zeros)
  text = text.replace(/\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g, () => {
    ids += 1;
    const token = `[REDACTED_ID_${ids}]`;
    record('SSN', token);
    return token;
  });

  // 5. Tax ID / National ID / Passport contextual values
  text = text.replace(
    /(\b(?:tax\s*id|tin|national\s*id|emirates\s*id|aadhaar|aadhar|ssn|passport(?:\s*(?:no|number))?|iban)\b\s*[:=#]\s*)([A-Z0-9][A-Z0-9\s-]{4,26}[A-Z0-9])/gi,
    (match, prefix: string, rawVal: string) => {
      const trimmed = rawVal.trim();
      // Leave obvious blank placeholders like "_____" intact for field extraction
      if (/^[_.\-\s]+$/.test(trimmed) || trimmed.startsWith('[REDACTED_')) {
        return match;
      }
      ids += 1;
      const token = `[REDACTED_ID_${ids}]`;
      record('Government ID', token);
      return `${prefix}${token}`;
    }
  );

  // 6. Payment card numbers (13–19 digits with optional spaces/dashes)
  text = text.replace(/\b(?:\d[ -]?){13,19}\b/g, (match) => {
    const digits = match.replace(/[^\d]/g, '');
    if (digits.length < 13 || digits.length > 19) return match;
    // Redact if valid Luhn or matches common card prefixes (4, 5, 34/37, 6)
    const likelyCard = passesLuhn(digits) || /^(?:4\d{12,15}|5[1-5]\d{14}|3[47]\d{13}|6(?:011|5\d{2})\d{12})$/.test(digits);
    if (!likelyCard) return match;
    cards += 1;
    const token = `[REDACTED_CARD_${cards}]`;
    record('Card', token);
    return token;
  });

  // 7. Standalone Aadhaar-style 12-digit grouped pattern (NNNN NNNN NNNN or NNNN-NNNN-NNNN)
  text = text.replace(/\b[2-9]\d{3}[ -]\d{4}[ -]\d{4}\b/g, () => {
    ids += 1;
    const token = `[REDACTED_ID_${ids}]`;
    record('Aadhaar ID', token);
    return token;
  });

  const total = cards + ids + secrets + otps;
  return {
    redactedText: text,
    counts: { total, cards, ids, secrets, otps },
    samples,
  };
}

/**
 * Mask a sensitive field value for display inside Tier-4 Approval cards.
 */
export function maskDisplayValue(label: string, value: string): { maskedValue: string; isMasked: boolean } {
  const lowerLabel = label.toLowerCase();
  const isSensitiveLabel =
    /(card|cvv|cvc|ssn|tax\s*id|emirates\s*id|aadhaar|national\s*id|passport|iban|bank|account\s*no|password|pin|otp|رقم\s*الهوية|البطاقة|الضريبي|கடவுச்சொல்|வரி)/i.test(
      lowerLabel
    );

  if (value.includes('[REDACTED_')) {
    return { maskedValue: value, isMasked: true };
  }

  const scrubbed = redactPII(value);
  if (scrubbed.counts.total > 0) {
    return { maskedValue: scrubbed.redactedText, isMasked: true };
  }

  if (isSensitiveLabel && value.trim().length > 0) {
    const trimmed = value.trim();
    const visibleTail = trimmed.length > 4 ? trimmed.slice(-2) : '';
    return {
      maskedValue: visibleTail ? `••••••${visibleTail}` : '••••••',
      isMasked: true,
    };
  }

  return { maskedValue: value, isMasked: false };
}
