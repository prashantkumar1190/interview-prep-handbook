import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import styles from './ui.module.css';

export default function Pill({tone, children}: {tone: 'easy' | 'medium' | 'hard' | 'success' | 'danger' | 'neutral'; children: ReactNode}) {
  return <span className={clsx(styles.pill, styles[tone])}>{children}</span>;
}
