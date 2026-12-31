// Today's review queue and done/left counts, shared by the Today page, the top bar and Home.
import type {PracticeItem} from '../core/content-types/types';
import {moduleIdOf} from '../core/content-types/types';
import type {ManifestProblem} from '../core/content-types/problem/types';
import {buildQueue, interleave, type QueueItemRef} from '../core/srs/queue';
import {startOfLocalDay} from '../core/srs/day';
import {todayCounts} from '../core/srs/today';
import type {ProgressStore, Settings, StoredCard} from '../core/store/types';
import {getStore} from './store';
import {loadManifest, loadModule} from './learningData';

export interface TodayPlan {
  store: ProgressStore; settings: Settings; items: Map<string, PracticeItem & {track: string}>;
  states: Map<string, StoredCard>; queue: string[]; openedAny: boolean;
  problems: Map<string, ManifestProblem>; cardCount: number;
  counts: {done: number; left: number; total: number};
}

export async function loadTodayPlan(baseUrl: string, now = Date.now()): Promise<TodayPlan> {
  const store = await getStore();
  const [manifest, settings, modules, due, reviewsToday, dueRecs, records] = await Promise.all([
    loadManifest(baseUrl), store.getSettings(), store.allModules(), store.dueCards(now), store.reviewsSince(startOfLocalDay(now)),
    store.dueProblems(now), store.allProblems(),
  ]);
  const opened = new Set(modules.filter((m) => m.readAt || m.pretestAt).map((m) => m.id));
  const withItems = new Map(manifest.modules.filter((m) => m.cards + m.quizzes > 0).map((m) => [m.id, m]));
  // only fetch modules that can contribute: opened ones (new items) and ones with due reviews
  const needed = [...new Set([...opened, ...due.map((c) => moduleIdOf(c.id))])].filter((id) => withItems.has(id));
  const datas = await Promise.all(needed.map((id) => loadModule(baseUrl, id)));
  const items = new Map<string, PracticeItem & {track: string}>();
  const refs: QueueItemRef[] = [];
  for (const d of datas) {
    for (const c of d.cards) { items.set(c.id, {...c, track: d.track}); refs.push({id: c.id, moduleId: d.id, track: d.track, kind: c.kind}); }
    for (const q of d.quizzes) { items.set(q.id, {...q, track: d.track}); refs.push({id: q.id, moduleId: d.id, track: d.track, kind: 'quiz'}); }
  }
  const states = await store.getCards([...items.keys()]);
  const cards = buildQueue({items: refs, states, openedModules: opened, reviewsToday, settings, now, seed: startOfLocalDay(now)});
  const byId = new Map(manifest.problems.map((p) => [p.id, p]));
  const problems = new Map(dueRecs.filter((r) => byId.has(r.id)).map((r) => [r.id, byId.get(r.id)!]));
  // re-solves are not limited by the daily card limits; the day-start seed keeps the order stable within a day
  const queue = interleave(cards, [...problems.keys()], startOfLocalDay(now));
  const dayStart = startOfLocalDay(now);
  const attemptsToday = records.flatMap((r) => r.attempts).filter((a) => a.ts >= dayStart).length;
  const counts = todayCounts({reviewsToday: reviewsToday.length, attemptsToday, cardsLeft: cards.length, resolvesLeft: problems.size});
  return {store, settings, items, states, queue, openedAny: opened.size > 0, problems, cardCount: cards.length, counts};
}

export const loadTodayCounts = (baseUrl: string) => loadTodayPlan(baseUrl).then((p) => p.counts);
