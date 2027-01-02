process.env.TZ = 'America/New_York';
import {test, expect} from 'vitest';
import {filterProblems, groupProblems, listOptions, statusOf, hasGuessed, NO_FILTER} from '../../src/core/problems/practice';
import type {ProblemRecord} from '../../src/core/store/types';

const P = (id: string, difficulty: 'easy' | 'medium' | 'hard', patterns: string[], lists: string[] = []) =>
  ({id, title: id.replace(/-/g, ' '), difficulty, patterns, lists, permalink: `/${id}/`, hasStarter: false});
const problems = [P('two-sum', 'easy', ['arrays-hashing']), P('3sum', 'medium', ['two-pointers']), P('lru-cache', 'hard', ['linked-list', 'arrays-hashing'])];
const now = Date.now();
const rec = (id: string, over: Partial<ProblemRecord>): ProblemRecord =>
  ({id, status: 'attempted', ladderStep: 0, attempts: [], code: {}, patternGuesses: [], updatedAt: now, ...over});
const att = (ts: number) => ({ts, outcome: 'solved' as const, lang: 'java' as const});
const recs = new Map([
  ['two-sum', rec('two-sum', {status: 'solved', ladderStep: 1, attempts: [att(now - 5)], nextResolveAt: now + 1e6})],
  ['3sum', rec('3sum', {status: 'solved', ladderStep: 1, attempts: [att(now - 5)], nextResolveAt: now - 1})],
  ['lru-cache', rec('lru-cache', {status: 'mastered', ladderStep: 3, attempts: [att(now - 5)]})],
]);
const ids = (f: Partial<typeof NO_FILTER>, r = recs) => filterProblems(problems, r, {...NO_FILTER, ...f}, now).map((p) => p.id);

test('status text: untouched records are not started, due beats solved', () => {
  expect(statusOf(undefined, now)).toBe('not-started');
  expect(statusOf(rec('x', {}), now)).toBe('not-started'); // a pattern guess alone does not start a problem
  expect(statusOf(rec('x', {code: {java: 'class A{}'}}), now)).toBe('attempted');
  expect(statusOf(recs.get('3sum'), now)).toBe('due');
  expect(statusOf(recs.get('two-sum'), now)).toBe('solved');
  expect(statusOf(recs.get('lru-cache'), now)).toBe('mastered');
});

test('filters combine: pattern, difficulty, status, title', () => {
  expect(ids({})).toEqual(['two-sum', '3sum', 'lru-cache']);
  expect(ids({pattern: 'arrays-hashing'})).toEqual(['two-sum', 'lru-cache']); // any of a problem's patterns
  expect(ids({pattern: 'arrays-hashing', difficulties: new Set(['hard'])})).toEqual(['lru-cache']);
  expect(ids({difficulties: new Set(['easy', 'medium'])})).toEqual(['two-sum', '3sum']);
  expect(ids({status: 'solved'})).toEqual(['two-sum', '3sum', 'lru-cache']); // ever solved: mastered and due again too
  expect(ids({status: 'due'})).toEqual(['3sum']);
  expect(ids({status: 'not-started'}, new Map())).toHaveLength(3);
  expect(ids({query: ' SUM '})).toEqual(['two-sum', '3sum']);
  expect(ids({query: 'sum', status: 'due'})).toEqual(['3sum']);
});

test('list filter only exists once some problem has lists', () => {
  expect(listOptions(problems)).toEqual([]);
  const withLists = [...problems, P('x', 'easy', ['stack'], ['blind-75']), P('y', 'easy', ['stack'], ['blind-75', 'neetcode-150'])];
  expect(listOptions(withLists)).toEqual(['blind-75', 'neetcode-150']);
  expect(filterProblems(withLists, new Map(), {...NO_FILTER, list: 'neetcode-150'}, now).map((p) => p.id)).toEqual(['y']);
});

test('a guess unlocks until the next attempt', () => {
  const g = (ts: number) => ({ts, guess: 'stack', correct: true});
  expect(hasGuessed(undefined)).toBe(false);
  expect(hasGuessed(rec('x', {patternGuesses: [g(1)]}))).toBe(true); // no attempts: any guess
  expect(hasGuessed(rec('x', {attempts: [att(10)], patternGuesses: [g(9)]}))).toBe(false);
  expect(hasGuessed(rec('x', {attempts: [att(10)], patternGuesses: [g(9), g(10)]}))).toBe(true);
});

test('groupProblems orders by patterns.json and difficulty', () => {
  const all = [P('b-hard', 'hard', ['arrays-hashing']), P('later', 'easy', ['two-pointers']), P('z-easy', 'easy', ['arrays-hashing']),
    P('a-medium', 'medium', ['arrays-hashing']), P('a-easy', 'easy', ['arrays-hashing'])];
  expect(groupProblems(all, false).map((g) => [g.label, g.problems.map((p) => p.id)])).toEqual([
    ['Arrays & Hashing', ['a-easy', 'z-easy', 'a-medium', 'b-hard']],
    ['Two Pointers', ['later']],
  ]);
});

test('hidden mode is one flat unlabelled group', () => {
  const groups = groupProblems(problems, true);
  expect(groups).toHaveLength(1);
  expect(groups[0].label).toBeNull();
  expect(groups[0].problems.map((p) => p.id)).toEqual(['two-sum', '3sum', 'lru-cache']);
});

test('a solved problem that is due again matches both Solved and Due; a due, never-solved one only Due', () => {
  const r = new Map([
    ['3sum', recs.get('3sum')!],
    ['two-sum', rec('two-sum', {attempts: [att(now - 5)], nextResolveAt: now - 1})], // failed only
  ]);
  expect(ids({status: 'due'}, r)).toEqual(['two-sum', '3sum']);
  expect(ids({status: 'solved'}, r)).toEqual(['3sum']);
});
