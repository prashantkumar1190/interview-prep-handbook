import React, {useState} from 'react';
import type {CardItem} from '../../core/content-types/types';
import {gradeCard, newCard, previews} from '../../core/srs/scheduler';
import type {ModulePractice} from '../../data/useModulePractice';
import ReviewCard from '../ReviewCard';
import MasteryMeter from '../MasteryMeter';
import styles from './styles.module.css';

type Ready = Extract<ModulePractice, {kind: 'ready'}>;

function Pretest({practice, cards, onDone}: {practice: Ready; cards: CardItem[]; onDone: () => void}) {
  const [i, setI] = useState(0);
  if (i >= cards.length) return <p role="status" className={styles.pretest}>Pretest done. Read on — the answers are in this page.</p>;
  const card = cards[i];
  const {store, settings} = practice;
  return (
    <section aria-label="Pretest" className={styles.pretest}>
      <p>Guessing first helps you remember the answer when you read it — wrong answers are expected.</p>
      <p className={styles.count}>{i + 1} / {cards.length}</p>
      <ReviewCard key={card.id} item={card} askConfidence={false}
        previews={previews(newCard(card.id, Date.now()), Date.now(), settings.retention)}
        onGraded={async (rating, _confidence, elapsedMs) => {
          const now = Date.now();
          const {card: graded, log} = gradeCard(newCard(card.id, now), rating, now, settings.retention);
          await store.putCard(graded);
          await store.addReview({...log, id: crypto.randomUUID(), elapsedMs});
          if (i === cards.length - 1) {
            const record = await store.getModule(practice.record.id);
            await store.putModule({...record, id: practice.record.id, pretestAt: now, updatedAt: now});
            onDone();
          }
          setI(i + 1);
        }} />
    </section>
  );
}

/** Above each handbook module: time, recall-based mastery, and the pretest offer (spec §5 module header). */
export default function ModuleHeader({practice, minutes, editUrl, onChange}:
  {practice: ModulePractice; minutes?: number; editUrl?: string; onChange: () => void}) {
  const [pretestOpen, setPretestOpen] = useState(false);
  const ready = practice.kind === 'ready' ? practice : null;
  // skip questions already answered (an abandoned pretest, or seen in Today): re-grading would reset them
  const pretestCards = ready?.data?.cards.filter((c) => c.kind === 'pretest' && !ready.states.has(c.id)) ?? [];
  const offerPretest = ready && pretestCards.length > 0 && !ready.record.pretestAt;
  return (
    <>
      <div className={styles.header} data-testid="module-header">
        {minutes ? <span><span aria-hidden="true">⏱ </span>{minutes} min</span> : null}
        {ready?.data && <MasteryMeter level={ready.mastery.level} pct={ready.mastery.pct} />}
        {ready && !ready.data && editUrl && <a href={editUrl}>No practice cards yet — contribute</a>}
        {offerPretest && !pretestOpen && (
          <button type="button" className="button button--outline button--primary button--sm" onClick={() => setPretestOpen(true)}>
            Take the {pretestCards.length}-question pretest
          </button>
        )}
      </div>
      {ready && pretestOpen && <Pretest practice={ready} cards={pretestCards} onDone={onChange} />}
    </>
  );
}
