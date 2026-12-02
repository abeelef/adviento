import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarAt, unlockTime } from '../worker/calendar.js';
import { validResult } from '../worker/index.js';

const at = (date) => calendarAt(Date.parse(date));
test('desbloquea los 24 regalos a las 22:00 de Madrid del día anterior', () => {
  for (let day = 1; day <= 24; day++) {
    assert.equal(unlockTime(day), Date.UTC(2026, 11, day - 1, 21));
    assert.equal(calendarAt(unlockTime(day) - 1).available, day - 1);
    assert.equal(calendarAt(unlockTime(day) - 1).next, unlockTime(day));
    assert.equal(calendarAt(unlockTime(day)).available, day);
    assert.equal(calendarAt(unlockTime(day)).current, day === 1 ? null : day - 1);
    assert.equal(calendarAt(unlockTime(day)).next, day === 24 ? null : unlockTime(day + 1));
    assert.equal(calendarAt(unlockTime(day) + 2 * 3600000).available, day);
    assert.equal(calendarAt(unlockTime(day) + 2 * 3600000).current, day);
  }
  assert.equal(at('2026-11-30T21:59:59+01:00').available, 0);
  assert.equal(at('2026-11-30T22:00:00+01:00').available, 1);
  assert.equal(at('2026-12-02T21:59:59+01:00').available, 2);
  assert.equal(at('2026-12-02T22:00:00+01:00').available, 3);
  assert.equal(at('2026-12-24T22:00:00+01:00').available, 24);
  assert.equal(at('2026-12-25T00:00:00+01:00').current, null);
  assert.equal(at('2030-01-01T00:00:00Z').available, 24);
  assert.equal(at('2030-01-01T00:00:00Z').next, null);
});
test('valida recorridos y bloquea saltos prematuros', () => {
  const maze = { type: 'maze', grid: ['..', '#.'], skip: 30 };
  assert.equal(validResult(maze, [0, 1, 3], 0), true);
  assert.equal(validResult(maze, [0, 3], 0), false);
  assert.equal(validResult(maze, 'skip', 29999), false);
  assert.equal(validResult(maze, 'skip', 30000), true);
  assert.equal(validResult({type: 'collection', items: ['a','b']}, [0,0], 0), false);
  assert.equal(validResult({type: 'word', solution: 'ejemplo'}, ' Un ejemplo. ', 0), true);
});
