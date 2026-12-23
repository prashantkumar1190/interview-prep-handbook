import React, {Children, isValidElement, type ReactNode} from 'react';
import styles from './styles.module.css';

/** A **Q:** card on a handbook page: question visible, answer collapsed until opened (recall first). */
export default function PageCard({children, kind}: {children: ReactNode; id?: string; kind?: string}) {
  const [question, ...answer] = Children.toArray(children);
  // the question arrives as a <p>; <summary> only allows phrasing content, so unwrap it
  const q = isValidElement<{children?: ReactNode}>(question) ? question.props.children : question;
  return (
    <details className={styles.card} data-kind={kind}>
      <summary className={styles.question}>{q}</summary>
      <div className={styles.answer}>{answer}</div>
    </details>
  );
}
