import React from 'react';
import clsx from 'clsx';
import {formatInterval, describeInterval, type Rating} from '../../core/srs/scheduler';
import styles from './styles.module.css';

const GRADES: Array<[Rating, string, string]> = [
  [1, 'Again', styles.again], [2, 'Hard', styles.hard], [3, 'Good', styles.good], [4, 'Easy', styles.easy],
];

/** Four grade buttons with the next interval on each (spec §6); keys 1–4 are handled by ReviewCard. */
export default function GradeBar({previews, onGrade}: {previews: Record<Rating, number>; onGrade: (r: Rating) => void}) {
  return (
    <div className={styles.bar} role="group" aria-label="How well did you recall it?">
      {GRADES.map(([r, label, tone]) => (
        <button key={r} type="button" className={clsx(styles.grade, tone)} onClick={() => onGrade(r)}
          aria-label={`${label}, next in ${describeInterval(previews[r])}`} aria-keyshortcuts={String(r)}>
          <span className={styles.label}>{label}</span>
          <span className={styles.interval}>{formatInterval(previews[r])}</span>
        </button>
      ))}
    </div>
  );
}
