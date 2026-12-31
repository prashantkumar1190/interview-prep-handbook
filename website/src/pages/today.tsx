import React, {useEffect, useRef, useState, type ReactNode} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import tracks from '../../scripts/tracks.json';
import type {PracticeItem} from '../core/content-types/types';
import {moduleIdOf} from '../core/content-types/types';
import {quizRating} from '../core/content-types/quiz/review';
import {buildQueue, interleave, requeue, type QueueItemRef} from '../core/srs/queue';
import {gradeCard, newCard, previews, type Rating} from '../core/srs/scheduler';
import {startOfLocalDay} from '../core/srs/day';
import type {ProgressStore, Settings, StoredCard} from '../core/store/types';
import {getStore, StorageUnavailableError} from '../data/store';
import {loadManifest, loadModule} from '../data/learningData';
import ResolveCard from '../components/ResolveCard';
import type {ManifestProblem} from '../core/content-types/problem/types';
import ReviewCard from '../components/ReviewCard';
import QuizQuestion from '../components/QuizQuestion';
import BottomNav from '../components/BottomNav';
import StorageNotice from '../components/StorageNotice';
import type {Confidence} from '../components/ConfidencePicker';
import styles from './today.module.css';

const TRACK_LABEL: Record<string, string> = Object.fromEntries(Object.entries(tracks).map(([k, v]) => [k, v.label]));

interface Session {
  store: ProgressStore; settings: Settings; items: Map<string, PracticeItem & {track: string}>;
  states: Map<string, StoredCard>; queue: string[]; openedAny: boolean;
  problems: Map<string, ManifestProblem>; cardCount: number;
}
type Phase = {kind: 'loading'} | {kind: 'unavailable'; message: string} | {kind: 'error'; message: string} | {kind: 'ready'; session: Session};

async function startSession(baseUrl: string): Promise<Session> {
  const store = await getStore();
  const now = Date.now();
  const [manifest, settings, modules, due, reviewsToday, dueRecs] = await Promise.all([
    loadManifest(baseUrl), store.getSettings(), store.allModules(), store.dueCards(now), store.reviewsSince(startOfLocalDay(now)),
    store.dueProblems(now),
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
  return {store, settings, items, states, queue, openedAny: opened.size > 0, problems, cardCount: cards.length};
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

function Today(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const [phase, setPhase] = useState<Phase>({kind: 'loading'});
  const [queue, setQueue] = useState<string[]>([]);
  const [pos, setPos] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const [handled, setHandled] = useState<Set<string>>(new Set()); // re-solves opened or deferred this session
  const [deferred, setDeferred] = useState<Set<string>>(new Set());
  const [quizResult, setQuizResult] = useState<boolean | null>(null);
  const shownAt = useRef(Date.now());

  useEffect(() => {
    startSession(siteConfig.baseUrl).then(
      (session) => { setQueue(session.queue); setPhase({kind: 'ready', session}); },
      (e: Error) => setPhase(e instanceof StorageUnavailableError ? {kind: 'unavailable', message: e.message} : {kind: 'error', message: e.message}),
    );
  }, [siteConfig.baseUrl]);
  useEffect(() => { shownAt.current = Date.now(); setQuizResult(null); }, [pos]);

  if (phase.kind === 'loading') return <p>Loading your reviews…</p>;
  if (phase.kind === 'unavailable') return <StorageNotice message={phase.message} />;
  if (phase.kind === 'error') return <div className="alert alert--danger" role="alert">Couldn't load practice data: {phase.message}</div>;
  const {store, settings, items, states, problems, cardCount} = phase.session;

  async function grade(id: string, rating: Rating, confidence?: Confidence, elapsedMs = Date.now() - shownAt.current) {
    const now = Date.now();
    const {card, log} = gradeCard(states.get(id) ?? newCard(id, now), rating, now, settings.retention);
    await store.putCard(card);
    await store.addReview({...log, id: crypto.randomUUID(), elapsedMs, ...(confidence ? {confidence} : {})});
    states.set(id, card);
    setReviewed((n) => n + 1);
    setQueue((q) => requeue(q, id, card.due, now));
    setPos((p) => p + 1);
  }

  const later = (id: string) => {
    // defer once: a second "Later" just moves on, so the session can finish
    if (!deferred.has(id)) { setDeferred(new Set(deferred).add(id)); setQueue((q) => [...q, id]); }
    setHandled(new Set(handled).add(id));
    setPos((p) => p + 1);
  };

  if (!queue.length) {
    return phase.session.openedAny
      ? <div className={styles.empty}><p>Nothing due right now.</p><p>Come back later, or open another module in <Link to="/">Learn</Link>.</p></div>
      : <div className={styles.empty}><p>Open a module in Learn to unlock its cards.</p><p><Link className="button button--primary" to="/">Go to Learn</Link></p></div>;
  }
  if (pos >= queue.length) {
    return <div className={styles.empty}><p>Done for today — {reviewed} reviewed{handled.size > 0 && ` · ${count(handled.size, 're-solve')}`}.</p><p><Link to="/">Back to Learn</Link></p></div>;
  }

  const id = queue[pos];
  const problem = problems.get(id);
  const item = items.get(id)!; // undefined for a re-solve id, which is handled first
  return (
    <>
      <div className={styles.header}>
        <span data-testid="review-progress">{pos + 1} / {queue.length}</span>
        {problems.size > 0 && <span data-testid="queue-summary">{count(cardCount, 'card')} · {count(problems.size, 're-solve')}</span>}
        <span>{problem ? 'Problems' : TRACK_LABEL[item.track] ?? item.track}</span>
      </div>
      {problem ? (
        <ResolveCard key={`${pos}-${id}`} title={problem.title} difficulty={problem.difficulty} permalink={problem.permalink}
          onHandled={() => { setHandled(new Set(handled).add(id)); setPos((p) => p + 1); }} onLater={() => later(id)} />
      ) : item.type === 'card' ? (
        <ReviewCard key={`${pos}-${id}`} item={item} askConfidence={settings.confidencePrompt}
          previews={previews(states.get(id) ?? newCard(id, Date.now()), Date.now(), settings.retention)}
          onGraded={(r, c, ms) => void grade(id, r, c, ms)} />
      ) : (
        <div className={styles.quiz}>
          <QuizQuestion key={`${pos}-${id}`} qHtml={item.qHtml} options={item.options} answer={item.answer}
            explainHtml={item.explainHtml} onAnswer={setQuizResult} />
          {quizResult !== null && (
            <button type="button" className="button button--primary" autoFocus
              onClick={() => void grade(id, quizRating(quizResult))}>
              Next
            </button>
          )}
        </div>
      )}
    </>
  );
}

export default function TodayPage(): ReactNode {
  return (
    <Layout title="Today" description="Your spaced-repetition review queue">
      <main className={`container ${styles.page}`}>
        <h1>Today</h1>
        <BrowserOnly fallback={<p>Loading your reviews…</p>}>{() => <Today />}</BrowserOnly>
      </main>
      <BottomNav active="today" />
    </Layout>
  );
}
