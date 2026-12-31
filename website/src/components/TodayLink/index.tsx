// The top bar's Today link and "Today N of M" progress. Counts exist on app screens only (spec, "Top bar"):
// reading pages must not load the manifest just to draw the bar.
import React, {useEffect, useState, type ComponentProps} from 'react';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import DefaultNavbarItem from '@theme/NavbarItem/DefaultNavbarItem';
import {ProgressBar} from '../ui';
import styles from './styles.module.css';

type Counts = {done: number; left: number; total: number};

const APP_SCREENS = ['', 'today', 'practice', 'progress', 'quiz'];
const isAppScreen = (path: string) => APP_SCREENS.includes(path.replace(/\/$/, '')) || /^learn\/dsa\/problems\/./.test(path);

// the link and the progress mount together: share one load
let pending: Promise<Counts> | null = null;
function fetchCounts(baseUrl: string) {
  if (!pending) {
    pending = import(/* webpackChunkName: "todayPlan" */ '../../data/todayPlan').then((m) => m.loadTodayCounts(baseUrl));
    const clear = () => { pending = null; };
    pending.then(clear, clear);
  }
  return pending;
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
    const load = () => fetchCounts(baseUrl).then(
      (c) => { if (!stale) setCounts(c); },
      () => { if (!stale) setCounts(null); }, // blocked storage or offline: the bar is just plain; pages explain
    );
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    void load();
    document.addEventListener('visibilitychange', onVisible);
    return () => { stale = true; document.removeEventListener('visibilitychange', onVisible); };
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
