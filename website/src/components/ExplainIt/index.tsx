import React, {useId, useRef, useState} from 'react';
import type {ProgressStore} from '../../core/store/types';
import styles from './styles.module.css';

/** Elaboration (spec §6): a free-text summary per module, autosaved to the device 500 ms after typing stops. */
export default function ExplainIt({store, moduleId, initial}: {store: ProgressStore; moduleId: string; initial?: string}) {
  const id = useId();
  const [text, setText] = useState(initial ?? '');
  const [status, setStatus] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const onChange = (value: string) => {
    setText(value);
    setStatus('');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      const record = await store.getModule(moduleId);
      await store.putModule({...record, id: moduleId, notes: value, updatedAt: Date.now()});
      setStatus('Saved');
    }, 500);
  };
  return (
    <section className={styles.explain}>
      <label htmlFor={`${id}t`} className={styles.label}>Explain it in your own words</label>
      <p id={`${id}h`} className={styles.hint}>Writing it out shows what you really understand. Kept on this device.</p>
      <textarea id={`${id}t`} aria-describedby={`${id}h`} rows={5} className={styles.box} value={text}
        onChange={(e) => onChange(e.target.value)} />
      <p aria-live="polite" className={styles.status}>{status}</p>
    </section>
  );
}
