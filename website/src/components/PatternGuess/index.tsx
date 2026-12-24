import React, {useState} from 'react';
import PATTERNS from '../../../scripts/patterns.json';
import {submitGuess} from '../../data/usePatternGate';
import styles from './styles.module.css';

export default function PatternGuess({id, patterns}: {id: string; patterns: string[]}) {
  const [guess, setGuess] = useState(PATTERNS[0].slug);
  const [busy, setBusy] = useState(false);
  return (
    <form className={styles.form} onSubmit={(e) => { e.preventDefault(); setBusy(true); void submitGuess(id, guess, patterns).finally(() => setBusy(false)); }}>
      <label htmlFor={`guess-${id}`}>Which pattern fits?</label>
      <select id={`guess-${id}`} value={guess} onChange={(e) => setGuess(e.target.value)}>
        {PATTERNS.map((p) => <option key={p.slug} value={p.slug}>{p.label}</option>)}
      </select>
      <button type="submit" className="button button--primary" disabled={busy}>Check</button>
    </form>
  );
}
