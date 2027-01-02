// Pattern-hidden mode, client only: the server HTML never carries a pattern label, so the gate
// starts 'loading' (show nothing pattern-related) and settles once settings and the record are read.
import {useEffect, useState} from 'react';
import PATTERNS from '../../scripts/patterns.json';
import {getStore} from './store';
import {hasGuessed} from '../core/problems/practice';
import type {ProblemRecord} from '../core/store/types';

export const LABEL = new Map(PATTERNS.map((p) => [p.slug, p.label]));
export type Gate = {state: 'loading'} | {state: 'open'; feedback?: {correct: boolean; label: string}} | {state: 'locked'};

const subs = new Set<() => void>();
export const blank = (id: string): ProblemRecord => ({id, status: 'attempted', ladderStep: 0, attempts: [], code: {}, patternGuesses: [], updatedAt: Date.now()});

async function read(id: string, patterns: string[]): Promise<Gate> {
  try {
    const store = await getStore();
    const [settings, rec] = await Promise.all([store.getSettings(), store.getProblem(id)]);
    if (!settings.patternHidden) return {state: 'open'};
    if (!hasGuessed(rec)) return {state: 'locked'};
    const last = rec!.patternGuesses[rec!.patternGuesses.length - 1];
    return {state: 'open', feedback: {correct: patterns.includes(last.guess), label: LABEL.get(patterns[0]) ?? patterns[0]}};
  } catch {
    return {state: 'open'}; // no storage means no setting to honour
  }
}

export function usePatternGate(id: string, patterns: string[]): Gate {
  const [gate, setGate] = useState<Gate>({state: 'loading'});
  const key = patterns.join();
  useEffect(() => {
    let alive = true;
    const load = () => void read(id, patterns).then((g) => alive && setGate(g));
    load();
    subs.add(load);
    return () => { alive = false; subs.delete(load); };
  }, [id, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return gate;
}

/** Reads the record fresh and writes it once, so drafts and attempts saved elsewhere are kept. Run it inside the problem's `serial`. */
export async function submitGuess(id: string, guess: string, patterns: string[]): Promise<void> {
  const store = await getStore();
  const rec = (await store.getProblem(id)) ?? blank(id);
  const now = Date.now();
  await store.putProblem({...rec, patternGuesses: [...rec.patternGuesses, {ts: now, guess, correct: patterns.includes(guess)}], updatedAt: now});
  subs.forEach((f) => f());
}
