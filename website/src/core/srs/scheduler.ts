// FSRS scheduling (spec §6) over stored cards. ts-fsrs works with Date objects; the store keeps ms
// numbers, so conversion happens only here.
import {createEmptyCard, fsrs, generatorParameters, type Card, type FSRS, type Grade} from 'ts-fsrs';
import type {ReviewLog, SerializedCard, StoredCard} from '../store/types';

export type Rating = 1 | 2 | 3 | 4;
const engines = new Map<number, FSRS>();
const engine = (retention: number) => {
  if (!engines.has(retention)) engines.set(retention, fsrs(generatorParameters({request_retention: retention})));
  return engines.get(retention)!;
};

const toCard = (s: SerializedCard): Card => ({
  ...s, due: new Date(s.due), last_review: s.last_review === undefined ? undefined : new Date(s.last_review),
});
const toStored = (id: string, c: Card, now: number): StoredCard => ({
  id, due: c.due.getTime(), updatedAt: now,
  fsrs: {
    due: c.due.getTime(), stability: c.stability, difficulty: c.difficulty, elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days, learning_steps: c.learning_steps, reps: c.reps, lapses: c.lapses,
    state: c.state as SerializedCard['state'], ...(c.last_review ? {last_review: c.last_review.getTime()} : {}),
  },
});

export const newCard = (id: string, now: number): StoredCard => toStored(id, createEmptyCard(new Date(now)), now);

export function gradeCard(card: StoredCard, rating: Rating, now: number, retention: number):
  {card: StoredCard; log: Pick<ReviewLog, 'cardId' | 'ts' | 'grade' | 'prevState' | 'scheduledDays'>} {
  const r = engine(retention).next(toCard(card.fsrs), new Date(now), rating as Grade);
  return {
    card: toStored(card.id, r.card, now),
    log: {cardId: card.id, ts: now, grade: rating, prevState: card.fsrs.state, scheduledDays: r.card.scheduled_days},
  };
}

/** Milliseconds until due for each possible rating (shown on the grade buttons). */
export function previews(card: StoredCard, now: number, retention: number): Record<Rating, number> {
  const rec = engine(retention).repeat(toCard(card.fsrs), new Date(now));
  return {1: rec[1].card.due.getTime() - now, 2: rec[2].card.due.getTime() - now,
    3: rec[3].card.due.getTime() - now, 4: rec[4].card.due.getTime() - now};
}

export function formatInterval(ms: number): string {
  const min = ms / 60e3;
  if (min < 1) return '<1m';
  if (min < 60) return `${Math.round(min)}m`;
  if (min < 1440) return `${Math.round(min / 60)}h`;
  const days = min / 1440;
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}

/** Probability of recall now (0 for a card never reviewed); the basis of mastery (spec §6). */
export const retrievability = (card: StoredCard, now: number): number =>
  card.fsrs.state === 0 ? 0 : engine(0.9).get_retrievability(toCard(card.fsrs), new Date(now), false);

/** formatInterval spelled out, for grade-button labels read by screen readers ("Good, next in 4 days"). */
export function describeInterval(ms: number): string {
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const min = ms / 60e3;
  if (min < 1) return 'less than a minute';
  if (min < 60) return unit(Math.round(min), 'minute');
  if (min < 1440) return unit(Math.round(min / 60), 'hour');
  const days = min / 1440;
  if (days < 30) return unit(Math.round(days), 'day');
  if (days < 365) return unit(Math.round(days / 30), 'month');
  return `${(days / 365).toFixed(1)} years`;
}
