import React, {type ReactNode} from 'react';
import styles from './ui.module.css';

export default function Kbd({children}: {children: ReactNode}) {
  return <kbd className={styles.kbd}>{children}</kbd>;
}
