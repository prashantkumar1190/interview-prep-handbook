import React, {useEffect, useMemo, useState, type ReactNode} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import PATTERNS from '../../scripts/patterns.json';
import type {ManifestProblem} from '../core/content-types/problem/types';
import type {ProblemRecord, ProgressStore, Settings} from '../core/store/types';
import {filterProblems, listOptions, NO_FILTER, statusOf, type Filter, type Status, type StatusFilter} from '../core/problems/practice';
import {getStore, StorageUnavailableError} from '../data/store';
import {loadManifest} from '../data/learningData';
import BottomNav from '../components/BottomNav';
import StorageNotice from '../components/StorageNotice';
import styles from './practice.module.css';

const LABEL = new Map(PATTERNS.map((p) => [p.slug, p.label]));
const STATUS_TEXT: Record<Status, string> = {'not-started': 'Not started', attempted: 'Attempted', due: 'Due', solved: 'Solved', mastered: 'Mastered'};
const DIFFICULTIES = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] as const;

interface Data {store: ProgressStore; problems: ManifestProblem[]; recs: Map<string, ProblemRecord>; settings: Settings}
type Phase = {kind: 'loading'} | {kind: 'unavailable'; message: string} | {kind: 'error'; message: string} | {kind: 'ready'; data: Data};

function Practice({baseUrl}: {baseUrl: string}): ReactNode {
  const [phase, setPhase] = useState<Phase>({kind: 'loading'});
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    (async () => {
      const store = await getStore();
      const [manifest, recs, settings] = await Promise.all([loadManifest(baseUrl), store.allProblems(), store.getSettings()]);
      setHidden(settings.patternHidden);
      setPhase({kind: 'ready', data: {store, problems: manifest.problems, recs: new Map(recs.map((r) => [r.id, r])), settings}});
    })().catch((e: Error) => setPhase(e instanceof StorageUnavailableError ? {kind: 'unavailable', message: e.message} : {kind: 'error', message: e.message}));
  }, [baseUrl]);
  const now = useMemo(() => Date.now(), []);
  const ready = phase.kind === 'ready' ? phase.data : null;
  // hidden mode ignores a pattern chosen earlier, so the list can't be narrowed by what it hides
  const effective = hidden ? {...filter, pattern: ''} : filter;
  const shown = useMemo(() => (ready ? filterProblems(ready.problems, ready.recs, effective, now) : []), [ready, effective.pattern, effective.list, effective.difficulties, effective.status, effective.query, now]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase.kind === 'loading') return <p>Loading problems…</p>;
  if (phase.kind === 'unavailable') return <StorageNotice message={phase.message} />;
  if (phase.kind === 'error') return <div className="alert alert--danger" role="alert">Couldn't load problems: {phase.message}</div>;
  const {store, problems, recs} = phase.data;
  const lists = listOptions(problems);
  const set = (patch: Partial<Filter>) => setFilter((f) => ({...f, ...patch}));
  async function toggle(on: boolean) {
    setHidden(on);
    const s = await store.getSettings();
    await store.putSettings({...s, patternHidden: on, updatedAt: Date.now()});
  }

  return (
    <>
      <label className={styles.toggle}>
        <input type="checkbox" checked={hidden} onChange={(e) => void toggle(e.target.checked)} /> Hide patterns
      </label>
      <p className={styles.hint}>Guess the pattern before you see it, then unlock the hints.</p>
      <div className={styles.filters}>
        <label>Search title <input type="search" value={filter.query} onChange={(e) => set({query: e.target.value})} /></label>
        {!hidden && (
          <label>Pattern
            <select value={filter.pattern} onChange={(e) => set({pattern: e.target.value})}>
              <option value="">All</option>
              {PATTERNS.map((p) => <option key={p.slug} value={p.slug}>{p.label}</option>)}
            </select>
          </label>
        )}
        {lists.length > 0 && (
          <label>List
            <select value={filter.list} onChange={(e) => set({list: e.target.value})}>
              <option value="">All</option>
              {lists.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
        )}
        <label>Status
          <select value={filter.status} onChange={(e) => set({status: e.target.value as StatusFilter})}>
            <option value="all">All</option><option value="not-started">Not started</option>
            <option value="due">Due</option><option value="solved">Solved</option>
          </select>
        </label>
        <div role="group" aria-label="Difficulty" className={styles.difficulty}>
          {DIFFICULTIES.map(([d, text]) => {
            const on = filter.difficulties.has(d);
            return (
              <button key={d} type="button" aria-pressed={on} className={styles.pill}
                onClick={() => set({difficulties: new Set(on ? [...filter.difficulties].filter((x) => x !== d) : [...filter.difficulties, d])})}>
                {text}
              </button>
            );
          })}
        </div>
      </div>
      <p data-testid="practice-count" role="status">Showing {shown.length} of {problems.length}</p>
      <ul className={styles.list} data-testid="practice-list">
        {shown.map((p) => (
          <li key={p.id} className={styles.row}>
            <Link to={p.permalink} className={styles.title}>{p.title}</Link>
            <span>{DIFFICULTIES.find(([d]) => d === p.difficulty)?.[1]}</span>
            <span>{STATUS_TEXT[statusOf(recs.get(p.id), now)]}</span>
            {p.hasStarter && <span>Runs in browser</span>}
            {!hidden && <span className={styles.tags}>{p.patterns.map((x) => LABEL.get(x) ?? x).join(', ')}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function PracticePage(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    <Layout title="Practice" description="Coding problems with filters and an in-browser editor">
      <main className={`container ${styles.page}`}>
        <h1>Practice</h1>
        <BrowserOnly fallback={<p>Loading problems…</p>}>{() => <Practice baseUrl={siteConfig.baseUrl} />}</BrowserOnly>
      </main>
      <BottomNav active="practice" />
    </Layout>
  );
}
