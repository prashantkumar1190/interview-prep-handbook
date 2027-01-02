import React, {useEffect, useRef, useState, type ReactNode} from 'react';
import clsx from 'clsx';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import tracks from '../../scripts/tracks.json';
import {quizRating} from '../core/content-types/quiz/review';
import {requeue} from '../core/srs/queue';
import {gradeCard, newCard, previews, type Rating} from '../core/srs/scheduler';
import {notifyProgress} from '../data/progressEvent';
import {StorageUnavailableError} from '../data/store';
import {loadTodayPlan, type TodayPlan} from '../data/todayPlan';
import ResolveCard from '../components/ResolveCard';
import ReviewCard from '../components/ReviewCard';
import QuizQuestion from '../components/QuizQuestion';
import BottomNav from '../components/BottomNav';
import StorageNotice from '../components/StorageNotice';
import {Button, Card} from '../components/ui';
import ui from '../components/ui/ui.module.css';
import type {Confidence} from '../components/ConfidencePicker';
import styles from './today.module.css';

const TRACK_LABEL: Record<string, string> = Object.fromEntries(Object.entries(tracks).map(([k, v]) => [k, v.label]));

type Phase = {kind: 'loading'} | {kind: 'unavailable'; message: string} | {kind: 'error'; message: string} | {kind: 'ready'; session: TodayPlan};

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
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadTodayPlan(siteConfig.baseUrl).then(
      (session) => { setQueue(session.queue); setPhase({kind: 'ready', session}); },
      (e: Error) => setPhase(e instanceof StorageUnavailableError ? {kind: 'unavailable', message: e.message} : {kind: 'error', message: e.message}),
    );
  }, [siteConfig.baseUrl]);
  useEffect(() => { shownAt.current = Date.now(); setQuizResult(null); }, [pos]);
  // the answered card unmounts with focus inside it: move focus to what replaced it, not <body>
  useEffect(() => { if (pos > 0 && document.activeElement === document.body) stage.current?.focus(); }, [pos]);

  if (phase.kind === 'loading') return <p>Loading your reviews…</p>;
  if (phase.kind === 'unavailable') return <StorageNotice message={phase.message} />;
  if (phase.kind === 'error') return <div className="alert alert--danger" role="alert">Couldn't load practice data: {phase.message}</div>;
  const {store, settings, items, states, problems, cardCount} = phase.session;

  async function grade(id: string, rating: Rating, confidence?: Confidence, elapsedMs = Date.now() - shownAt.current) {
    const now = Date.now();
    const {card, log} = gradeCard(states.get(id) ?? newCard(id, now), rating, now, settings.retention);
    await store.putCard(card);
    await store.addReview({...log, id: crypto.randomUUID(), elapsedMs, ...(confidence ? {confidence} : {})});
    notifyProgress();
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
    notifyProgress();
  };

  if (!queue.length) {
    return phase.session.openedAny
      ? <Card className={styles.empty}><p>Nothing due right now.</p><p>Come back later, or open another module in <Link className={styles.inline} to="/">Learn</Link>.</p></Card>
      : <Card className={styles.empty}><p>Open a module in Learn to unlock its cards.</p><p><Link className={clsx(ui.button, ui.primary)} to="/">Go to Learn</Link></p></Card>;
  }
  if (pos >= queue.length) {
    return <div ref={stage} tabIndex={-1} className={styles.stage}><Card className={styles.empty}><p>Done for today — {reviewed} reviewed{handled.size > 0 && ` · ${count(handled.size, 're-solve')}`}.</p><p><Link className={styles.inline} to="/">Back to Learn</Link></p></Card></div>;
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
      <div ref={stage} tabIndex={-1} className={styles.stage}>
        {problem ? (
          <ResolveCard key={`${pos}-${id}`} title={problem.title} difficulty={problem.difficulty} permalink={problem.permalink}
            onHandled={() => { setHandled(new Set(handled).add(id)); setPos((p) => p + 1); }} onLater={() => later(id)} />
        ) : item.type === 'card' ? (
          <ReviewCard key={`${pos}-${id}`} item={item} askConfidence={settings.confidencePrompt}
            previews={previews(states.get(id) ?? newCard(id, Date.now()), Date.now(), settings.retention)}
            onGraded={(r, c, ms) => void grade(id, r, c, ms)} />
        ) : (
          <div>
            <QuizQuestion key={`${pos}-${id}`} qHtml={item.qHtml} options={item.options} answer={item.answer}
              explainHtml={item.explainHtml} onAnswer={setQuizResult} />
            {quizResult !== null && (
              <Button variant="primary" autoFocus onClick={() => void grade(id, quizRating(quizResult))}>
                Next
              </Button>
            )}
          </div>
        )}
      </div>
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
