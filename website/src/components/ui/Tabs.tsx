import React, {useId, type KeyboardEvent, type ReactNode} from 'react';
import styles from './ui.module.css';

export default function Tabs({label, tabs, selected, onSelect}: {
  label: string; tabs: {id: string; label: string; content: ReactNode}[]; selected: string; onSelect(id: string): void;
}) {
  const base = useId();
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === selected);
    const next = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1}[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const j = (next + tabs.length) % tabs.length;
    onSelect(tabs[j].id);
    (e.currentTarget.children[j] as HTMLElement).focus();
  };
  return (
    <>
      <div role="tablist" aria-label={label} className={styles.tablist} onKeyDown={onKeyDown}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={`${base}tab-${t.id}`} aria-controls={`${base}panel-${t.id}`}
            aria-selected={t.id === selected} tabIndex={t.id === selected ? 0 : -1} onClick={() => onSelect(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {/* every panel stays mounted, so its text is in the server HTML (search, no-JS) */}
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`${base}panel-${t.id}`} aria-labelledby={`${base}tab-${t.id}`}
          hidden={t.id !== selected} tabIndex={0} className={styles.panel}>
          {t.content}
        </div>
      ))}
    </>
  );
}
