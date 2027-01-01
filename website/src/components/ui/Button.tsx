import React, {type ButtonHTMLAttributes} from 'react';
import clsx from 'clsx';
import Kbd from './Kbd';
import styles from './ui.module.css';

export default function Button({variant = 'secondary', kbd, className, children, ...props}:
  ButtonHTMLAttributes<HTMLButtonElement> & {variant?: 'primary' | 'secondary'; kbd?: string}) {
  return (
    <button type="button" {...props} className={clsx(styles.button, variant === 'primary' && styles.primary, className)}>
      {children}
      {/* hidden from the accessible name: the hint is visual, the button stays "Run" */}
      {kbd && <span aria-hidden="true" className={styles.kbdHint}><Kbd>{kbd}</Kbd></span>}
    </button>
  );
}
