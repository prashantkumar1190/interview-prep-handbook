import {test, expect} from 'vitest';
import {moduleMastery, trackMastery, MASTERY_LABEL} from '../../src/core/mastery/mastery';
import {newCard, gradeCard} from '../../src/core/srs/scheduler';
import type {StoredCard} from '../../src/core/store/types';

const T0 = Date.UTC(2026, 2, 10);
// fake retrievability: read it from stability so each test pins exact values
const reviewed = (id: string, r: number): StoredCard => {
  const c = newCard(id, T0);
  return {...c, fsrs: {...c.fsrs, state: 2, reps: 1, stability: r}};
};
const fakeR = (c: StoredCard) => c.fsrs.stability;
const m = (ids: string[], cards: StoredCard[]) => moduleMastery(ids, new Map(cards.map((c) => [c.id, c])), T0, fakeR);

test('no items → no-cards; items never reviewed → not-started', () => {
  expect(m([], [])).toMatchObject({level: 'no-cards', pct: 0});
  expect(m(['a', 'b'], [])).toMatchObject({level: 'not-started', pct: 0, coverage: 0, reviewed: 0, total: 2});
});

test.each([[0.39, 'learning'], [0.4, 'familiar'], [0.69, 'familiar'], [0.7, 'proficient'], [0.89, 'proficient'], [0.9, 'mastered']])(
  'retrievability %s with full coverage → %s', (r, level) => {
    expect(m(['a'], [reviewed('a', r)])).toMatchObject({level, pct: Math.round(r * 100), coverage: 1});
  });

test('coverage scales mastery: one of four reviewed at R=1 is 25% (learning)', () => {
  expect(m(['a', 'b', 'c', 'd'], [reviewed('a', 1)])).toMatchObject({pct: 25, coverage: 0.25, level: 'learning', reviewed: 1});
});

test('real retrievability: a fresh Easy review counts', () => {
  const g = gradeCard(newCard('a', T0), 4, T0, 0.9).card;
  const r = moduleMastery(['a'], new Map([['a', g]]), T0 + 864e5);
  expect(r.pct).toBeGreaterThan(90);
});

test('trackMastery averages modules with items', () => {
  const a = m(['a'], [reviewed('a', 0.8)]);
  const b = m(['b'], []);
  expect(trackMastery([a, b, m([], [])])).toEqual({pct: 40, level: 'familiar'});
  expect(trackMastery([b])).toEqual({pct: 0, level: 'not-started'});
  expect(trackMastery([m([], [])])).toEqual({pct: 0, level: 'no-cards'});
  expect(MASTERY_LABEL.familiar).toBe('Familiar');
});
