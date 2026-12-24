import React, {type ReactNode} from 'react';
import styles from './styles.module.css';

/** Collapsed-by-default block (the approach and solution) so the user attempts the problem first. */
export default function Reveal({label, children}: {label: string; children: ReactNode}) {
  return (
    <details className={styles.reveal}>
      <summary className={styles.summary}>{label}</summary>
      <div className={styles.body}>{children}</div>
    </details>
  );
}
