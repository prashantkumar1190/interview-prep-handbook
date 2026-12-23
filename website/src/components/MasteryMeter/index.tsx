import React from 'react';
import {MASTERY_LABEL, type MasteryLevel} from '../../core/mastery/mastery';
import styles from './styles.module.css';

const TONE: Partial<Record<MasteryLevel, number>> = {learning: 1, familiar: 2, proficient: 3, mastered: 4};

/** Five segments plus a text label: state is never shown by colour alone (spec §7.1). */
/** `name` is what is measured ("Caching"), so a page full of meters stays tellable apart for screen readers. */
export default function MasteryMeter({level, pct, name}: {level: MasteryLevel; pct: number; name?: string}) {
  const label = MASTERY_LABEL[level];
  const filled = level === 'not-started' ? 0 : Math.max(1, Math.ceil(pct / 20));
  return (
    <span className={styles.meter}>
      <span role="meter" aria-label={name ? `${name} mastery` : 'Mastery'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
        aria-valuetext={`${label}, ${pct}%`} className={styles.segments}>
        {Array.from({length: 5}, (_, i) => (
          <span key={i} className={styles.segment}
            style={i < filled ? {background: `var(--c-mastery-${TONE[level] ?? 1})`} : undefined} />
        ))}
      </span>
      <span aria-hidden="true">{label} · {pct}%</span>
    </span>
  );
}
