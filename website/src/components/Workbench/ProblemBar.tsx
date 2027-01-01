import React, {useEffect, useRef, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import type {ProblemRecord} from '../../core/store/types';
import {LABEL} from '../../data/usePatternGate';
import PatternGuess from '../PatternGuess';
import {Button, Pill} from '../ui';
import {useProblem} from './ProblemContext';
import styles from './styles.module.css';

const DIFFICULTY: Record<string, string> = {easy: 'Easy', medium: 'Medium', hard: 'Hard'};
const NEXT = ['back tomorrow if solved', 'back in 7 days if solved', 'back in 30 days if solved', 'mastered if solved'];

/** The re-solve ladder: 4 steps drawn, and always said in words (state is never shape or colour alone). */
function Track({record}: {record?: ProblemRecord}) {
  const mastered = record?.status === 'mastered';
  const step = record?.ladderStep ?? 0;
  const filled = mastered ? 4 : step + 1;
  return (
    <span className={styles.track} title="Re-solve schedule">
      <span aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i < filled ? styles.filled : undefined} />)}</span>
      {mastered ? 'Mastered' : NEXT[step]}
    </span>
  );
}

/** Header row, and on phones the pinned action bar. Difficulty and the title are in the server HTML; the pattern label is client-only (see usePatternGate). */
export default function ProblemBar({title}: {title: ReactNode}) {
  const {difficulty} = useDoc().frontMatter as {difficulty?: string};
  const {id, patterns, gate, record, outcome, error, canFinish, finish, narrow, hasStarter, setRunSlot} = useProblem();
  const verdict = useRef<HTMLSpanElement>(null);
  const feedback = gate.state === 'open' ? gate.feedback : undefined;
  // Check unmounts with the guess form: focus the verdict that replaced it rather than <body> (not on page load)
  const wasLocked = useRef(false);
  useEffect(() => {
    if (wasLocked.current && feedback && document.activeElement === document.body) verdict.current?.focus();
    wasLocked.current = gate.state === 'locked';
  }, [gate.state, feedback]);
  // aria-disabled rather than disabled: a disabled button drops keyboard focus to <body> the moment it records
  const giveUp = <Button key="failed" aria-disabled={!canFinish} onClick={() => canFinish && void finish('failed')}>Couldn't solve</Button>;
  const solved = <Button key="solved" aria-disabled={!canFinish} onClick={() => canFinish && void finish('solved')}>Solved</Button>;
  return (
    <div className={styles.bar} data-testid="problem-bar">
      <nav aria-label="Breadcrumb" className={styles.crumb}>
        <Link to="/practice/">Practice</Link> / {gate.state === 'open' && <>{LABEL.get(patterns[0]) ?? patterns[0]} / </>}
      </nav>
      {title}
      {difficulty && <Pill tone={difficulty as 'easy' | 'medium' | 'hard'}>{DIFFICULTY[difficulty] ?? difficulty}</Pill>}
      <Track record={record} />
      {/* part of the header on desktop; below 997 px CSS pins it to the bottom of the screen */}
      <div className={styles.actions} data-testid="actions">
        <span className={styles.status} role="status">{error || outcome}</span>
        {narrow && hasStarter && <span className={styles.runSlot} ref={setRunSlot} />}
        {narrow ? [solved, giveUp] : [giveUp, solved]}
      </div>
      {gate.state === 'locked' && <div className={styles.guess}><PatternGuess id={id} patterns={patterns} /></div>}
      <span role="status" tabIndex={-1} ref={verdict} className={styles.verdict}>{feedback && `${feedback.correct ? 'Correct' : 'Not quite'} — it's ${feedback.label}`}</span>
    </div>
  );
}
