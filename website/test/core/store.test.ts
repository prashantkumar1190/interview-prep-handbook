import 'fake-indexeddb/auto';
import {test, expect} from 'vitest';
import {openProgressStore} from '../../src/core/store/idb';
import {mergeExport} from '../../src/core/store/merge';
import {openDB} from 'idb';
import {DEFAULT_SETTINGS, SCHEMA_VERSION, type ExportFile, type StoredCard, type ReviewLog, type ProblemRecord} from '../../src/core/store/types';

let n = 0;
const fresh = () => openProgressStore(`test-${++n}`);
const fsrs = {stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 1, learning_steps: 0, reps: 1, lapses: 0, state: 2 as const};
const card = (id: string, due: number, updatedAt = 1): StoredCard => ({id, due, fsrs: {...fsrs, due}, updatedAt});
const review = (id: string, cardId: string, ts: number): ReviewLog =>
  ({id, cardId, ts, grade: 3, prevState: 0, elapsedMs: 1000, scheduledDays: 1});
const file = (over: Partial<ExportFile> = {}): ExportFile => ({app: 'prep-handbook', schemaVersion: SCHEMA_VERSION, contentVersion: 'abc',
  exportedAt: 1, cards: [], reviews: [], modules: [], settings: null, problems: [], ...over});

test('put then get a card', async () => {
  const s = await fresh();
  await s.putCard(card('m#1', 100));
  expect(await s.getCard('m#1')).toEqual(card('m#1', 100));
  expect(await s.getCard('m#2')).toBeUndefined();
});

test('dueCards returns cards due at or before a time, oldest first', async () => {
  const s = await fresh();
  for (const [id, due] of [['m#a', 300], ['m#b', 100], ['m#c', 200], ['m#d', 900]] as const) await s.putCard(card(id, due));
  expect((await s.dueCards(300)).map((c) => c.id)).toEqual(['m#b', 'm#c', 'm#a']);
  expect([...(await s.getCards(['m#a', 'm#zz'])).keys()]).toEqual(['m#a']);
});

test('reviewsSince filters by timestamp', async () => {
  const s = await fresh();
  await s.addReview(review('r1', 'm#1', 10));
  await s.addReview(review('r2', 'm#1', 20));
  expect((await s.reviewsSince(15)).map((r) => r.id)).toEqual(['r2']);
});

test('settings default on a fresh database; modules round-trip', async () => {
  const s = await fresh();
  expect(await s.getSettings()).toMatchObject(DEFAULT_SETTINGS);
  await s.putModule({id: 'sd-x', readAt: 5, updatedAt: 5});
  expect(await s.getModule('sd-x')).toEqual({id: 'sd-x', readAt: 5, updatedAt: 5});
  expect(await s.allModules()).toHaveLength(1);
});

test('mergeExport: newer wins per key, reviews are a union', () => {
  const local = file({cards: [card('m#1', 1, 10), card('m#2', 1, 10)], reviews: [review('r1', 'm#1', 1)],
    modules: [{id: 'a', readAt: 1, updatedAt: 10}], settings: {...DEFAULT_SETTINGS, newPerDay: 10, updatedAt: 10}});
  const incoming = file({cards: [card('m#1', 2, 20), card('m#2', 2, 5), card('m#3', 3, 1)], reviews: [review('r1', 'm#1', 1), review('r2', 'm#3', 2)],
    modules: [{id: 'a', readAt: 1, notes: 'x', updatedAt: 20}], settings: {...DEFAULT_SETTINGS, newPerDay: 30, updatedAt: 5}});
  const {merged, added, updated} = mergeExport(local, incoming);
  expect(Object.fromEntries(merged.cards.map((c) => [c.id, c.due]))).toEqual({'m#1': 2, 'm#2': 1, 'm#3': 3});
  expect(merged.reviews.map((r) => r.id).sort()).toEqual(['r1', 'r2']);
  expect(merged.modules[0].notes).toBe('x');
  expect(merged.settings?.newPerDay).toBe(10);
  expect({added, updated}).toEqual({added: 2, updated: 2}); // m#3 + r2 added; m#1 + module a updated
});

test('export then import into a fresh database round-trips', async () => {
  const a = await fresh();
  await a.putCard(card('m#1', 100, 3));
  await a.addReview(review('r1', 'm#1', 50));
  await a.putModule({id: 'sd-x', readAt: 1, notes: 'hi', updatedAt: 2});
  const exported = await a.exportAll('abc');
  expect(exported).toMatchObject({app: 'prep-handbook', schemaVersion: SCHEMA_VERSION, contentVersion: 'abc'});
  const b = await fresh();
  expect(await b.importMerge(JSON.stringify(exported))).toEqual({ok: true, added: 3, updated: 0});
  const again = await b.exportAll('abc');
  expect({...again, exportedAt: 0}).toEqual({...exported, exportedAt: 0});
});

test('rejects a bad file without writing anything', async () => {
  const s = await fresh();
  await s.putCard(card('m#keep', 1));
  const before = await s.exportAll('x');
  const valid = file({cards: [card('m#new', 1)]});
  const {due: _missing, ...noDue} = card('m#bad', 1);
  for (const bad of ['{', {app: 'x'}, {...valid, schemaVersion: 99}, {...valid, cards: [card('m#ok', 1), noDue]}]) {
    const r = await s.importMerge(typeof bad === 'string' ? bad : JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/\w/);
  }
  expect((await s.importMerge(JSON.stringify({...valid, schemaVersion: 99}))).ok === false &&
    (await s.importMerge(JSON.stringify({...valid, schemaVersion: 99})) as {error: string}).error)
    .toBe('This file is from a newer version of the app — update and try again.');
  expect({...(await s.exportAll('x')), exportedAt: 0}).toEqual({...before, exportedAt: 0});
});

test('mergeExport: a page visit on another device never wipes notes or first-read times', () => {
  const laptop = file({modules: [{id: 'sd-caching', readAt: 1, pretestAt: 2, notes: 'my long explanation', updatedAt: 10}]});
  const phone = file({modules: [{id: 'sd-caching', readAt: 20, updatedAt: 20}]});
  for (const [local, incoming] of [[laptop, phone], [phone, laptop]]) {
    const [m] = mergeExport(local, incoming).merged.modules;
    expect(m).toEqual({id: 'sd-caching', readAt: 1, pretestAt: 2, notes: 'my long explanation', updatedAt: 20});
  }
  // when both sides have notes, the newer notes win
  const edited = file({modules: [{id: 'sd-caching', readAt: 5, notes: 'rewritten', updatedAt: 30}]});
  expect(mergeExport(laptop, edited).merged.modules[0].notes).toBe('rewritten');
});

test('getStore opens a new connection after the old one is closed for an upgrade', async () => {
  const {getStore} = await import('../../src/data/store');
  const first = getStore();
  await first;
  const {openDB} = await import('idb');
  const newer = await openDB('prep-handbook', SCHEMA_VERSION + 1); // another tab with a newer app version
  newer.close();
  const second = getStore();
  expect(second).not.toBe(first);
  // reopening at the old version now fails (the newer tab owns the database): the page says to reload, not "storage blocked"
  await expect(second).rejects.toThrow('A newer version of this site is open in another tab — reload to continue.');
});

const prob = (over: Partial<ProblemRecord> = {}): ProblemRecord =>
  ({id: 'two-sum', status: 'solved', ladderStep: 1, attempts: [], code: {}, patternGuesses: [], updatedAt: 1, ...over});

test('problems put/get/dueProblems, due oldest first', async () => {
  const s = await fresh();
  await s.putProblem(prob({id: 'a', nextResolveAt: 300}));
  await s.putProblem(prob({id: 'b', nextResolveAt: 100}));
  await s.putProblem(prob({id: 'c', nextResolveAt: 900}));
  await s.putProblem(prob({id: 'd', status: 'mastered'})); // no due date
  expect(await s.getProblem('a')).toEqual(prob({id: 'a', nextResolveAt: 300}));
  expect(await s.getProblem('zz')).toBeUndefined();
  expect((await s.dueProblems(300)).map((p) => p.id)).toEqual(['b', 'a']);
  expect(await s.allProblems()).toHaveLength(4);
});

test('upgrades a v1 database without losing data', async () => {
  const name = 'test-v1';
  const old = await openDB(name, 1, {
    upgrade(db) {
      db.createObjectStore('cards', {keyPath: 'id'}).createIndex('due', 'due');
      db.createObjectStore('reviews', {keyPath: 'id'}).createIndex('ts', 'ts');
      db.createObjectStore('modules', {keyPath: 'id'});
      db.createObjectStore('settings', {keyPath: 'key'});
      db.createObjectStore('meta', {keyPath: 'key'}).put({key: 'meta', schemaVersion: 1, deviceId: 'd'});
    },
  });
  await old.put('cards', card('m#1', 5));
  await old.put('modules', {id: 'sd-x', readAt: 1, updatedAt: 1});
  old.close();
  const s = await openProgressStore(name);
  expect(await s.getCard('m#1')).toEqual(card('m#1', 5));
  expect(await s.getModule('sd-x')).toEqual({id: 'sd-x', readAt: 1, updatedAt: 1});
  await s.putProblem(prob());
  expect(await s.allProblems()).toHaveLength(1);
});

test('imports a v1 file with no problems', async () => {
  const s = await fresh();
  const {problems: _p, ...v1} = file({schemaVersion: 1, cards: [card('m#1', 1)]});
  expect(await s.importMerge(JSON.stringify(v1))).toEqual({ok: true, added: 1, updated: 0});
});

test('merges problems field by field', () => {
  const older = prob({status: 'attempted', ladderStep: 0, nextResolveAt: 10, updatedAt: 10,
    attempts: [{ts: 1, outcome: 'failed', lang: 'java'}, {ts: 2, outcome: 'failed', lang: 'java'}],
    patternGuesses: [{ts: 1, guess: 'x', correct: false}], code: {java: 'old', python: 'py-old'}});
  const newer = prob({status: 'solved', ladderStep: 1, nextResolveAt: 99, updatedAt: 20,
    attempts: [{ts: 2, outcome: 'failed', lang: 'java'}, {ts: 3, outcome: 'solved', lang: 'java'}],
    patternGuesses: [{ts: 5, guess: 'y', correct: true}], code: {java: 'new', go: 'go-new'}});
  for (const [local, incoming] of [[older, newer], [newer, older]]) {
    const {merged, added, updated} = mergeExport(file({problems: [local]}), file({problems: [incoming]}));
    const [p] = merged.problems;
    expect(p).toMatchObject({status: 'solved', ladderStep: 1, nextResolveAt: 99, updatedAt: 20});
    expect(p.attempts.map((a) => a.ts)).toEqual([1, 2, 3]);
    expect(p.patternGuesses.map((g) => g.ts)).toEqual([1, 5]);
    expect(p.code).toEqual({java: 'new', python: 'py-old', go: 'go-new'});
    expect({added, updated}).toEqual({added: 0, updated: local === older ? 1 : 0});
  }
  expect(mergeExport(file(), file({problems: [newer]})).added).toBe(1);
});

test('settings without patternHidden read as false', async () => {
  const s = await fresh();
  const {patternHidden: _h, ...legacy} = {...DEFAULT_SETTINGS, updatedAt: 1} as typeof DEFAULT_SETTINGS & {updatedAt: number};
  await s.putSettings(legacy as never);
  expect((await s.getSettings()).patternHidden).toBe(false);
  expect((await s.exportAll('x')).settings?.patternHidden).toBe(false);
});

test('an attempt keeps the code that was solved', async () => {
  const s = await fresh();
  const rec = prob({attempts: [{ts: 5, outcome: 'solved', lang: 'java', code: 'class A {}'}, {ts: 6, outcome: 'failed', lang: 'java'}]});
  await s.putProblem(rec);
  expect(await s.getProblem('two-sum')).toEqual(rec);
  const out = await s.exportAll('v');
  const t = await fresh();
  expect(await t.importMerge(JSON.parse(JSON.stringify(out)))).toMatchObject({ok: true});
  expect((await t.getProblem('two-sum'))!.attempts[0].code).toBe('class A {}');
});

test('imports an export without notes or lastOpenedAt', async () => {
  const s = await fresh();
  const old = file({modules: [{id: 'sd-x', readAt: 1, updatedAt: 1}], problems: [prob()]});
  expect(await s.importMerge(JSON.stringify(old))).toEqual({ok: true, added: 2, updated: 0});
  expect(await s.getModule('sd-x')).toEqual({id: 'sd-x', readAt: 1, updatedAt: 1});
  expect(await s.getProblem('two-sum')).toEqual(prob());
});

test("merge keeps the newer problem's notes", () => {
  const notesOf = (a: ProblemRecord, b: ProblemRecord) => mergeExport(file({problems: [a]}), file({problems: [b]})).merged.problems[0].notes;
  const older = prob({notes: 'old', updatedAt: 10});
  const newer = prob({notes: 'new', updatedAt: 20});
  const bare = prob({updatedAt: 30}); // a device that never typed notes must not wipe them
  for (const [a, b] of [[older, newer], [newer, older]]) expect(notesOf(a, b)).toBe('new');
  for (const [a, b] of [[older, bare], [bare, older]]) expect(notesOf(a, b)).toBe('old');
});

test('merge keeps the later lastOpenedAt', () => {
  const laptop = file({modules: [{id: 'sd-x', lastOpenedAt: 50, updatedAt: 10}]});
  const phone = file({modules: [{id: 'sd-x', lastOpenedAt: 40, updatedAt: 20}]});
  const never = file({modules: [{id: 'sd-x', updatedAt: 30}]});
  for (const [a, b] of [[laptop, phone], [phone, laptop], [laptop, never], [never, laptop]]) {
    expect(mergeExport(a, b).merged.modules[0].lastOpenedAt).toBe(50);
  }
});

test('notes round-trip through export and import', async () => {
  const a = await fresh();
  await a.putProblem(prob({notes: 'two pointers\nO(n)'}));
  await a.putModule({id: 'sd-x', lastOpenedAt: 7, updatedAt: 1});
  const b = await fresh();
  expect(await b.importMerge(JSON.stringify(await a.exportAll('v')))).toMatchObject({ok: true});
  expect((await b.getProblem('two-sum'))!.notes).toBe('two pointers\nO(n)');
  expect((await b.getModule('sd-x'))!.lastOpenedAt).toBe(7);
});
