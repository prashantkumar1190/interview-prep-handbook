import React from 'react';
import Link from '@docusaurus/Link';
import styles from './styles.module.css';

interface Props {title: string; difficulty: string; permalink: string; onHandled: () => void; onLater: () => void}

/** A due re-solve in the Today queue. Never shows a pattern (pattern-hidden mode); grading happens on the problem page. */
export default function ResolveCard({title, difficulty, permalink, onHandled, onLater}: Props) {
  return (
    <div className={styles.card}>
      <p className={styles.title}>Re-solve · {title} · {difficulty}</p>
      <p className={styles.hint}>Start from a blank editor; mark Solved or Couldn't solve on the problem page.</p>
      <div className={styles.actions}>
        <Link className="button button--primary" to={permalink} onClick={onHandled}>Open workspace</Link>
        <button type="button" className="button button--secondary" onClick={onLater}>Later</button>
      </div>
    </div>
  );
}
