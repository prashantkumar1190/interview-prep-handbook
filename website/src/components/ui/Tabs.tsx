import React, {useId, type KeyboardEvent, type ReactNode} from 'react';
import styles from './ui.module.css';

export default function Tabs({label, tabs, selected, onSelect, stacked, idBase}: {
  label: string; selected: string; onSelect(id: string): void;
  /** `panel`: the tab whose panel this one controls, when two tabs share one */
  tabs: {id: string; label: string; content?: ReactNode; panel?: string; /** section title when stacked, if not `label` */ heading?: string}[];
  /** every panel shown as a section under its own h2, no tab list; the panels stay mounted across the switch */
  stacked?: boolean;
  /** the caller renders the panels itself, with ids `${idBase}panel-…` and labelled by `${idBase}tab-…` */
  idBase?: string;
}) {
  const ownId = useId();
  const base = idBase ?? ownId;
  // a stale or unknown id (e.g. from the URL) must not leave every tab unfocusable and every panel hidden
  const current = tabs.some((t) => t.id === selected) ? selected : tabs[0]?.id;
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return; // Alt+Left is Back, Cmd+Left is line start: the browser's
    const i = tabs.findIndex((t) => t.id === current);
    const next = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1}[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const j = (next + tabs.length) % tabs.length;
    onSelect(tabs[j].id);
    (e.currentTarget.children[j] as HTMLElement).focus();
  };
  return (
    <>
      {!stacked && <div role="tablist" aria-label={label} className={styles.tablist} onKeyDown={onKeyDown}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={`${base}tab-${t.id}`} aria-controls={`${base}panel-${t.panel ?? t.id}`}
            aria-selected={t.id === current} tabIndex={t.id === current ? 0 : -1} onClick={() => onSelect(t.id)}>
            {t.label}
          </button>
        ))}
      </div>}
      {/* every panel stays mounted, so its text is in the server HTML (search, no-JS) */}
      {!idBase && tabs.map((t) => (
        <div key={t.id} {...(!stacked && {role: 'tabpanel', id: `${base}panel-${t.id}`, 'aria-labelledby': `${base}tab-${t.id}`,
          hidden: t.id !== current, tabIndex: 0, className: styles.panel})}>
          {stacked && t.id !== tabs[0].id && <h2>{t.heading ?? t.label}</h2>}
          {t.content}
        </div>
      ))}
    </>
  );
}
