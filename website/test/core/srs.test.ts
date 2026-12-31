process.env.TZ = 'America/New_York'; // daily limits are per local day
import {test, expect, vi} from 'vitest';
import {newCard, gradeCard, previews, formatInterval, describeInterval, retrievability} from '../../src/core/srs/scheduler';
import {buildQueue, interleave, requeue, type QueueItemRef, type QueueInput} from '../../src/core/srs/queue';
import {startOfLocalDay} from '../../src/core/srs/day';
import {todayCounts} from '../../src/core/srs/today';
import {loadTodayCounts} from '../../src/data/todayPlan';
import {getStore} from '../../src/data/store';
import {DEFAULT_SETTINGS, type ReviewLog, type StoredCard} from '../../src/core/store/types';

vi.mock('../../src/data/store', () => ({getStore: vi.fn()}));
vi.mock('../../src/data/learningData', () => ({loadManifest: async () => ({modules: [], problems: [{id: 'two-sum'}]}), loadModule: vi.fn()}));

const T0 = new Date('2026-03-10T15:00:00Z').getTime(); // 11:00 in New York
const DAY = 864e5;
const settings = {...DEFAULT_SETTINGS, updatedAt: 0};

test('Good on a new card schedules it; a later Again counts a lapse', () => {
  const c = newCard('m#1', T0);
  expect(c).toMatchObject({id: 'm#1', due: T0});
  const g = gradeCard(c, 3, T0, 0.9);
  expect(g.card.fsrs.reps).toBe(1);
  expect(g.card.due).toBeGreaterThan(T0);
  expect(g.log).toMatchObject({cardId: 'm#1', ts: T0, grade: 3, prevState: 0});
  const easy = gradeCard(c, 4, T0, 0.9).card;
  const later = easy.due + DAY;
  const again = gradeCard(easy, 1, later, 0.9);
  expect(again.card.fsrs.lapses).toBe(1);
  expect(again.log.prevState).toBe(2);
});

test('previews are ordered Again < Hard < Good < Easy', () => {
  const p = previews(newCard('m#1', T0), T0, 0.9);
  expect(p[1]).toBeLessThan(p[2]);
  expect(p[2]).toBeLessThan(p[3]);
  expect(p[3]).toBeLessThan(p[4]);
});

test('formatInterval', () => {
  expect(formatInterval(9 * 60e3)).toBe('9m');
  expect(formatInterval(30e3)).toBe('<1m');
  expect(formatInterval(5 * 3600e3)).toBe('5h');
  expect(formatInterval(2 * DAY)).toBe('2d');
  expect(formatInterval(90 * DAY)).toBe('3mo');
  expect(formatInterval(438 * DAY)).toBe('1.2y');
});

test('describeInterval spells intervals out for screen readers', () => {
  expect(describeInterval(30e3)).toBe('less than a minute');
  expect(describeInterval(60e3)).toBe('1 minute');
  expect(describeInterval(10 * 60e3)).toBe('10 minutes');
  expect(describeInterval(5 * 3600e3)).toBe('5 hours');
  expect(describeInterval(DAY)).toBe('1 day');
  expect(describeInterval(4 * DAY)).toBe('4 days');
  expect(describeInterval(90 * DAY)).toBe('3 months');
  expect(describeInterval(438 * DAY)).toBe('1.2 years');
});

test('retrievability is 0 before the first review and falls with time', () => {
  const c = newCard('m#1', T0);
  expect(retrievability(c, T0)).toBe(0);
  const g = gradeCard(c, 4, T0, 0.9).card;
  expect(retrievability(g, T0 + DAY)).toBeGreaterThan(retrievability(g, T0 + 60 * DAY));
});

const items: QueueItemRef[] = [
  {id: 'a#1', moduleId: 'a', track: 'system-design', kind: 'flash'},
  {id: 'a#2', moduleId: 'a', track: 'system-design', kind: 'pretest'},
  {id: 'a#q3', moduleId: 'a', track: 'system-design', kind: 'quiz'},
  {id: 'b#1', moduleId: 'b', track: 'dsa', kind: 'check'},
];
const input = (over: Partial<QueueInput>): QueueInput =>
  ({items, states: new Map(), openedModules: new Set(), reviewsToday: [], settings, now: T0, seed: 1, ...over});
const log = (ts: number, prevState: 0 | 2, i: number): ReviewLog =>
  ({id: `r${i}`, cardId: `x#${i}`, ts, grade: 3, prevState, elapsedMs: 1, scheduledDays: 1});
const due = (id: string, at: number): StoredCard => ({...newCard(id, at), due: at});

test('new items only from opened modules; pretest never enters as new', () => {
  expect(buildQueue(input({}))).toEqual([]);
  expect(buildQueue(input({openedModules: new Set(['a'])})).sort()).toEqual(['a#1', 'a#q3']);
});

test("respects newPerDay and reviewsPerDay using today's log", () => {
  const many: QueueItemRef[] = Array.from({length: 30}, (_, i) => ({id: `a#n${i}`, moduleId: 'a', track: 't', kind: 'flash'}));
  const states = new Map(Array.from({length: 10}, (_, i) => [`a#n${i}`, due(`a#n${i}`, T0 - DAY)]));
  const reviewsToday = [...Array.from({length: 5}, (_, i) => log(T0 - 60e3, 0, i)), ...Array.from({length: 7}, (_, i) => log(T0 - 60e3, 2, 100 + i))];
  const q = buildQueue(input({items: many, states, openedModules: new Set(['a']), reviewsToday,
    settings: {...settings, newPerDay: 15, reviewsPerDay: 10}}));
  expect(q.filter((id) => states.has(id))).toHaveLength(3); // 10 due, 7 already reviewed today
  expect(q.filter((id) => !states.has(id))).toHaveLength(10); // 15 new allowed, 5 already introduced
  expect(q.slice(0, 3).every((id) => states.has(id))).toBe(true); // reviews before new
});

test('daily limits reset at local midnight', () => {
  const lateNight = new Date('2026-03-10T23:59:00-04:00').getTime();
  const reviewsToday = Array.from({length: 15}, (_, i) => log(lateNight, 0, i));
  const opened = new Set(['a']);
  expect(buildQueue(input({openedModules: opened, reviewsToday, now: lateNight + 30e3}))).toEqual([]);
  const nextMorning = new Date('2026-03-11T00:00:30-04:00').getTime();
  expect(startOfLocalDay(nextMorning)).toBe(new Date('2026-03-11T00:00:00-04:00').getTime());
  expect(buildQueue(input({openedModules: opened, reviewsToday, now: nextMorning})).sort()).toEqual(['a#1', 'a#q3']);
});

test('due buckets oldest day first; shuffle is deterministic for a seed and mixes tracks', () => {
  const many: QueueItemRef[] = Array.from({length: 40}, (_, i) =>
    ({id: `${i % 2 ? 'a' : 'b'}#${i}`, moduleId: i % 2 ? 'a' : 'b', track: i % 2 ? 'sd' : 'dsa', kind: 'flash'}));
  const states = new Map(many.map((it, i) => [it.id, due(it.id, i < 4 ? T0 - 3 * DAY : T0 - DAY)]));
  const q1 = buildQueue(input({items: many, states, seed: 7}));
  expect(q1).toEqual(buildQueue(input({items: many, states, seed: 7})));
  expect(q1).not.toEqual(buildQueue(input({items: many, states, seed: 8})));
  expect(new Set(q1.slice(0, 4))).toEqual(new Set(['b#0', 'a#1', 'b#2', 'a#3'])); // oldest bucket first
  const rest = q1.slice(4);
  expect(rest).not.toEqual([...rest].sort((x, y) => x.localeCompare(y))); // shuffled, not grouped by track
});

test('skips orphaned states', () => {
  const states = new Map([['a#dead', due('a#dead', T0 - DAY)], ['a#1', due('a#1', T0 - DAY)]]);
  expect(buildQueue(input({states}))).toEqual(['a#1']);
});

test('requeue appends a card due within 20 minutes, not one due later', () => {
  expect(requeue(['x', 'y'], 'x', T0 + 60e3, T0)).toEqual(['x', 'y', 'x']);
  expect(requeue(['x', 'y'], 'x', T0 + 2 * DAY, T0)).toEqual(['x', 'y']);
});

test('builds a queue over 10,000 states quickly', () => {
  const many: QueueItemRef[] = Array.from({length: 10_000}, (_, i) => ({id: `m${i % 50}#${i}`, moduleId: `m${i % 50}`, track: 't', kind: 'flash'}));
  const states = new Map(many.map((it, i) => [it.id, due(it.id, T0 - (i % 30) * DAY)]));
  const t = performance.now();
  buildQueue(input({items: many, states}));
  expect(performance.now() - t).toBeLessThan(300);
});

test('interleave spreads extras evenly, keeps card order, never puts two extras together', () => {
  const cards = Array.from({length: 12}, (_, i) => `c${i}`);
  for (const seed of [1, 2, 3, 99]) {
    const out = interleave(cards, ['x1', 'x2', 'x3'], seed);
    expect(out).toHaveLength(15);
    expect(out.filter((v) => v.startsWith('c'))).toEqual(cards);
    expect(out.filter((v) => v.startsWith('x'))).toEqual(['x1', 'x2', 'x3']);
    out.forEach((v, i) => { if (v.startsWith('x')) expect(out[i + 1]?.startsWith('x') ?? false).toBe(false); });
    const at = ['x1', 'x2', 'x3'].map((x) => out.indexOf(x));
    expect(at[0]).toBeLessThan(5); expect(at[1]).toBeGreaterThan(4); expect(at[1]).toBeLessThan(10); expect(at[2]).toBeGreaterThan(9);
  }
  expect(interleave(cards, ['x1', 'x2', 'x3'], 5)).toEqual(interleave(cards, ['x1', 'x2', 'x3'], 5));
});

test('interleave edge cases: no extras, no cards, more extras than cards', () => {
  expect(interleave(['a', 'b'], [], 1)).toEqual(['a', 'b']);
  expect(interleave([], ['x', 'y'], 1)).toEqual(['x', 'y']);
  const out = interleave(['a', 'b'], ['x', 'y', 'z', 'w'], 1);
  expect(out.filter((v) => 'ab'.includes(v))).toEqual(['a', 'b']);
  expect([...out].sort()).toEqual(['a', 'b', 'w', 'x', 'y', 'z']);
  expect(out.slice(-2)).toEqual(['z', 'w']); // leftovers go last
});

test('todayCounts sums done and left', () => {
  expect(todayCounts({reviewsToday: 3, attemptsToday: 1, cardsLeft: 4, resolvesLeft: 2})).toEqual({done: 4, left: 6, total: 10});
});

test('loadTodayCounts counts attempts from local midnight and only re-solves still in the manifest', async () => {
  const midnight = startOfLocalDay(Date.now());
  vi.mocked(getStore).mockResolvedValue({
    getSettings: async () => settings, allModules: async () => [], dueCards: async () => [], getCards: async () => new Map(),
    reviewsSince: async () => [{}], dueProblems: async () => [{id: 'two-sum'}, {id: 'removed'}],
    allProblems: async () => [{attempts: [{ts: midnight - 1}, {ts: midnight}]}, {attempts: [{ts: midnight + 1}]}],
  } as never);
  expect(await loadTodayCounts('/')).toEqual({done: 3, left: 1, total: 4});
});
