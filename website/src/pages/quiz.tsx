// Free practice: this page never touches the store, so answers can't move reviews, limits or mastery.
import React, {useCallback, useEffect, useRef, useState, type ReactNode} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useHistory, useLocation} from '@docusaurus/router';
import tracks from '../../scripts/tracks.json';
import type {ManifestModule, QuizItem} from '../core/content-types/types';
import {seededShuffle} from '../core/quiz/shuffle';
import {startOfLocalDay} from '../core/srs/day';
import {loadManifest, loadModule} from '../data/learningData';
import BottomNav from '../components/BottomNav';
import QuizQuestion from '../components/QuizQuestion';
import {Button, Card, ProgressBar} from '../components/ui';
import styles from './quiz.module.css';

const TRACKS = Object.entries(tracks).sort(([, a], [, b]) => a.position - b.position);
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

function Hub({topics, onStart, takeFocus}: {topics: ManifestModule[]; onStart(topic: string): void; takeFocus: boolean}): ReactNode {
  const total = topics.reduce((n, m) => n + m.quizzes, 0);
  const summary = useRef<HTMLParagraphElement>(null);
  // an effect, not a ref callback: it runs after the theme moves focus to the skip link on the URL change
  useEffect(() => { if (takeFocus) summary.current?.focus(); }, []);
  return (
    <>
      <div className={styles.summary}>
        <p className={styles.muted} tabIndex={-1} ref={summary}>{count(total, 'question')} across {count(topics.length, 'topic')}</p>
        <Button variant="primary" onClick={() => onStart('all')}>Start all</Button>
      </div>
      <div data-testid="quiz-topics">
        {TRACKS.map(([key, {label}]) => {
          const inTrack = topics.filter((m) => m.track === key);
          if (!inTrack.length) return null;
          return (
            <section key={key}>
              <h2>{label}</h2>
              <ul className={styles.grid}>
                {inTrack.map((m) => (
                  <li key={m.id}>
                    <button type="button" className={styles.topic} onClick={() => onStart(m.id)}>
                      <Card as="span" className={styles.card}>
                        <strong>{m.title}</strong>
                        <span className={styles.muted}>{label}</span>
                        <span className={styles.muted}>{count(m.quizzes, 'question')}</span>
                      </Card>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function Run({questions, onRestart}: {questions: QuizItem[]; onRestart(): void}): ReactNode {
  const [pos, setPos] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  // each question's heading is a new element (keyed), so it takes focus as it appears
  const focus = useCallback((el: HTMLHeadingElement | null) => el?.focus(), []);

  if (pos >= questions.length) {
    return (
      <Card className={styles.end}>
        <h2 ref={focus} tabIndex={-1}>You got {score} of {questions.length}</h2>
        <div className={styles.actions}>
          <Button variant="primary" onClick={onRestart}>Try again</Button>
          <Link className={styles.back} to="/quiz">Back to quizzes</Link>
        </div>
      </Card>
    );
  }
  const q = questions[pos];
  return (
    <>
      <h2 key={pos} ref={focus} tabIndex={-1}>Question {pos + 1} of {questions.length}</h2>
      <ProgressBar value={(pos + Number(answered)) / questions.length} label="Quiz progress" />
      <QuizQuestion key={`q${pos}`} qHtml={q.qHtml} options={q.options} answer={q.answer} explainHtml={q.explainHtml}
        onAnswer={(correct) => { setAnswered(true); if (correct) setScore((s) => s + 1); }} />
      {answered && <Button variant="primary" autoFocus onClick={() => { setAnswered(false); setPos((p) => p + 1); }}>Next</Button>}
    </>
  );
}

function Session({baseUrl, ids, title, shuffle}: {baseUrl: string; ids: string[]; title: string; shuffle: boolean}): ReactNode {
  const [questions, setQuestions] = useState<QuizItem[]>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    Promise.all(ids.map((id) => loadModule(baseUrl, id))).then((modules) => {
      const all = modules.flatMap((m) => m.quizzes);
      setQuestions(shuffle ? seededShuffle(all, startOfLocalDay(Date.now())) : all);
    }, (e: Error) => setError(e.message));
    // the parent keys this component by topic: the questions load once
  }, []);

  return (
    <div className={styles.session}>
      <p className={styles.muted}>{title}</p>
      {error ? <div className="alert alert--danger" role="alert">Couldn't load the questions: {error}</div>
        : !questions ? <p>Loading questions…</p>
          : <Run key={attempt} questions={questions} onRestart={() => setAttempt((n) => n + 1)} />}
    </div>
  );
}

function Quiz({baseUrl}: {baseUrl: string}): ReactNode {
  const history = useHistory();
  const topic = new URLSearchParams(useLocation().search).get('topic');
  const [topics, setTopics] = useState<ManifestModule[]>();
  const [error, setError] = useState('');
  // back from a session, the link that was pressed is gone: focus lands on the hub, not <body>
  const inSession = useRef(false);
  useEffect(() => {
    loadManifest(baseUrl).then((m) => setTopics(m.modules.filter((x) => x.quizzes > 0)), (e: Error) => setError(e.message));
  }, [baseUrl]);
  const sessionShown = !!topics && (topic === 'all' ? topics.length > 0 : topics.some((m) => m.id === topic));
  useEffect(() => { inSession.current = sessionShown; });

  if (error) return <div className="alert alert--danger" role="alert">Couldn't load the quizzes: {error}</div>;
  if (!topics) return <p>Loading quizzes…</p>;
  const chosen = topic === 'all' ? topics : topics.filter((m) => m.id === topic);
  // no topic, or one that doesn't exist: the hub
  if (!chosen.length) return <Hub topics={topics} takeFocus={inSession.current} onStart={(id) => history.push({search: `?topic=${id}`})} />;
  return (
    <Session key={topic} baseUrl={baseUrl} ids={chosen.map((m) => m.id)} shuffle={topic === 'all'}
      title={topic === 'all' ? 'All topics' : chosen[0].title} />
  );
}

export default function QuizPage(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    <Layout title="Quizzes" description="Multiple-choice questions by topic, for free practice">
      <main className={`container ${styles.page}`}>
        <h1>Quizzes</h1>
        <BrowserOnly fallback={<p>Loading quizzes…</p>}>{() => <Quiz baseUrl={siteConfig.baseUrl} />}</BrowserOnly>
      </main>
      <BottomNav />
    </Layout>
  );
}
