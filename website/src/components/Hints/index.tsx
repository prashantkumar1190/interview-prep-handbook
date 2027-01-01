import React, {useEffect, useRef} from 'react';
import {Button} from '../ui';
import {useProblem} from '../Workbench/ProblemContext';
import styles from './styles.module.css';

/** Progressive hints: one more per click (or H), announced politely. `items` is build-sanitized HTML (JSON array).
 *  The count lives in ProblemContext, shared with the tab label and the shortcut. */
export default function Hints({items}: {items: string}) {
  const hints: string[] = JSON.parse(items);
  const {gate, hints: {shown}, showHint} = useProblem();
  const last = useRef<HTMLDivElement>(null);
  // the last hint removes its button: focus the hint it revealed rather than <body>
  useEffect(() => { if (shown && document.activeElement === document.body) last.current?.focus(); }, [shown]);
  if (gate.state === 'locked') return <p>Guess the pattern to unlock hints</p>;
  return (
    <div>
      <div aria-live="polite">
        {hints.slice(0, shown).map((h, i) => (
          <div key={i} className={styles.hint} tabIndex={-1} ref={i === shown - 1 ? last : undefined}>
            <strong>Hint {i + 1}</strong>
            <div dangerouslySetInnerHTML={{__html: h}} />
          </div>
        ))}
      </div>
      {shown < hints.length && (
        <Button kbd="H" disabled={gate.state === 'loading'} onClick={showHint}>
          Show hint {shown + 1} of {hints.length}
        </Button>
      )}
    </div>
  );
}
