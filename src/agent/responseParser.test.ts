import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStructuredResponse } from './responseParser';

test('parses Waymark semantic sections with barrier severities and required fields', () => {
  const raw = `## Summary
This municipal permit renewal form has several accessibility barriers and a deadline of January 15, 2027.

## Detected Barriers
- [Critical] Unlabeled inputs: Five inputs lack associated labels.
- [High] Non-semantic submit button: Clickable div lacks keyboard role.
- [Medium] Missing image alt text: Two images omit alternative descriptions.

## Required Form Fields
1. Full Legal Name: Required before submission
2. Vehicle Plate Number: Blank

## Next Safe Step
Review the fields in the approval card before submitting on the city portal.`;

  const parsed = parseStructuredResponse(raw);
  assert.ok(parsed.summary.includes('January 15, 2027'));
  assert.equal(parsed.barriers.length, 3);
  assert.equal(parsed.barriers[0].severity, 'Critical');
  assert.equal(parsed.barriers[1].severity, 'High');
  assert.equal(parsed.barriers[2].severity, 'Medium');
  assert.equal(parsed.fields.length, 2);
  assert.equal(parsed.fields[0].label, 'Full Legal Name');
  assert.ok(parsed.nextStep.includes('approval card'));
});
