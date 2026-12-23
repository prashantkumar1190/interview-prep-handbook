import React, {useId} from 'react';
import styles from './styles.module.css';

export type Confidence = 'guess' | 'unsure' | 'sure';
const OPTIONS: Array<[Confidence, string]> = [['guess', 'Guess'], ['unsure', 'Unsure'], ['sure', 'Sure']];

/** Optional "how sure are you?" before reveal, for calibration (spec §6). Native radios: arrow keys work. */
export default function ConfidencePicker({value, onChange}: {value?: Confidence; onChange: (c: Confidence) => void}) {
  const name = useId();
  return (
    <fieldset className={styles.picker}>
      <legend>How sure are you?</legend>
      {OPTIONS.map(([v, label]) => (
        <label key={v} className={styles.option}>
          <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
