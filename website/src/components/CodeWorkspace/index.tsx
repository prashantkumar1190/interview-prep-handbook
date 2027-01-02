import {lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useStorageSlot} from '@docusaurus/theme-common';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import LANGS from '../../../plugins/remark-code-tabs/langs.json';
import {missingPreferred} from '../LangTabs/missingPreferred';
import type {Lang} from '../../core/content-types/types';
import type {ProblemData} from '../../core/content-types/problem/types';
import {isDue} from '../../core/problems/ladder';
import {compareExamples} from '../../core/runner/compare';
import {wandbox} from '../../core/runner/wandbox';
import {RunnerError, type RunResult} from '../../core/runner/types';
import {getStore} from '../../data/store';
import {loadProblem} from '../../data/learningData';
import {useProblem} from '../Workbench/ProblemContext';
import {isSaveKey, modKey} from '../Workbench/useShortcuts';
import {blank} from '../../data/usePatternGate';
import {Button, Pill} from '../ui';
import styles from './styles.module.css';

// CodeMirror loads only on pages with a starter
const Editor = lazy(() => import('./Editor'));
const DRAFT_DELAY_MS = 1000;

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' || navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
}

export default function CodeWorkspace({id}: {id: string}): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const {editUrl} = useDoc().metadata;
  const [stored, prefSlot] = useStorageSlot('docusaurus.tab.lang');
  const [picked, setPicked] = useState<string | null>(null); // the slot is not reactive; this is the live choice
  const preferred = picked ?? stored;
  const [data, setData] = useState<ProblemData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const {record, outcome, clearOutcome, registerCode, serial, narrow, view, setView, runSlot} = useProblem(); // Solved / Couldn't solve live in the header
  const [storageOk, setStorageOk] = useState(true);
  const [ready, setReady] = useState(false); // record loaded: the editor can seed from the saved draft
  const [editorKey, setEditorKey] = useState(0);
  const [saveMsg, setSaveMsg] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [runError, setRunError] = useState('');
  const online = useOnline();
  const mod = modKey();

  const drafts = useRef<Partial<Record<Lang, string>>>({}); // latest text per language, in memory
  const pending = useRef<{lang: Lang; text: string} | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const abort = useRef<AbortController | null>(null);
  const editorBox = useRef<HTMLDivElement>(null);
  const outputBox = useRef<HTMLDivElement>(null);
  const focusOutput = useRef(false);

  useEffect(() => {
    let live = true;
    loadProblem(siteConfig.baseUrl, id).then((d) => live && setData(d), () => live && setLoadFailed(true));
    getStore().then((s) => s.getProblem(id)).then(
      (r) => { if (!live) return; drafts.current = {...r?.code}; setReady(true); },
      () => { if (live) { setStorageOk(false); setReady(true); } },
    );
    return () => { live = false; };
  }, [id, siteConfig.baseUrl]);

  const langs = LANGS.filter((l) => data?.starters[l.lang as Lang]);
  const available = langs.map((l) => l.lang);
  const lang = (available.includes(preferred ?? '') ? preferred : available[0]) as Lang | undefined;
  const starter = (lang && data?.starters[lang]) || '';

  // Read fresh before each write so other fields (attempts, ladder) are never clobbered.
  const saveDraft = useCallback((l: Lang, text: string, starterText: string) => serial(async () => {
    try {
      const store = await getStore();
      const rec = (await store.getProblem(id)) ?? blank(id);
      const code = {...rec.code};
      if (text === starterText) delete code[l]; else code[l] = text;
      await store.putProblem({...rec, code, updatedAt: Date.now()});
      setSaveMsg('Draft saved');
    } catch {
      setSaveMsg("Couldn't save your draft in this browser. Copy your code somewhere safe.");
    }
  }), [id, serial]);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const p = pending.current;
    pending.current = null;
    if (p && data) void saveDraft(p.lang, p.text, data.starters[p.lang] ?? '');
  }, [data, saveDraft]);
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); flush(); };
  }, [flush]);

  const onChange = (text: string) => {
    if (!lang) return;
    drafts.current[lang] = text;
    pending.current = {lang, text};
    setSaveMsg('');
    clearOutcome();
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, DRAFT_DELAY_MS);
  };
  const text = () => (lang ? drafts.current[lang] ?? starter : '');

  // Mod+S saves now (the page suppresses the browser's dialog); the latest render's values come through a ref
  const saveNow = useRef(() => {});
  saveNow.current = () => {
    if (!lang || !ready) return; // before the saved draft is read, the editor's text is only the starter
    clearTimeout(timer.current);
    pending.current = null;
    void saveDraft(lang, text(), starter);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (isSaveKey(e) && !e.repeat) saveNow.current(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // phones: the Result tab hides the editor, which would drop focus to the page
  const showResult = () => {
    focusOutput.current = narrow && !!editorBox.current?.contains(document.activeElement);
    setView('result');
  };
  useEffect(() => {
    if (view === 'result' && focusOutput.current) { focusOutput.current = false; outputBox.current?.focus(); }
  }, [view]);

  const doRun = () => {
    if (!lang || running || !online) return;
    const ctl = new AbortController();
    abort.current = ctl;
    setRunning(true);
    setRunError('');
    wandbox.run({lang, code: text(), signal: ctl.signal}).then(
      (r) => { setResult(r); setRunning(false); showResult(); },
      (e: unknown) => {
        setRunning(false);
        if (ctl.signal.aborted && !(e instanceof RunnerError)) return; // Stop pressed
        setRunError(e instanceof RunnerError ? e.message : 'Something went wrong running your code.');
        showResult();
      },
    );
  };
  // Stop unmounts when the run ends; if it had focus, hand focus back to Run rather than <body>
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !running && document.activeElement === document.body) document.querySelector<HTMLElement>('[data-run]')?.focus();
    wasRunning.current = running;
  }, [running]);
  const runRef = useRef(doRun);
  runRef.current = doRun;

  // The header's Solved takes the code from here once the editor shows; a draft save still pending would write
  // it back after the outcome. The getter reads the latest render through a ref, so it registers once.
  const take = useRef(() => ({lang: lang!, code: '', starter}));
  take.current = () => { clearTimeout(timer.current); pending.current = null; return {lang: lang!, code: text(), starter}; };
  const editorShown = !!lang && ready;
  useEffect(() => {
    if (!editorShown) return;
    registerCode(() => take.current());
    return () => registerCode(null);
  }, [editorShown, registerCode]);
  // an outcome was recorded: the draft is gone from the record, so start fresh from the starter
  useEffect(() => {
    if (!outcome || !lang) return;
    delete drafts.current[lang];
    setSaveMsg('');
    setEditorKey((k) => k + 1);
  }, [outcome]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loadFailed) return <p role="status">Couldn't load this problem's editor. Reload the page to try again.</p>;
  if (!data || !ready) return <p role="status">Loading editor…</p>;

  if (!lang) {
    return (
      <section className={styles.workspace} aria-label="Code workspace">
        <p className={styles.note}>No starter code yet{editUrl && <> — <a href={editUrl}>contribute</a></>}</p>
        {!storageOk && <p className={styles.note} role="status">Progress can't be saved in this browser.</p>}
      </section>
    );
  }
  const prev = [...(record?.attempts ?? [])].reverse().find((a) => a.lang === lang && a.code !== undefined);

  const pref = preferred ?? null;
  const prefLabel = LANGS.find((l) => l.lang === pref)?.label ?? pref;
  const due = record && isDue(record, Date.now()) && !outcome;
  const examples = result && result.stdout.trim() ? compareExamples(result.stdout, data.examples) : [];
  const passed = examples.filter((e) => e.pass).length;

  // in the header row on desktop; portaled into the pinned bar on phones
  const extras = (
    <>
      {!online && <span className={styles.note}>Run needs internet</span>}
      {running && <Button onClick={() => abort.current?.abort()}>Stop</Button>}
    </>
  );
  const runControls = (
    <>
      {/* phones: above the bar, so Stop never sits where Run was (a double tap) and the bar stays one row */}
      {narrow ? (running || !online) && <span className={styles.aside}>{extras}</span> : extras}
      {/* aria-disabled, not disabled: a disabled button drops keyboard focus to <body>; doRun refuses while running or offline */}
      <Button variant="primary" data-run kbd={narrow ? undefined : `${mod}↵`} onClick={doRun} aria-disabled={running || !online}>
        {narrow && running ? 'Running…' : 'Run'}
      </Button>
    </>
  );

  return (
    <section className={styles.workspace} aria-label="Code workspace">
      <div className={styles.head}>
        {langs.length > 1 ? (
          <label>
            <span className={styles.sr}>Language</span>
            <select value={lang} onChange={(e) => { flush(); prefSlot.set(e.target.value); setPicked(e.target.value); setEditorKey((k) => k + 1); }}>
              {langs.map((l) => <option key={l.lang} value={l.lang}>{l.label}</option>)}
            </select>
          </label>
        ) : <span>{langs[0].label}</span>}
        <span className={styles.note} role="status">{saveMsg}</span>
        <span className={styles.notice}>Code runs on wandbox.org — don't paste secrets.</span>
        {!narrow && runControls}
        {runSlot && narrow && createPortal(runControls, runSlot)}
      </div>
      <div className={styles.notes}>
        {!storageOk && <p role="status">Progress can't be saved in this browser. You can still run code.</p>}
        {missingPreferred(available, pref) && editUrl && <p>No {prefLabel} starter yet — <a href={editUrl}>contribute</a></p>}
        {due && <p role="status">Due for a re-solve. Start fresh; your last solution is below.</p>}
        <p>{mod}S saves. Esc then Tab leaves the editor.</p>
      </div>
      <div className={styles.editor} ref={editorBox}>
        <Suspense fallback={<p role="status">Loading editor…</p>}>
          <Editor key={`${lang}-${editorKey}`} lang={lang} initial={drafts.current[lang] ?? starter} onChange={onChange} onRun={() => runRef.current()} />
        </Suspense>
      </div>
      <div className={styles.output} ref={outputBox} data-testid="output" tabIndex={0} role="region" aria-label="Output">
        {runError && <p role="alert" className={styles.error}>{runError}</p>}
        {running && <p className={styles.muted}>Running on wandbox.org…</p>}
        {!running && !result && !runError && <p className={styles.muted}>Run your code to see its output here.</p>}
        {result && (
          <>
            <p data-testid="run-summary" className={styles.summary}>
              {examples.length > 0 && <Pill tone={passed === examples.length ? 'success' : 'danger'}>{passed} of {examples.length} pass</Pill>}
              <span className={styles.muted}>{result.ms} ms · exit code {result.exitCode ?? 'unknown'}</span>
            </p>
            {examples.length > 0 && (
              <ul data-testid="examples" className={styles.examples}>
                {examples.map((e, i) => (
                  <li key={i} className={e.pass ? styles.pass : styles.fail}>
                    <strong>{e.pass ? '✓' : '✗'} Example {i + 1}</strong>{' '}
                    {!e.pass && <>expected <code>{e.expected}</code>, </>}
                    got {e.actual === null ? 'no output' : <code>{e.actual}</code>}
                  </li>
                ))}
              </ul>
            )}
            {/* open by itself only when the cards can't tell the story: errors, or nothing printed */}
            <details className={styles.raw} open={!!result.stderr || !examples.length}>
              <summary>Raw output</summary>
              {result.stdout && <pre>{result.stdout}</pre>}
              {result.stderr && <><p className={styles.muted}>Errors</p><pre>{result.stderr}</pre></>}
              {!result.stdout && !result.stderr && <p className={styles.muted}>No output</p>}
              {result.truncated && <p className={styles.muted}>(output truncated)</p>}
            </details>
          </>
        )}
        {prev && (
          <details className={styles.raw}>
            <summary>Your previous solution</summary>
            <pre>{prev.code}</pre>
          </details>
        )}
      </div>
      <div className={styles.sr} role="status" aria-live="polite">
        {running ? 'Running…' : result ? `Run finished in ${result.ms} milliseconds.${examples.length ? ` ${passed} of ${examples.length} examples pass.` : ''}` : ''}
      </div>
    </section>
  );
}
