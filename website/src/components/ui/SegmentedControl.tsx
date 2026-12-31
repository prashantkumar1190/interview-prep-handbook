import React from 'react';
import styles from './ui.module.css';

export default function SegmentedControl<T extends string>({label, options, value, onChange, multi}: {
  label: string; options: {value: T; label: string}[]; value: T | Set<T>; onChange(v: T | Set<T>): void; multi?: boolean;
}) {
  const pressed = (v: T) => (value instanceof Set ? value.has(v) : value === v);
  const press = (v: T) => {
    if (!multi) return onChange(v);
    const next = new Set(value instanceof Set ? value : [value]);
    if (!next.delete(v)) next.add(v);
    onChange(next);
  };
  return (
    <div role="group" aria-label={label} className={styles.segmented}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={pressed(o.value)} onClick={() => press(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}
