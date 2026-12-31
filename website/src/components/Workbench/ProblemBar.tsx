import React, {type ReactNode} from 'react';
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

/** Header row. Difficulty and the title are in the server HTML; the pattern label is client-only (see usePatternGate). */
export default function ProblemBar({title}: {title: ReactNode}) {
  const {difficulty} = useDoc().frontMatter as {difficulty?: string};
  const {id, patterns, gate, record, storageOk, outcome, error, finishing, awaitingEditor, finish} = useProblem();
  const disabled = !storageOk || finishing || !!outcome || awaitingEditor;
  return (
    <div className={styles.bar} data-testid="problem-bar">
      <nav aria-label="Breadcrumb" className={styles.crumb}>
        <Link to="/practice/">Practice</Link> / {gate.state === 'open' && <>{LABEL.get(patterns[0]) ?? patterns[0]} / </>}
      </nav>
      {title}
      {difficulty && <Pill tone={difficulty as 'easy' | 'medium' | 'hard'}>{DIFFICULTY[difficulty] ?? difficulty}</Pill>}
      <Track record={record} />
      <span className={styles.status} role="status">{error || outcome}</span>
      <Button disabled={disabled} onClick={() => void finish('failed')}>Couldn't solve</Button>
      <Button disabled={disabled} kbd="⌘S" onClick={() => void finish('solved')}>Solved</Button>
      {gate.state === 'locked' && <div className={styles.guess}><PatternGuess id={id} patterns={patterns} /></div>}
      <span role="status">{gate.state === 'open' && gate.feedback && `${gate.feedback.correct ? 'Correct' : 'Not quite'} — it's ${gate.feedback.label}`}</span>
    </div>
  );
}
