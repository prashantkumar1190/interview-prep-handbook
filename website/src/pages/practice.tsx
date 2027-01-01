import React, {useEffect, useState, type ReactNode} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useStorageSlot} from '@docusaurus/theme-common';
import {LANGS, type Lang} from '../core/content-types/types';
import type {ManifestProblem} from '../core/content-types/problem/types';
import type {ProblemRecord, ProgressStore} from '../core/store/types';
import {filterProblems, groupProblems, NO_FILTER, statusOf, type Filter, type Status, type StatusFilter} from '../core/problems/practice';
import {recordOutcome} from '../core/problems/ladder';
import {getStore, StorageUnavailableError} from '../data/store';
import {loadManifest} from '../data/learningData';
import {notifyProgress} from '../data/progressEvent';
import BottomNav from '../components/BottomNav';
import StorageNotice from '../components/StorageNotice';
import {Card, Pill, ProgressBar, SegmentedControl} from '../components/ui';
import styles from './practice.module.css';

const STATUS_TEXT: Record<Status, string> = {'not-started': '', attempted: '', due: 'Due today', solved: 'Solved', mastered: 'Mastered'};
const STATUSES: {value: StatusFilter; label: string}[] = [
  {value: 'all', label: 'All'}, {value: 'not-started', label: 'Not started'}, {value: 'due', label: 'Due'}, {value: 'solved', label: 'Solved'},
];
const DIFFICULTIES = [{value: 'easy', label: 'Easy'}, {value: 'medium', label: 'Medium'}, {value: 'hard', label: 'Hard'}] as const;
const DIFFICULTY_LABEL = {easy: 'Easy', medium: 'Medium', hard: 'Hard'};

// ever solved, including when it is due again or the last attempt failed
const isSolved = (rec: ProblemRecord | undefined) => rec?.status === 'solved' || rec?.status === 'mastered';

interface Data {store: ProgressStore; problems: ManifestProblem[]; recs: Map<string, ProblemRecord>; hidden: boolean; now: number; dueAtLoad: Set<string>}
type Phase = {kind: 'loading'} | {kind: 'unavailable'; message: string} | {kind: 'error'; message: string} | {kind: 'ready'; data: Data};

function Row({problem: p, store, rec, now, onRecord}: {
  problem: ManifestProblem; store: ProgressStore; rec: ProblemRecord | undefined; now: number; onRecord(rec: ProblemRecord): void;
}): ReactNode {
  const [preferred] = useStorageSlot('docusaurus.tab.lang');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const solved = isSolved(rec);
  const status = STATUS_TEXT[statusOf(rec, now)];

  async function tick(li: HTMLElement) {
    setBusy(true);
    setError('');
    try {
      // read fresh: a tick must never advance the re-solve ladder of a problem solved elsewhere
      let next = await store.getProblem(p.id);
      if (!isSolved(next)) {
        const lang = (LANGS as readonly string[]).includes(preferred ?? '') ? (preferred as Lang) : 'java';
        next = recordOutcome(next, p.id, 'solved', lang, Date.now());
        await store.putProblem(next);
        notifyProgress();
      }
      // the disabled box dropped focus; keep keyboard users on the row
      if (document.activeElement === document.body) li.querySelector('a')?.focus();
      onRecord(next!);
    } catch (e) {
      setError(`Couldn't save: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={styles.row}>
      <label className={styles.check}>
        <input type="checkbox" checked={solved} disabled={solved || busy} aria-label={`Mark ${p.title} solved`}
          title={solved ? 'Record re-solves on the problem page' : undefined} onChange={(e) => void tick(e.target.closest('li')!)} />
        <span aria-hidden="true" />
      </label>
      <Link to={p.permalink} className={styles.title}>{p.title}</Link>
      <span><Pill tone={p.difficulty}>{DIFFICULTY_LABEL[p.difficulty]}</Pill></span>
      <span className={status === 'Due today' ? styles.due : styles.done}>{status}</span>
      <span className={styles.muted}>{p.hasStarter && 'Runs code'}</span>
      {error && <span role="alert" className={styles.error}>{error}</span>}
    </li>
  );
}

function Practice({baseUrl}: {baseUrl: string}): ReactNode {
  const [phase, setPhase] = useState<Phase>({kind: 'loading'});
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  // groups the reader opened or closed; cleared when the filter changes, so new matches show
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  useEffect(() => {
    (async () => {
      const store = await getStore();
      const [manifest, records, settings] = await Promise.all([loadManifest(baseUrl), store.allProblems(), store.getSettings()]);
      const recs = new Map(records.map((r) => [r.id, r]));
      const now = Date.now();
      const dueAtLoad = new Set(records.filter((r) => statusOf(r, now) === 'due').map((r) => r.id));
      setPhase({kind: 'ready', data: {store, problems: manifest.problems, recs, hidden: settings.patternHidden, now, dueAtLoad}});
    })().catch((e: Error) => setPhase(e instanceof StorageUnavailableError ? {kind: 'unavailable', message: e.message} : {kind: 'error', message: e.message}));
  }, [baseUrl]);

  if (phase.kind === 'loading') return <p className={styles.wide}>Loading problems…</p>;
  if (phase.kind === 'unavailable') return <div className={styles.wide}><StorageNotice message={phase.message} /></div>;
  if (phase.kind === 'error') return <div className={`alert alert--danger ${styles.wide}`} role="alert">Couldn't load problems: {phase.message}</div>;
  const {store, problems, recs, hidden, now, dueAtLoad} = phase.data;
  const update = (patch: Partial<Data>) => setPhase((ph) => (ph.kind === 'ready' ? {kind: 'ready', data: {...ph.data, ...patch}} : ph));
  const onRecord = (rec: ProblemRecord) => setPhase((ph) => (ph.kind === 'ready' ? {kind: 'ready', data: {...ph.data, recs: new Map(ph.data.recs).set(rec.id, rec)}} : ph));
  const set = (patch: Partial<Filter>) => { setFilter((f) => ({...f, ...patch})); setToggled({}); };
  const solvedIn = (list: ManifestProblem[]) => list.filter((p) => isSolved(recs.get(p.id))).length;
  const filtering = !!filter.query.trim() || filter.status !== 'all' || filter.difficulties.size > 0;
  const groups = groupProblems(problems, hidden)
    .map((g) => ({...g, shown: filterProblems(g.problems, recs, filter, now)}))
    .filter((g) => g.shown.length);
  const matches = groups.reduce((n, g) => n + g.shown.length, 0);
  const solved = solvedIn(problems);

  async function hide(on: boolean) {
    setSaving(true);
    setSaveError('');
    try {
      const settings = await store.getSettings();
      await store.putSettings({...settings, patternHidden: on, updatedAt: Date.now()});
      update({hidden: on});
    } catch (e) {
      setSaveError(`Couldn't save the setting: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  const list = (shown: ManifestProblem[]) => (
    <ul className={styles.list}>
      {shown.map((p) => <Row key={p.id} problem={p} store={store} rec={recs.get(p.id)} now={now} onRecord={onRecord} />)}
    </ul>
  );

  return (
    <>
      <p className={styles.muted}>{solved} of {problems.length} solved · {problems.filter((p) => statusOf(recs.get(p.id), now) === 'due').length} due today</p>
      <div className={styles.total}><ProgressBar value={solved / problems.length} label="Problems solved" /></div>
      <div className={styles.filters}>
        <input type="search" className={styles.search} aria-label="Search problems" placeholder="Search problems"
          value={filter.query} onChange={(e) => set({query: e.target.value})} />
        <SegmentedControl label="Status" options={STATUSES} value={filter.status} onChange={(v) => set({status: v as StatusFilter})} />
        <SegmentedControl multi label="Difficulty" options={[...DIFFICULTIES]} value={filter.difficulties as Set<'easy' | 'medium' | 'hard'>}
          onChange={(v) => set({difficulties: v as Set<string>})} />
        <button type="button" role="switch" aria-checked={hidden} disabled={saving} className={styles.switch}
          title="Guess the pattern before you see it, then unlock the hints" onClick={() => void hide(!hidden)}>
          <span aria-hidden="true" className={styles.knob} />
          Hide patterns
        </button>
      </div>
      {saveError && <p role="alert" className={`${styles.wide} ${styles.error}`}>{saveError}</p>}
      <p className={styles.srOnly} data-testid="practice-count" role="status">Showing {matches} of {problems.length}</p>
      <div className={styles.groups} data-testid="practice-list">
        {!matches && <p>No problems match these filters.</p>}
        {groups.map((g, i) => {
          if (g.label === null) return <Card key={g.key} className={styles.group}>{list(g.shown)}</Card>;
          const open = toggled[g.key] ?? (filtering || i === 0 || g.problems.some((p) => dueAtLoad.has(p.id)));
          const done = solvedIn(g.problems);
          return (
            <Card key={g.key} className={styles.group}>
              <div className={styles.head}>
                <h2>
                  <button type="button" aria-expanded={open} onClick={() => setToggled((t) => ({...t, [g.key]: !open}))}>
                    <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                    {g.label} <span className={styles.muted}>{done} of {g.problems.length}</span>
                  </button>
                </h2>
                <ProgressBar value={done / g.problems.length} label={`${g.label} solved`} />
              </div>
              {open && list(g.shown)}
            </Card>
          );
        })}
      </div>
    </>
  );
}
export default function PracticePage(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    <Layout title="Practice" description="Coding problems with filters and an in-browser editor">
      <main className={`container ${styles.page}`}>
        <h1>Practice</h1>
        <BrowserOnly fallback={<p className={styles.wide}>Loading problems…</p>}>{() => <Practice baseUrl={siteConfig.baseUrl} />}</BrowserOnly>
      </main>
      <BottomNav active="practice" />
    </Layout>
  );
}
