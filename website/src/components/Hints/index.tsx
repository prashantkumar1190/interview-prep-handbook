import React, {useState} from 'react';
import styles from './styles.module.css';

/** Progressive hints: one more per click, announced politely. `items` is build-sanitized HTML (JSON array). */
export default function Hints({items}: {items: string}) {
  const hints: string[] = JSON.parse(items);
  const [shown, setShown] = useState(0);
  return (
    <div>
      <div aria-live="polite">
        {hints.slice(0, shown).map((h, i) => (
          <div key={i} className={styles.hint}>
            <strong>Hint {i + 1}</strong>
            <div dangerouslySetInnerHTML={{__html: h}} />
          </div>
        ))}
      </div>
      {shown < hints.length && (
        <button type="button" className={styles.button} onClick={() => setShown(shown + 1)}>
          Show hint {shown + 1} of {hints.length}
        </button>
      )}
    </div>
  );
}
