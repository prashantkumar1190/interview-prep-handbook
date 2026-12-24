import React from 'react';
import PATTERNS from '../../../scripts/patterns.json';
import styles from './styles.module.css';

const LABEL = new Map(PATTERNS.map((p) => [p.slug, p.label]));
const DIFFICULTY: Record<string, string> = {easy: 'Easy', medium: 'Medium', hard: 'Hard'};

/** Static (in the server HTML). Pattern tags live only here so hidden-pattern mode has one place to gate. */
export default function ProblemHeader({difficulty, patterns}: {difficulty: string; patterns: string[]}) {
  return (
    <div className={styles.header} data-testid="problem-header">
      <span className={styles.difficulty}>{DIFFICULTY[difficulty] ?? difficulty}</span>
      <ul className={styles.tags} aria-label="Patterns">
        {patterns.map((p) => <li key={p}>{LABEL.get(p) ?? p}</li>)}
      </ul>
    </div>
  );
}
