import React, {type ElementType, type ReactNode} from 'react';
import clsx from 'clsx';
import styles from './ui.module.css';

export default function Card({as: Tag = 'div', children, className}: {as?: ElementType; children: ReactNode; className?: string}) {
  return <Tag className={clsx(styles.card, className)}>{children}</Tag>;
}
