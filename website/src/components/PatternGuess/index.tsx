import React, {useState} from 'react';
import PATTERNS from '../../../scripts/patterns.json';
import {submitGuess} from '../../data/usePatternGate';
import {Button} from '../ui';
import styles from './styles.module.css';

export default function PatternGuess({id, patterns}: {id: string; patterns: string[]}) {
  const [guess, setGuess] = useState(''); // no default: a preselected first option would be a free guess
  const [busy, setBusy] = useState(false);
  return (
    <form className={styles.form} onSubmit={(e) => { e.preventDefault(); setBusy(true); void submitGuess(id, guess, patterns).finally(() => setBusy(false)); }}>
      <label htmlFor={`guess-${id}`}>Which pattern fits?</label>
      <select id={`guess-${id}`} value={guess} required onChange={(e) => setGuess(e.target.value)}>
        <option value="" disabled>Choose a pattern</option>
        {PATTERNS.map((p) => <option key={p.slug} value={p.slug}>{p.label}</option>)}
      </select>
      <Button type="submit" variant="primary" disabled={busy}>Check</Button>
    </form>
  );
}
