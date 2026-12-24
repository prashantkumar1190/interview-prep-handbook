// Today's queue (spec §6): due reviews first, bucketed by local due day (oldest first) and shuffled
// within a bucket so tracks interleave; then new items, only from modules the reader has opened.
import type {ReviewLog, Settings, StoredCard} from '../store/types';
import {startOfLocalDay} from './day';

export {moduleIdOf} from '../content-types/types';
export interface QueueItemRef { id: string; moduleId: string; track: string; kind: 'pretest' | 'check' | 'flash' | 'quiz' }
export interface QueueInput {
  items: QueueItemRef[]; states: Map<string, StoredCard>; openedModules: Set<string>;
  reviewsToday: ReviewLog[]; settings: Settings; now: number; seed: number;
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(xs: T[], rand: () => number): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

export function buildQueue({items, states, openedModules, reviewsToday, settings, now, seed}: QueueInput): string[] {
  const rand = mulberry32(seed);
  const today = reviewsToday.filter((r) => r.ts >= startOfLocalDay(now));
  const reviewsLeft = Math.max(0, settings.reviewsPerDay - today.filter((r) => r.prevState !== 0).length);
  const newLeft = Math.max(0, settings.newPerDay - today.filter((r) => r.prevState === 0).length);

  const buckets = new Map<number, string[]>();
  const fresh: string[] = [];
  for (const it of items) { // iterating content, not states, drops orphaned states (spec §4.4)
    const s = states.get(it.id);
    if (s) {
      if (s.due > now) continue;
      const day = startOfLocalDay(s.due);
      const bucket = buckets.get(day);
      if (bucket) bucket.push(it.id);
      else buckets.set(day, [it.id]);
    } else if (it.kind !== 'pretest' && openedModules.has(it.moduleId)) fresh.push(it.id);
  }
  const reviews = [...buckets.keys()].sort((a, b) => a - b).flatMap((day) => shuffle(buckets.get(day)!, rand));
  return [...reviews.slice(0, reviewsLeft), ...shuffle(fresh, rand).slice(0, newLeft)];
}

/** After grading: a card due again within 20 minutes (a learning step) comes back this session. */
export const requeue = (queue: string[], id: string, due: number, now: number): string[] =>
  due <= now + 20 * 60e3 ? [...queue, id] : queue;

/**
 * Spreads `extras` evenly through `cards` (card order kept). Extra k lands after a seed-chosen card within
 * its own 1/m slice, so two extras always have a card between them; extras beyond the card count go last.
 */
export function interleave<T, U>(cards: T[], extras: U[], seed: number): (T | U)[] {
  const n = cards.length;
  const m = Math.min(extras.length, n);
  const rand = mulberry32(seed);
  const out: (T | U)[] = [];
  let at = 0;
  for (let k = 0; k < m; k++) {
    const lo = Math.floor((k * n) / m), hi = Math.floor(((k + 1) * n) / m); // slice [lo, hi) is never empty when m <= n
    const after = lo + 1 + Math.floor(rand() * (hi - lo));
    out.push(...cards.slice(at, after), extras[k]);
    at = after;
  }
  return [...out, ...cards.slice(at), ...extras.slice(m)];
}
