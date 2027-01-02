import React, {useCallback, useEffect, useId, useRef, useState, type ReactNode} from 'react';
import {getStore} from '../../data/store';
import {blank} from '../../data/usePatternGate';
import {useProblem} from './ProblemContext';
import styles from './styles.module.css';

export const TAB_LABEL: Record<string, string> = {problem: 'Problem', hints: 'Hints', solution: 'Solution', notes: 'Notes'};
const SAVE_DELAY_MS = 1000;

/** One tab's content. `data-pane` lets a URL hash find the tab that holds a heading. */
export default function Pane({tab, children}: {tab: string; children?: ReactNode}) {
  const {gate, narrow} = useProblem();
  if (tab === 'notes') return <div data-pane={tab}><Notes /></div>;
  if (tab !== 'solution') return <div data-pane={tab}>{children}</div>;
  // The approach names the pattern. SSR and loading keep it in the HTML (search) but hidden, so even an open
  // Solution tab shows nothing until the gate settles; hidden mode then drops it until a guess.
  // Stacked under the statement, it stays collapsed so the reader attempts the problem first.
  if (gate.state === 'open') {
    return <div data-pane={tab}>{narrow ? <details className={styles.reveal}><summary>Show approach and solution</summary>{children}</details> : children}</div>;
  }
  if (gate.state === 'locked') return <div data-pane={tab}><p>Guess the pattern to unlock the approach and solution</p></div>;
  return <div data-pane={tab} hidden>{children}</div>;
}

/** The reader's own notes on this problem, saved a second after typing stops (and on leaving the page).
 *  Each save reads the record fresh inside the shared chain, so drafts and outcomes are never written back stale. */
function Notes() {
  const {id, serial, storageOk} = useProblem();
  const field = useId();
  const [text, setText] = useState<string | null>(null); // null until the saved notes are read
  const [msg, setMsg] = useState('');
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    let live = true;
    getStore().then((s) => s.getProblem(id)).then((r) => live && setText(r?.notes ?? ''), () => live && setText(''));
    return () => { live = false; };
  }, [id]);

  const save = useCallback(() => {
    clearTimeout(timer.current);
    const notes = pending.current;
    pending.current = null;
    if (notes === null) return;
    void serial(async () => {
      try {
        const store = await getStore();
        const rec = (await store.getProblem(id)) ?? blank(id);
        await store.putProblem({...rec, notes, updatedAt: Date.now()});
        setMsg('Saved');
      } catch {
        setMsg("Couldn't save your notes in this browser. Copy them somewhere safe.");
      }
    });
  }, [id, serial]);
  useEffect(() => {
    window.addEventListener('pagehide', save);
    return () => { window.removeEventListener('pagehide', save); save(); };
  }, [save]);

  return (
    <div className={styles.notes}>
      <label htmlFor={field}>Notes</label>
      <textarea id={field} value={text ?? ''} disabled={text === null || !storageOk} rows={12}
        onChange={(e) => {
          setText(e.target.value);
          pending.current = e.target.value;
          setMsg('');
          clearTimeout(timer.current);
          timer.current = setTimeout(save, SAVE_DELAY_MS);
        }} />
      <p className={styles.notesStatus} role="status">{storageOk ? msg : "Notes can't be saved in this browser."}</p>
    </div>
  );
}
