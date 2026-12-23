// Re-solve ladder (spec §6): solving moves a problem 1 → 7 → 30 days out, then it is mastered;
// failing sends it back to step 0 and due tomorrow.
import type {Lang} from '../content-types/types';
import type {ProblemRecord} from '../store/types';

const STEP_DAYS = [0, 1, 7, 30] as const;

/** Start of the local day `days` after `now` (setDate keeps it right across DST changes). */
function startOfDayIn(now: number, days: number) {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  return d.setHours(0, 0, 0, 0);
}

export function recordOutcome(prev: ProblemRecord | undefined, id: string, outcome: 'solved' | 'failed', lang: Lang, now: number): ProblemRecord {
  const base: ProblemRecord = prev ?? {id, status: 'attempted', ladderStep: 0, attempts: [], code: {}, patternGuesses: [], updatedAt: now};
  const attempts = [...base.attempts, {ts: now, outcome, lang}];
  const {nextResolveAt: _old, ...rest} = base;
  if (outcome === 'failed') {
    // a problem that was ever solved stays solved; mastered drops back to solved
    return {...rest, attempts, status: base.status === 'attempted' ? 'attempted' : 'solved', ladderStep: 0,
      nextResolveAt: startOfDayIn(now, 1), updatedAt: now};
  }
  if (base.ladderStep === 3) return {...rest, attempts, status: 'mastered', ladderStep: 3, updatedAt: now};
  const step = (base.ladderStep + 1) as 1 | 2 | 3;
  return {...rest, attempts, status: 'solved', ladderStep: step, nextResolveAt: startOfDayIn(now, STEP_DAYS[step]), updatedAt: now};
}

export const isDue = (rec: ProblemRecord, now: number) => rec.nextResolveAt !== undefined && rec.nextResolveAt <= now;
