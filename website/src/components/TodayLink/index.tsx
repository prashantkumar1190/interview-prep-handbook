// The top bar's Today link and "Today N of M" progress. Counts exist on app screens only (spec, "Top bar"):
// reading pages must not load the manifest just to draw the bar.
import React, {useEffect, useState, type ComponentProps} from 'react';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import DefaultNavbarItem from '@theme/NavbarItem/DefaultNavbarItem';
import {PROGRESS_EVENT} from '../../data/progressEvent';
import {ProgressBar} from '../ui';
import styles from './styles.module.css';

type Counts = {done: number; left: number; total: number};

const APP_SCREENS = ['', 'today', 'practice', 'progress', 'quiz'];
const isAppScreen = (path: string) => APP_SCREENS.includes(path.replace(/\/$/, '')) || /^learn\/dsa\/problems\/(?!overview(\/|$))./.test(path); // the overview is a reading page (docusaurus.config.ts, Practice)

// the link and the progress mount together: share one load, unless progress changed since it started
let pending: {at: number; counts: Promise<Counts>} | null = null;
let changedAt = 0;
function fetchCounts(baseUrl: string) {
  if (!pending || pending.at < changedAt) {
    const load = {at: performance.now(), counts: import(/* webpackChunkName: "todayPlan" */ '../../data/todayPlan').then((m) => m.loadTodayCounts(baseUrl))};
    const clear = () => { if (pending === load) pending = null; };
    load.counts.then(clear, clear);
    pending = load;
  }
  return pending.counts;
}

/** null during SSR, on reading pages, and when the counts can't be loaded. */
function useTodayCounts(): Counts | null {
  const {siteConfig: {baseUrl}} = useDocusaurusContext();
  const {pathname} = useLocation();
  const active = isAppScreen(pathname.slice(baseUrl.length));
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    if (!active) return;
    let stale = false;
    let latest = 0;
    let timer: number | undefined;
    const load = () => {
      const n = ++latest; // an older, slower load must not overwrite a newer one
      fetchCounts(baseUrl).then(
        (c) => { if (!stale && n === latest) setCounts(c); },
        () => { if (!stale && n === latest) setCounts(null); }, // blocked storage or offline: the bar is just plain; pages explain
      );
    };
    const onVisible = () => { if (document.visibilityState === 'visible') load(); };
    const onProgress = (e: Event) => {
      changedAt = e.timeStamp;
      window.clearTimeout(timer);
      timer = window.setTimeout(load, 300);
    };
    load();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(PROGRESS_EVENT, onProgress);
    return () => {
      stale = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(PROGRESS_EVENT, onProgress);
    };
  }, [active, pathname, baseUrl]);

  return active ? counts : null;
}

type ItemProps = ComponentProps<typeof DefaultNavbarItem>;

export default function TodayLink(props: ItemProps) {
  const left = useTodayCounts()?.left ?? 0;
  const label = left > 0
    ? <>Today<span className={styles.badge} data-testid="today-badge">{left}</span><span className={styles.srOnly}> left</span></>
    : 'Today';
  return <DefaultNavbarItem {...props} to="/today" label={label} />;
}

export function TodayProgress({mobile}: {mobile?: boolean}) {
  const counts = useTodayCounts();
  if (mobile || !counts?.total) return null;
  return (
    <div className={`navbar__item ${styles.progress}`} data-testid="today-progress">
      Today {counts.done} of {counts.total}
      <div className={styles.track}><ProgressBar value={counts.done / counts.total} label="Today's progress" /></div>
    </div>
  );
}
