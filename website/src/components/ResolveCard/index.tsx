import React from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {Button, Card} from '../ui';
import ui from '../ui/ui.module.css';
import styles from './styles.module.css';

interface Props {title: string; difficulty: string; permalink: string; onHandled: () => void; onLater: () => void}

/** A due re-solve in the Today queue. Never shows a pattern (pattern-hidden mode); grading happens on the problem page. */
export default function ResolveCard({title, difficulty, permalink, onHandled, onLater}: Props) {
  return (
    <Card>
      <p className={styles.title}>Re-solve · {title} · {difficulty}</p>
      <p className={styles.hint}>Start from a blank editor; mark Solved or Couldn't solve on the problem page.</p>
      <div className={styles.actions}>
        <Link className={clsx(ui.button, ui.primary)} to={permalink} onClick={onHandled}>Open workspace</Link>
        <Button onClick={onLater}>Later</Button>
      </div>
    </Card>
  );
}
