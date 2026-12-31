import React, {useEffect, useState, type ReactNode} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import tracks from '../../scripts/tracks.json';
import type {ManifestModule} from '../core/content-types/types';
import {moduleMastery, trackMastery, type Mastery} from '../core/mastery/mastery';
import type {ProgressStore} from '../core/store/types';
import {getStore, StorageUnavailableError} from '../data/store';
import {loadManifest, loadModule} from '../data/learningData';
import MasteryMeter from '../components/MasteryMeter';
import BottomNav from '../components/BottomNav';
import StorageNotice from '../components/StorageNotice';
import PATTERNS from '../../scripts/patterns.json';
import {isDue} from '../core/problems/ladder';
import styles from './progress.module.css';

interface TrackRow { key: string; label: string; modules: {m: ManifestModule; mastery: Mastery}[]; empty: number }
interface ProblemStats { total: number; solved: number; due: number; accuracy: {label: string; right: number; total: number}[] }
interface Data { store: ProgressStore; contentVersion: string; rows: TrackRow[]; problems: ProblemStats }
const PATTERN_LABEL = new Map(PATTERNS.map((p) => [p.slug, p.label]));
type Phase = {kind: 'loading'} | {kind: 'unavailable'; message: string} | {kind: 'error'; message: string} | {kind: 'ready'; data: Data};

async function load(baseUrl: string): Promise<Data> {
  const [store, manifest] = await Promise.all([getStore(), loadManifest(baseUrl)]);
  const withItems = manifest.modules.filter((m) => m.cards + m.quizzes > 0);
  const datas = await Promise.all(withItems.map((m) => loadModule(baseUrl, m.id)));
  const ids = new Map(datas.map((d) => [d.id, [...d.cards, ...d.quizzes].map((i) => i.id)]));
  const states = await store.getCards([...ids.values()].flat());
  const now = Date.now();
  const rows = Object.entries(tracks).sort(([, a], [, b]) => a.position - b.position).map(([key, t]) => {
    const inTrack = manifest.modules.filter((m) => m.track === key);
    return {
      key, label: t.label,
      modules: inTrack.filter((m) => ids.has(m.id)).map((m) => ({m, mastery: moduleMastery(ids.get(m.id)!, states, now)})),
      empty: inTrack.filter((m) => !ids.has(m.id)).length,
    };
  });
  const primary = new Map(manifest.problems.map((p) => [p.id, p.patterns[0]]));
  const recs = (await store.allProblems()).filter((r) => primary.has(r.id)); // ignore ids no longer in the handbook
  const byPattern = new Map<string, {right: number; total: number}>();
  for (const rec of recs) {
    const pat = primary.get(rec.id);
    if (!pat) continue;
    const acc = byPattern.get(pat) ?? {right: 0, total: 0};
    for (const g of rec.patternGuesses) { acc.total++; if (g.correct) acc.right++; }
    if (acc.total) byPattern.set(pat, acc);
  }
  const problems: ProblemStats = {
    total: manifest.problems.length,
    solved: recs.filter((r) => r.status === 'solved' || r.status === 'mastered').length,
    due: recs.filter((r) => isDue(r, now)).length,
    accuracy: [...byPattern].map(([pat, a]) => ({label: PATTERN_LABEL.get(pat) ?? pat, ...a})).sort((a, b) => a.label.localeCompare(b.label)),
  };
  return {store, contentVersion: manifest.contentVersion, rows, problems};
}

function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type: 'application/json'}));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function Progress(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const [phase, setPhase] = useState<Phase>({kind: 'loading'});
  const [status, setStatus] = useState('');
  const refresh = () => load(siteConfig.baseUrl).then(
    (data) => setPhase({kind: 'ready', data}),
    (e) => setPhase(e instanceof StorageUnavailableError ? {kind: 'unavailable', message: e.message} : {kind: 'error', message: String(e?.message ?? e)}),
  );
  useEffect(() => { void refresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase.kind === 'loading') return <p>Loading your progress…</p>;
  if (phase.kind === 'unavailable') return <StorageNotice message={phase.message} />;
  if (phase.kind === 'error') return <p role="alert">Couldn’t load progress: {phase.message}</p>;
  const {store, contentVersion, rows, problems} = phase.data;

  const onExport = async () =>
    download(`prep-handbook-progress-${localDate()}.json`, JSON.stringify(await store.exportAll(contentVersion), null, 2));
  const onImport = async (file: File | undefined) => {
    if (!file) return;
    const result = await store.importMerge(await file.text());
    setStatus(result.ok ? `Imported: ${result.added} added, ${result.updated} updated.` : result.error);
    if (result.ok) await refresh();
  };

  return (
    <>
      {rows.map((row) => {
        const track = trackMastery(row.modules.map((x) => x.mastery));
        return (
          <section key={row.key} aria-labelledby={`track-${row.key}`} className={styles.track}>
            <div className={styles.trackHead}>
              <h2 id={`track-${row.key}`}>{row.label}</h2>
              {track.level !== 'no-cards' && <MasteryMeter level={track.level} pct={track.pct} name={row.label} />}
            </div>
            {row.modules.length > 0 && (
              <ul className={styles.modules}>
                {row.modules.map(({m, mastery}) => (
                  <li key={m.id}><Link to={m.permalink}>{m.title}</Link><MasteryMeter level={mastery.level} pct={mastery.pct} name={m.title} /></li>
                ))}
              </ul>
            )}
            {row.empty > 0 && <p className={styles.muted}>{row.empty} {row.empty === 1 ? 'module has' : 'modules have'} no practice cards yet.</p>}
          </section>
        );
      })}
      <section aria-labelledby="problems" className={styles.track}>
        <h2 id="problems">Problems</h2>
        <p>{problems.solved} of {problems.total} solved · {problems.due} due</p>
        {problems.accuracy.length > 0 && (
          <>
            <h3 className={styles.sub}>Pattern guesses</h3>
            <ul className={styles.modules}>
              {problems.accuracy.map((a) => <li key={a.label}>{a.label}: {a.right} of {a.total} right</li>)}
            </ul>
          </>
        )}
      </section>
      <section aria-labelledby="backup" className={styles.track}>
        <h2 id="backup">Back up or move your progress</h2>
        <p className={styles.muted}>Progress lives only in this browser. Export it to keep a copy or to carry it to another device, then import it there; imports merge, they never overwrite newer work.</p>
        <div className={styles.actions}>
          <button type="button" className="button button--primary" onClick={onExport}>Export progress</button>
          <label className="button button--secondary">
            Import a progress file
            <input type="file" accept="application/json,.json" className={styles.file}
              onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
        <p role="status" className={styles.muted}>{status}</p>
      </section>
    </>
  );
}

export default function ProgressPage(): ReactNode {
  return (
    <Layout title="Progress" description="Mastery by track, and export or import your progress">
      <main className={`container ${styles.page}`}>
        <h1>Progress</h1>
        <p className={styles.muted}>Mastery measures recall, not reading: it grows as you review cards and fades if you stop.</p>
        <BrowserOnly fallback={<p>Loading your progress…</p>}>{() => <Progress />}</BrowserOnly>
      </main>
      <BottomNav active="progress" />
    </Layout>
  );
}
