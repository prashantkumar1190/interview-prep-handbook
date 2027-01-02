import React from 'react';
import styles from './ui.module.css';

export default function ProgressBar({value, label}: {value: number /* 0..1 */; label: string}) {
  const percent = Math.round(Math.min(1, Math.max(0, value || 0)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className={styles.progress}>
      <div style={{width: `${percent}%`}} />
    </div>
  );
}
