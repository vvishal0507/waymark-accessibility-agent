import test from 'node:test';
import assert from 'node:assert/strict';
import { maskDisplayValue, redactPII } from './piiRedactor';

test('redacts Emirates ID, SSN, credit card, password, and OTP values locally', () => {
  const sample = [
    'Emirates ID: 784-1990-4821930-7',
    'SSN: 123-45-6789',
    'Card: 4532 0150 9182 4419',
    'Password: MySecretPassword123',
    'OTP: 849201',
  ].join('\n');

  const result = redactPII(sample);

  assert.equal(result.redactedText.includes('784-1990-4821930-7'), false);
  assert.equal(result.redactedText.includes('123-45-6789'), false);
  assert.equal(result.redactedText.includes('4532 0150 9182 4419'), false);
  assert.equal(result.redactedText.includes('MySecretPassword123'), false);
  assert.equal(result.redactedText.includes('849201'), false);

  assert.ok(result.redactedText.includes('[REDACTED_ID_1]'));
  assert.ok(result.redactedText.includes('[REDACTED_CARD_1]'));
  assert.ok(result.redactedText.includes('[REDACTED_SECRET_1]'));
  assert.ok(result.redactedText.includes('[REDACTED_OTP_1]'));
  assert.equal(result.counts.total, 5);
});

test('redacts spaced and hyphenated Aadhaar numbers locally', () => {
  const sample = 'Applicant Aadhaar 4912 3847 5610 and backup 5821-4430-9912';
  const result = redactPII(sample);
  assert.equal(result.redactedText.includes('4912 3847 5610'), false);
  assert.equal(result.redactedText.includes('5821-4430-9912'), false);
  assert.equal(result.counts.ids, 2);
});

test('leaves blank form placeholders and normal fees/dates intact', () => {
  const sample = [
    'Tax ID: __________',
    'Deadline: January 15, 2027',
    'Permit Fee: AED 250',
  ].join('\n');

  const result = redactPII(sample);
  assert.equal(result.counts.total, 0);
  assert.ok(result.redactedText.includes('Tax ID: __________'));
  assert.ok(result.redactedText.includes('AED 250'));
});

test('masks sensitive labels inside approval card display helper', () => {
  const masked = maskDisplayValue('Emirates ID', '784-1990-4821930-7');
  assert.equal(masked.isMasked, true);
  assert.equal(masked.maskedValue.includes('4821930'), false);

  const plain = maskDisplayValue('Renewal Period', '12 Months');
  assert.equal(plain.isMasked, false);
  assert.equal(plain.maskedValue, '12 Months');
});
