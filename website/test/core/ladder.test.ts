process.env.TZ = 'America/New_York'; // the next re-solve is the start of a local day
import {test, expect} from 'vitest';
import {recordOutcome, isDue} from '../../src/core/problems/ladder';

const now = new Date(2027, 0, 10, 15).getTime(); // 2027-01-10 15:00 local
const at = (d: number) => new Date(2027, 0, d).getTime();

test('solved climbs the ladder 1, 7, 30 days, then masters', () => {
  const a = recordOutcome(undefined, 'p', 'solved', 'java', now);
  expect(a).toMatchObject({id: 'p', status: 'solved', ladderStep: 1, nextResolveAt: at(11), updatedAt: now});
  const b = recordOutcome(a, 'p', 'solved', 'java', now);
  expect(b).toMatchObject({status: 'solved', ladderStep: 2, nextResolveAt: at(17)});
  const c = recordOutcome(b, 'p', 'solved', 'java', now);
  expect(c).toMatchObject({status: 'solved', ladderStep: 3, nextResolveAt: new Date(2027, 1, 9).getTime()});
  const d = recordOutcome(c, 'p', 'solved', 'java', now);
  expect(d).toMatchObject({status: 'mastered', ladderStep: 3});
  expect(d.nextResolveAt).toBeUndefined();
  expect(d.attempts).toHaveLength(4);
});

test('failed resets to step 0, due next local midnight, keeping solved', () => {
  const s2 = recordOutcome(recordOutcome(undefined, 'p', 'solved', 'java', now), 'p', 'solved', 'java', now);
  const f = recordOutcome(s2, 'p', 'failed', 'python', now);
  expect(f).toMatchObject({status: 'solved', ladderStep: 0, nextResolveAt: at(11)});
  expect(f.attempts.at(-1)).toEqual({ts: now, outcome: 'failed', lang: 'python'});
});

test('failed on a first attempt is attempted; failed on mastered drops to solved', () => {
  const f = recordOutcome(undefined, 'p', 'failed', 'java', now);
  expect(f).toMatchObject({status: 'attempted', ladderStep: 0, nextResolveAt: at(11)});
  let m = undefined as ReturnType<typeof recordOutcome> | undefined;
  for (let i = 0; i < 4; i++) m = recordOutcome(m, 'p', 'solved', 'java', now);
  expect(recordOutcome(m, 'p', 'failed', 'java', now)).toMatchObject({status: 'solved', ladderStep: 0, nextResolveAt: at(11)});
});

test('isDue compares nextResolveAt with now', () => {
  const r = recordOutcome(undefined, 'p', 'solved', 'java', now);
  expect(isDue(r, at(11) - 1)).toBe(false);
  expect(isDue(r, at(11))).toBe(true);
  expect(isDue({...r, nextResolveAt: undefined}, now)).toBe(false);
});
