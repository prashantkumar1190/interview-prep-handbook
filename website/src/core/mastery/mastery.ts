// Mastery = recall, not reading (spec §6): mean current retrievability over reviewed items × coverage.
import type {StoredCard} from '../store/types';
import {retrievability} from '../srs/scheduler';

export type MasteryLevel = 'no-cards' | 'not-started' | 'learning' | 'familiar' | 'proficient' | 'mastered';
export interface Mastery { level: MasteryLevel; pct: number; coverage: number; reviewed: number; total: number }

export const MASTERY_LABEL: Record<MasteryLevel, string> = {
  'no-cards': 'No practice cards yet', 'not-started': 'Not started', learning: 'Learning',
  familiar: 'Familiar', proficient: 'Proficient', mastered: 'Mastered',
};

const levelOf = (pct: number, coverage: number): MasteryLevel =>
  pct < 40 ? 'learning' : pct < 70 ? 'familiar' : pct < 90 || coverage < 0.8 ? 'proficient' : 'mastered';

export function moduleMastery(itemIds: string[], states: Map<string, StoredCard>, now: number,
  r: (card: StoredCard, now: number) => number = retrievability): Mastery {
  const total = itemIds.length;
  if (!total) return {level: 'no-cards', pct: 0, coverage: 0, reviewed: 0, total};
  const done = itemIds.map((id) => states.get(id)).filter((c): c is StoredCard => !!c && c.fsrs.state !== 0);
  if (!done.length) return {level: 'not-started', pct: 0, coverage: 0, reviewed: 0, total};
  const coverage = done.length / total;
  const pct = Math.round((done.reduce((sum, c) => sum + r(c, now), 0) / done.length) * coverage * 100);
  return {level: levelOf(pct, coverage), pct, coverage, reviewed: done.length, total};
}

export function trackMastery(modules: Mastery[]): {pct: number; level: MasteryLevel} {
  const withItems = modules.filter((m) => m.level !== 'no-cards');
  if (!withItems.length) return {pct: 0, level: 'no-cards'};
  if (withItems.every((m) => m.level === 'not-started')) return {pct: 0, level: 'not-started'};
  const pct = Math.round(withItems.reduce((sum, m) => sum + m.pct, 0) / withItems.length);
  return {pct, level: levelOf(pct, 1)};
}
