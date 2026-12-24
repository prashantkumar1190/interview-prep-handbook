import React from 'react';
import PatternGuess from '../PatternGuess';
import {LABEL, usePatternGate} from '../../data/usePatternGate';
import styles from './styles.module.css';

const DIFFICULTY: Record<string, string> = {easy: 'Easy', medium: 'Medium', hard: 'Hard'};

/** Difficulty is in the server HTML. Pattern tags and the guess feedback are client-only (see usePatternGate), so hidden mode has one gate. */
export default function ProblemHeader({id, difficulty, patterns}: {id: string; difficulty: string; patterns: string[]}) {
  const gate = usePatternGate(id, patterns);
  return (
    <>
      <div className={styles.header} data-testid="problem-header">
        <span className={styles.difficulty}>{DIFFICULTY[difficulty] ?? difficulty}</span>
        {gate.state === 'open' && (
          <ul className={styles.tags} aria-label="Patterns">
            {patterns.map((p) => <li key={p}>{LABEL.get(p) ?? p}</li>)}
          </ul>
        )}
      </div>
      {gate.state === 'locked' && <PatternGuess id={id} patterns={patterns} />}
      <div role="status">{gate.state === 'open' && gate.feedback && `${gate.feedback.correct ? 'Correct' : 'Not quite'} — it's ${gate.feedback.label}`}</div>
    </>
  );
}
