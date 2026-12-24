import React, {useState} from 'react';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {usePatternGate} from '../../data/usePatternGate';
import styles from './styles.module.css';

/** Progressive hints: one more per click, announced politely. `items` is build-sanitized HTML (JSON array). */
export default function Hints({items}: {items: string}) {
  const hints: string[] = JSON.parse(items);
  const [shown, setShown] = useState(0);
  const {id, patterns} = useDoc().frontMatter as {id?: string; patterns?: string[]};
  const gate = usePatternGate(id ?? '', patterns ?? []);
  if (gate.state === 'locked') return <p>Guess the pattern to unlock hints</p>;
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
        <button type="button" className={styles.button} disabled={gate.state === 'loading'} onClick={() => setShown(shown + 1)}>
          Show hint {shown + 1} of {hints.length}
        </button>
      )}
    </div>
  );
}
