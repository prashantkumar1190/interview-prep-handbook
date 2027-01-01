import React, {useEffect, useState, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import BrowserOnly from '@docusaurus/BrowserOnly';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import tracks from '../../scripts/tracks.json';
import PATTERNS from '../../scripts/patterns.json';
import {MASTERY_LABEL, trackMastery, type Mastery} from '../core/mastery/mastery';
import type {ProblemRecord} from '../core/store/types';
import {loadManifest} from '../data/learningData';
import {StorageUnavailableError} from '../data/store';
import {loadTodayPlan, type TodayPlan} from '../data/todayPlan';
import {loadTrackRows, type TrackRow} from '../data/trackRows';
import type {ManifestProblem} from '../core/content-types/problem/types';
import BottomNav from '../components/BottomNav';
import MasteryMeter from '../components/MasteryMeter';
import {Card, Pill, ProgressBar} from '../components/ui';
import styles from './index.module.css';

const TRACKS = Object.values(tracks).sort((a, b) => a.position - b.position);
const TRACK_LABEL = new Map(Object.entries(tracks).map(([k, v]) => [k, v.label]));
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

interface Dashboard { plan: TodayPlan; rows: TrackRow[]; last?: {title: string; permalink: string; mastery?: Mastery} }
interface Data { problems: ManifestProblem[]; records: ProblemRecord[]; dashboard?: Dashboard }

async function load(baseUrl: string): Promise<Data> {
  const plan = await loadTodayPlan(baseUrl);
  const {store} = plan;
  const [manifest, modules, records] = await Promise.all([loadManifest(baseUrl), store.allModules(), store.allProblems()]);
  const data = {problems: manifest.problems, records};
  // a first visit stays a welcome, and doesn't fetch every module's cards
  if (!modules.length && !records.length && !(await store.reviewsSince(0)).length) return data;
  const rows = await loadTrackRows(baseUrl, store, manifest);
  const byId = new Map(manifest.modules.map((m) => [m.id, m]));
  const opened = modules.filter((m) => m.lastOpenedAt && byId.has(m.id)).sort((a, b) => b.lastOpenedAt! - a.lastOpenedAt!)[0];
  const m = opened && byId.get(opened.id)!;
  const mastery = rows.flatMap((r) => r.modules).find((x) => x.m.id === m?.id)?.mastery; // none for a module without cards
  return {...data, dashboard: {plan, rows, last: m && {title: m.title, permalink: m.permalink, mastery}}};
}

// card prompts are shown as plain text; a <template> parses without loading or running anything
function promptText(html: string): string {
  const t = document.createElement('template');
  t.innerHTML = html;
  const text = (t.content.textContent ?? '').replace(/\s+/g, ' ').trim();
  return text.length > 80 ? `${text.slice(0, 80).trimEnd()}…` : text;
}

function Welcome(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    <>
      <Heading as="h1">{siteConfig.title}</Heading>
      <p className={styles.tagline}>{siteConfig.tagline}</p>
      <ul className={styles.grid}>
        {TRACKS.map((t) => (
          <li key={t.code}>
            <Link className={styles.cardLink} to={`/learn${t.home}/`}>
              <Card className={styles.trackCard}>
                <strong>{t.label}</strong>
                <span>{t.blurb}</span>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function Plan({plan}: {plan: TodayPlan}): ReactNode {
  const {queue, items, problems, cardCount, counts: {left}} = plan;
  return (
    <section aria-labelledby="today">
      <h1 id="today" className={styles.title}>{left ? `${count(left, 'thing')} to review today` : 'Nothing to review today'}</h1>
      {left > 0 ? (
        <>
          <p className={styles.muted}>About {count(Math.ceil(left * 1.5), 'minute')}</p>
          <Card className={styles.queue}>
            <ol data-testid="today-queue">
              {queue.slice(0, 5).map((id) => {
                // never the pattern: it would give away a hidden-pattern problem
                const p = problems.get(id);
                const item = items.get(id);
                return (
                  <li key={id}>
                    <span className={styles.muted}>{p ? 'Re-solve' : 'Card'}</span>
                    <span>{p ? p.title : promptText(item!.qHtml)}</span>
                    {p ? <Pill tone={p.difficulty}>{p.difficulty[0].toUpperCase() + p.difficulty.slice(1)}</Pill>
                      : <span className={styles.muted}>{TRACK_LABEL.get(item!.track) ?? item!.track}</span>}
                  </li>
                );
              })}
            </ol>
            <div className={styles.mix}>
              <span className={styles.muted}>{count(cardCount, 'card')} · {count(problems.size, 're-solve')}</span>
              <Link className="button button--primary" to="/today">Start review</Link>
            </div>
          </Card>
        </>
      ) : (
        <p>Open a module from one of the tracks, or <Link className={styles.inline} to="/practice">pick a problem</Link>.</p>
      )}
    </section>
  );
}

function Side({rows, last}: Dashboard): ReactNode {
  return (
    <div className={styles.side}>
      {last && (
        <section aria-labelledby="continue">
          <Card className={styles.continue}>
            <h2 id="continue">Continue</h2>
            <Link className={styles.target} to={last.permalink}>{last.title}</Link>
            {last.mastery && <div><MasteryMeter level={last.mastery.level} pct={last.mastery.pct} name={last.title} /></div>}
          </Card>
        </section>
      )}
      <section aria-labelledby="tracks">
        <h2 id="tracks">Tracks</h2>
        <ul className={styles.tracks}>
          {rows.map((row) => {
            const {level, pct} = trackMastery(row.modules.map((x) => x.mastery));
            return (
              <li key={row.key}>
                <Link className={styles.target} to={`/learn${row.home}/`}>{row.label}</Link>
                <ProgressBar value={pct / 100} label={`${row.label} mastery`} />
                <span className={styles.muted}>{MASTERY_LABEL[level]}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

// an aggregate that names no problem, so it stays visible in pattern-hidden mode
function Patterns({problems, records}: Data): ReactNode {
  const status = new Map(records.map((r) => [r.id, r.status]));
  const done = (p: ManifestProblem) => status.get(p.id) === 'solved' || status.get(p.id) === 'mastered';
  return (
    <Card className={styles.patterns}>
      <div className={styles.mix}>
        <h2>Problems solved by pattern</h2>
        <span className={styles.muted}>{problems.filter(done).length} of {problems.length} · {problems.filter((p) => status.get(p.id) === 'mastered').length} mastered</span>
      </div>
      <ul data-testid="pattern-bars">
        {PATTERNS.map(({slug, label, short}) => {
          const all = problems.filter((p) => p.patterns[0] === slug);
          const solved = all.filter(done).length;
          return (
            <li key={slug} title={label}>
              <span aria-hidden="true" className={styles.column}><span style={{height: `${all.length ? (solved / all.length) * 100 : 0}%`}} /></span>
              <span aria-hidden="true">{short}</span>
              <span aria-hidden="true" className={styles.muted}>{solved}/{all.length}</span>
              <span className={styles.srOnly}>{label}: {solved} of {all.length} solved</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Home(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const [data, setData] = useState<Data>();
  const [error, setError] = useState('');
  useEffect(() => {
    // blocked storage: the welcome is the whole page
    load(siteConfig.baseUrl).then(setData, (e: Error) => { if (!(e instanceof StorageUnavailableError)) setError(e.message); });
  }, [siteConfig.baseUrl]);

  if (!data?.dashboard) {
    return (
      <>
        <Welcome />
        {error && <p role="alert">Couldn’t load your plan: {error}</p>}
        {data && <Patterns {...data} />}
      </>
    );
  }
  return (
    <>
      <div className={styles.columns}>
        <Plan plan={data.dashboard.plan} />
        <Side {...data.dashboard} />
      </div>
      <Patterns {...data} />
    </>
  );
}

export default function HomePage(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  return (
    <Layout title={siteConfig.title} description={siteConfig.tagline}>
      <main className="container margin-top--md margin-bottom--xl">
        {/* the server renders the welcome: what newcomers, crawlers and no-JS readers get */}
        <BrowserOnly fallback={<Welcome />}>{() => <Home />}</BrowserOnly>
      </main>
      <BottomNav active="learn" />
    </Layout>
  );
}
