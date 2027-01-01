// One problem page's record and outcome, shared by the header (Solved / Couldn't solve) and the code pane.
// Every write to the record goes through `serial`, so none can write back a stale copy.
import React, {createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode} from 'react';
import {useStorageSlot} from '@docusaurus/theme-common';
import LANGS from '../../../plugins/remark-code-tabs/langs.json';
import type {Lang} from '../../core/content-types/types';
import type {ProblemRecord} from '../../core/store/types';
import {recordOutcome} from '../../core/problems/ladder';
import {getStore} from '../../data/store';
import {notifyProgress} from '../../data/progressEvent';
import {usePatternGate, type Gate} from '../../data/usePatternGate';

type CodeGetter = () => {lang: Lang; code: string; starter: string};
export type View = 'problem' | 'code' | 'result';
const NARROW = '(max-width: 996px)';
const onNarrow = (changed: () => void) => {
  const m = window.matchMedia(NARROW);
  m.addEventListener('change', changed);
  return () => m.removeEventListener('change', changed);
};

type Problem = {
  id: string;
  patterns: string[];
  gate: Gate;
  record?: ProblemRecord;
  storageOk: boolean;
  outcome: string;
  /** a failed outcome save; not an outcome, so the buttons stay enabled to retry */
  error: string;
  finishing: boolean;
  /** the outcome buttons may record now (finish itself has no re-entry guard) */
  canFinish: boolean;
  /** a page with a starter: the outcome waits for the editor, or it would be filed under the wrong language without the code */
  awaitingEditor: boolean;
  hasStarter: boolean;
  finish(o: 'solved' | 'failed'): Promise<void>;
  /** the code pane hands over its current code; calling the getter also cancels its pending draft save.
   *  Register once (not every render): each call re-renders the provider. */
  registerCode(get: CodeGetter | null): void;
  clearOutcome(): void;
  serial<T>(job: () => Promise<T>): Promise<T>;
  /** hints revealed so far, shared by the tab label, the H shortcut and the Hints pane */
  hints: {shown: number; total: number};
  /** reveals the next hint; false when there is none to show (all shown, or the pattern gate is not open) */
  showHint(): boolean;
  /** below 997 px: Problem · Code · Result tabs and the pinned action bar (false on the server) */
  narrow: boolean;
  /** the selected phone tab */
  view: View;
  setView(v: View): void;
  /** where the code pane puts Run in the pinned bar; null on desktop and before the header mounts */
  runSlot: HTMLElement | null;
  setRunSlot(el: HTMLElement | null): void;
};

const RESOLVE_TEXT = ['', 'tomorrow', 'in 7 days', 'in 30 days'];
function outcomeText(rec: ProblemRecord, outcome: 'solved' | 'failed') {
  if (outcome === 'failed') return "Couldn't solve — re-solve tomorrow";
  return rec.status === 'mastered' ? 'Mastered' : `Solved — re-solve ${RESOLVE_TEXT[rec.ladderStep]}`;
}

const Ctx = createContext<Problem | null>(null);

export function useProblem(): Problem {
  const p = useContext(Ctx);
  if (!p) throw new Error('useProblem needs a ProblemProvider');
  return p;
}

export function ProblemProvider({id, patterns, hasStarter, hintTotal, children}: {
  id: string; patterns: string[]; hasStarter: boolean; hintTotal: number; children: ReactNode;
}) {
  const gate = usePatternGate(id, patterns);
  const narrow = useSyncExternalStore(onNarrow, () => window.matchMedia(NARROW).matches, () => false);
  const [view, setView] = useState<View>('problem');
  const [runSlot, setRunSlot] = useState<HTMLElement | null>(null);
  const [preferred] = useStorageSlot('docusaurus.tab.lang');
  const [record, setRecord] = useState<ProblemRecord | undefined>();
  const [storageOk, setStorageOk] = useState(true);
  const [outcome, setOutcome] = useState('');
  const [error, setError] = useState('');
  const [finishing, setFinishing] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const getCode = useRef<CodeGetter | null>(null);
  const [codeReady, setCodeReady] = useState(false);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const serial = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const run = chain.current.then(job, job);
    chain.current = run.catch(() => undefined);
    return run;
  }, []);

  useEffect(() => {
    let live = true;
    getStore().then((s) => s.getProblem(id)).then((r) => live && setRecord(r), () => live && setStorageOk(false));
    return () => { live = false; };
  }, [id]);

  const finish = async (o: 'solved' | 'failed') => {
    // with no starter, the attempt is filed under the reader's language (no code)
    const fallback = (LANGS.some((l) => l.lang === preferred) ? preferred : 'java') as Lang;
    const {lang, code, starter} = getCode.current?.() ?? {lang: fallback, code: '', starter: ''};
    setFinishing(true); // one outcome per attempt: a double-click must not climb two ladder steps
    await serial(async () => {
      try {
        const store = await getStore();
        const next = recordOutcome(await store.getProblem(id), id, o, lang, Date.now());
        // an untouched starter is not a solution worth showing later
        const attempts = code && code !== starter ? next.attempts.map((a, i) => (i === next.attempts.length - 1 ? {...a, code} : a)) : next.attempts;
        const {[lang]: _gone, ...rest} = next.code;
        const saved = {...next, attempts, code: rest};
        await store.putProblem(saved);
        setRecord(saved);
        setError('');
        setOutcome(outcomeText(saved, o));
        notifyProgress();
      } catch {
        setError("Couldn't save your result in this browser.");
      }
    });
    setFinishing(false);
  };

  const awaitingEditor = hasStarter && !codeReady;
  const value: Problem = {
    id, patterns, gate, narrow, view, setView, runSlot, setRunSlot, record, storageOk, outcome, error, finishing, finish, serial, awaitingEditor, hasStarter,
    canFinish: storageOk && !finishing && !outcome && !awaitingEditor,
    hints: {shown: hintsShown, total: hintTotal},
    showHint: () => {
      if (gate.state !== 'open' || hintsShown >= hintTotal) return false;
      setHintsShown((n) => Math.min(n + 1, hintTotal));
      return true;
    },
    registerCode: useCallback((get: CodeGetter | null) => { getCode.current = get; setCodeReady(!!get); }, []),
    clearOutcome: useCallback(() => setOutcome(''), []),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
