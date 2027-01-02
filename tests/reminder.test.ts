import './app-imports.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ReminderFacts } from '../src/lib/reminder.ts';

const { goodHour, reminderDue, reminderState } = await import('../src/lib/reminder.ts');

const a: ReminderFacts = { reminder: true, status: 'live', expiresAt: '2027-02-14T18:00:00.000Z', clientEmail: 'ana@example.com', deliveredAt: '2026-11-20T18:00:00.000Z', remindedFor: null };
const at = (s: string) => new Date(s);

test('it goes in the last seven days, not before and not after', () => {
  assert.ok(!reminderDue(a, at('2027-02-07T17:59:00Z')));
  assert.ok(reminderDue(a, at('2027-02-07T18:00:00Z')) && reminderDue(a, at('2027-02-13T18:00:00Z')));
  assert.ok(!reminderDue(a, at('2027-02-14T18:00:00Z')));
});

test('once for each closing date', () => {
  const now = at('2027-02-08T18:00:00Z');
  const sent = { ...a, remindedFor: new Date(a.expiresAt) };
  assert.equal(reminderState(sent, now), 'sent');
  const extended = { ...sent, expiresAt: '2027-03-16T18:00:00.000Z' };
  assert.equal(reminderState(extended, now), 'waiting');
  assert.ok(!reminderDue(extended, now) && reminderDue(extended, at('2027-03-10T18:00:00Z')));
});

test('never to someone who did not get the gallery, nor when it is off or closed', () => {
  const now = at('2027-02-08T18:00:00Z');
  assert.equal(reminderState({ ...a, deliveredAt: null }, now), 'undelivered');
  assert.equal(reminderState({ ...a, clientEmail: '' }, now), 'undelivered');
  assert.equal(reminderState({ ...a, deliveredAt: '2027-02-08T10:00:00Z' }, now), 'late');
  assert.equal(reminderState({ ...a, reminder: false }, now), 'off');
  assert.equal(reminderState({ ...a, status: 'closed' }, now), 'closed');
  assert.ok(!reminderDue({ ...a, status: 'error' }, now));
});

test('by day in El Salvador', () => {
  assert.ok(goodHour(at('2027-02-08T14:00:00Z')) && goodHour(at('2027-02-09T00:59:00Z')));
  assert.ok(!goodHour(at('2027-02-08T13:59:00Z')) && !goodHour(at('2027-02-09T01:00:00Z')) && !goodHour(at('2027-02-08T06:00:00Z')));
});
