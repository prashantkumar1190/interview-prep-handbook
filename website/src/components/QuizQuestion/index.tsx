import React, {useId, useState} from 'react';
import clsx from 'clsx';
import styles from './styles.module.css';

export interface QuizQuestionProps {
  qHtml: string; // sanitized at build time
  options: string[];
  answer: number;
  explainHtml: string; // sanitized at build time
  onAnswer?: (correct: boolean) => void;
}

/** Multiple choice: pick with radios (arrow keys move without committing), then Check. */
export default function QuizQuestion({qHtml, options, answer, explainHtml, onAnswer}: QuizQuestionProps) {
  const id = useId();
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = picked === answer;
  return (
    <div className={styles.quiz}>
      <div id={`${id}q`} className={styles.question} dangerouslySetInnerHTML={{__html: qHtml}} />
      <div role="radiogroup" aria-labelledby={`${id}q`} className={styles.options}>
        {options.map((option, i) => (
          <label key={i} className={clsx(styles.option, checked && i === answer && styles.right,
            checked && i === picked && !correct && styles.wrong)}>
            <input type="radio" name={id} checked={picked === i} disabled={checked} onChange={() => setPicked(i)} />
            <span>{option}</span>
            {checked && i === answer && <span className={styles.tag}>Correct answer</span>}
            {checked && i === picked && !correct && <span className={styles.tag}>Your answer</span>}
          </label>
        ))}
      </div>
      {!checked && (
        <button type="button" className={clsx('button button--primary', styles.check)} disabled={picked === null}
          onClick={() => { setChecked(true); onAnswer?.(picked === answer); }}>
          Check answer
        </button>
      )}
      <div aria-live="polite">
        {checked && (
          <>
            <p className={clsx(styles.verdict, correct ? styles.ok : styles.no)}>
              {correct ? 'Correct.' : `Not quite — the answer is “${options[answer]}”.`}
            </p>
            <div className={styles.explain} dangerouslySetInnerHTML={{__html: explainHtml}} />
          </>
        )}
      </div>
    </div>
  );
}
