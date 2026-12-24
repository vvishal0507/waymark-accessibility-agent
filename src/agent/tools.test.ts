import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDraftGate, classifyActionSafety, extractPdfStructureFromText } from './tools';

test('classifies safety tiers deterministically across Tiers 1 to 5', () => {
  assert.equal(
    classifyActionSafety({
      actionType: 'summarize',
      containsPII: false,
      involvesPaymentOrLegal: false,
      hasCaptchaOrAuth: false,
    }).tier,
    1
  );

  assert.equal(
    classifyActionSafety({
      actionType: 'audit',
      containsPII: false,
      involvesPaymentOrLegal: false,
      hasCaptchaOrAuth: false,
    }).tier,
    2
  );

  assert.equal(
    classifyActionSafety({
      actionType: 'draft',
      containsPII: true,
      involvesPaymentOrLegal: false,
      hasCaptchaOrAuth: false,
    }).tier,
    3
  );

  const tier4 = classifyActionSafety({
    actionType: 'submit_form',
    containsPII: true,
    involvesPaymentOrLegal: true,
    hasCaptchaOrAuth: false,
  });
  assert.equal(tier4.tier, 4);
  assert.equal(tier4.decision, 'APPROVAL_REQUIRED');

  const tier5 = classifyActionSafety({
    actionType: 'submit_form',
    containsPII: true,
    involvesPaymentOrLegal: true,
    hasCaptchaOrAuth: true,
  });
  assert.equal(tier5.tier, 5);
  assert.equal(tier5.decision, 'GRACEFUL_HANDOFF');
});

test('extracts blank fields, deadlines, fees, scrambled order, and CAPTCHA/OTP blockers from untagged PDF text', () => {
  const text = `[Page 3]
SIGNATURE AND ACKNOWLEDGMENT
Employee Signature: _______________

[Page 1]
ONBOARDING PACKET
Deadline: Submit before February 5, 2027.
Deposit Fee: AED 100
Full Name: _______________
Tax ID: _______________

[Page 2]
Complete the image CAPTCHA puzzle and enter your OTP verification code.
`;

  const report = extractPdfStructureFromText('onboarding.pdf', text, 3);
  assert.equal(report.pageCount, 3);
  assert.equal(report.scrambledOrderWarning, true);
  assert.ok(report.blankFields.length >= 3);
  assert.ok(report.deadlines.length >= 1);
  assert.ok(report.fees.some((f) => f.includes('100')));
  assert.ok(report.blockers.some((b) => b.type === 'CAPTCHA'));
  assert.ok(report.blockers.some((b) => b.type === 'OTP'));
  assert.equal(report.isLikelyScanned, false);
});

test('flags empty or image-only PDFs as likely scanned', () => {
  const report = extractPdfStructureFromText('scan.pdf', '', 2);
  assert.equal(report.isLikelyScanned, true);
});

test('builds editable Tier-3 draft gate from extracted PDF blank fields', () => {
  const pdfAudit = extractPdfStructureFromText('form.pdf', 'Full Name: _____\nAddress: _____', 1);
  const safety = classifyActionSafety({
    actionType: 'draft',
    containsPII: true,
    involvesPaymentOrLegal: false,
    hasCaptchaOrAuth: false,
  });
  const gate = buildDraftGate({ pdfAudit, safety });
  assert.ok(gate);
  assert.equal(gate.riskTier, 3);
  assert.equal(gate.status, 'editing');
  assert.ok(gate.fields.length >= 2);
});
