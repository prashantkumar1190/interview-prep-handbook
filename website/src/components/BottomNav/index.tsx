import React from 'react';
import Link from '@docusaurus/Link';
import styles from './styles.module.css';

// Phone-only tab bar on app routes (spec §5).
const ITEMS = [
  {key: 'today', label: 'Today', to: '/today'},
  {key: 'learn', label: 'Learn', to: '/'},
  {key: 'practice', label: 'Practice', to: '/practice'},
  {key: 'progress', label: 'Progress', to: '/progress'},
] as const;

export default function BottomNav({active}: {active?: (typeof ITEMS)[number]['key']}) {
  return (
    <nav aria-label="App" className={styles.nav}>
      {ITEMS.map((it) => (
        <Link key={it.key} to={it.to} className={styles.item} aria-current={it.key === active ? 'page' : undefined}>
          {it.label}
        </Link>
      ))}
    </nav>
  );
}
