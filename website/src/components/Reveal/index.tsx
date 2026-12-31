import React, {type ReactNode} from 'react';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {usePatternGate} from '../../data/usePatternGate';
import styles from './styles.module.css';

/** Collapsed-by-default block (the approach and solution) so the user attempts the problem first. */
export default function Reveal({label, children}: {label: string; children: ReactNode}) {
  const {id, patterns} = useDoc().frontMatter as {id?: string; patterns?: string[]};
  const gate = usePatternGate(id ?? '', patterns ?? []);
  // the approach names the pattern; SSR/loading keep the closed block, hidden mode drops it from the DOM until a guess
  if (gate.state === 'locked') return <p>Guess the pattern to unlock the approach and solution</p>;
  return (
    <details className={styles.reveal}>
      <summary className={styles.summary}>{label}</summary>
      <div className={styles.body}>{children}</div>
    </details>
  );
}
