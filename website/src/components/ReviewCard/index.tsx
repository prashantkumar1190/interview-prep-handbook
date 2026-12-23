import React, {useEffect, useRef, useState} from 'react';
import type {CardItem} from '../../core/content-types/types';
import type {Rating} from '../../core/srs/scheduler';
import GradeBar from '../GradeBar';
import ConfidencePicker, {type Confidence} from '../ConfidencePicker';
import styles from './styles.module.css';

interface Props {
  item: CardItem;
  previews: Record<Rating, number>;
  askConfidence: boolean;
  onGraded: (rating: Rating, confidence: Confidence | undefined, elapsedMs: number) => void;
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);

/** Question first; Space reveals the answer (focus moves to it); keys 1–4 grade (spec §6, §7.2). */
export default function ReviewCard({item, previews, askConfidence, onGraded}: Props) {
  const [revealed, setRevealed] = useState(false);
  const [confidence, setConfidence] = useState<Confidence>();
  const shownAt = useRef(Date.now());
  const answerRef = useRef<HTMLDivElement>(null);
  const grade = (r: Rating) => onGraded(r, confidence, Date.now() - shownAt.current);

  useEffect(() => { if (revealed) answerRef.current?.focus(); }, [revealed]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!revealed && e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); setRevealed(true); }
      if (revealed && /^[1-4]$/.test(e.key)) { e.preventDefault(); grade(Number(e.key) as Rating); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <article className={styles.card}>
      <div className={styles.question} dangerouslySetInnerHTML={{__html: item.qHtml}} />
      {!revealed && askConfidence && <ConfidencePicker value={confidence} onChange={setConfidence} />}
      {!revealed && (
        <button type="button" className="button button--primary button--lg" onClick={() => setRevealed(true)}
          aria-keyshortcuts="Space">
          Show answer <kbd className={styles.key}>Space</kbd>
        </button>
      )}
      <div aria-live="polite">
        {revealed && (
          <>
            <div ref={answerRef} tabIndex={-1} className={styles.answer} data-testid="review-answer"
              aria-label="Answer" role="region" dangerouslySetInnerHTML={{__html: item.aHtml}} />
            <GradeBar previews={previews} onGrade={grade} />
          </>
        )}
      </div>
    </article>
  );
}
