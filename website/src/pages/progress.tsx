import React, {useEffect, useState, type ReactNode} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {trackMastery} from '../core/mastery/mastery';
import type {ProgressStore} from '../core/store/types';
import {getStore, StorageUnavailableError} from '../data/store';
import {loadManifest} from '../data/learningData';
import {loadTrackRows, type TrackRow} from '../data/trackRows';
import MasteryMeter from '../components/MasteryMeter';
import BottomNav from '../components/BottomNav';
import StorageNotice from '../components/StorageNotice';
import {Button, Card} from '../components/ui';
import ui from '../components/ui/ui.module.css';
import PATTERNS from '../../scripts/patterns.json';
import {isDue} from '../core/problems/ladder';
import styles from './progress.module.css';

interface ProblemStats { total: number; solved: number; due: number; accuracy: {label: string; right: number; total: number}[] }
interface Data { store: ProgressStore; contentVersion: string; rows: TrackRow[]; started: Set<string>; problems: ProblemStats }
const PATTERN_LABEL = new Map(PATTERNS.map((p) => [p.slug, p.label]));
type Phase = {kind: 'loading'} | {kind: 'unavailable'; message: string} | {kind: 'error'; message: string} | {kind: 'ready'; data: Data};

async function load(baseUrl: string): Promise<Data> {
  const [store, manifest] = await Promise.all([getStore(), loadManifest(baseUrl)]);
  const now = Date.now();
  const rows = await loadTrackRows(baseUrl, store, manifest, now);
  const known = new Set(manifest.modules.map((m) => m.id));
  const started = new Set((await store.allModules()).filter((m) => known.has(m.id) && (m.readAt || m.pretestAt)).map((m) => m.id));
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
  return {store, contentVersion: manifest.contentVersion, rows, started, problems};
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

function Modules({modules}: {modules: TrackRow['modules']}): ReactNode {
  return (
    <ul className={styles.modules}>
      {modules.map(({m, mastery}) => (
        <li key={m.id}><Link to={m.permalink}>{m.title}</Link><MasteryMeter level={mastery.level} pct={mastery.pct} name={m.title} /></li>
      ))}
    </ul>
  );
}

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
  const {store, contentVersion, rows, started, problems} = phase.data;
  const reviewed = rows.flatMap((r) => r.modules).reduce((n, x) => n + x.mastery.reviewed, 0);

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
      <p className={styles.summary} data-testid="progress-summary">
        Cards: {reviewed} reviewed · {started.size} {started.size === 1 ? 'module' : 'modules'} started · Problems: {problems.solved} of {problems.total} solved · {problems.due} due
      </p>
      {rows.map((row) => {
        const track = trackMastery(row.modules.map((x) => x.mastery));
        const begun = row.modules.filter((x) => started.has(x.m.id));
        const waiting = row.modules.filter((x) => !started.has(x.m.id));
        return (
          <Card key={row.key} className={styles.track}>
            {/* Card takes no aria props, so the named region sits inside it */}
            <section aria-labelledby={`track-${row.key}`}>
              <div className={styles.trackHead}>
                <h2 id={`track-${row.key}`}>{row.label}</h2>
                {track.level !== 'no-cards' && <MasteryMeter level={track.level} pct={track.pct} name={row.label} />}
              </div>
              {begun.length > 0 && <Modules modules={begun} />}
              {waiting.length > 0 && (
                <details className={styles.waiting}>
                  <summary>Not started ({waiting.length})</summary>
                  <Modules modules={waiting} />
                </details>
              )}
              {row.empty > 0 && <p className={styles.muted}>{row.empty} {row.empty === 1 ? 'module has' : 'modules have'} no practice cards yet.</p>}
            </section>
          </Card>
        );
      })}
      <Card className={styles.track}>
        <section aria-labelledby="problems">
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
      </Card>
      <Card className={styles.track}>
        <section aria-labelledby="backup">
          <h2 id="backup">Back up or move your progress</h2>
          <p className={styles.muted}>Progress lives only in this browser. Export it to keep a copy or to carry it to another device, then import it there; imports merge, they never overwrite newer work.</p>
          <div className={styles.actions}>
            <Button variant="primary" onClick={onExport}>Export progress</Button>
            <label className={ui.button}>
              Import a progress file
              <input type="file" accept="application/json,.json" className={styles.file}
                onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
          </div>
          <p role="status" className={styles.muted}>{status}</p>
        </section>
      </Card>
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
