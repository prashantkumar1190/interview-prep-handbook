import {useEffect, useRef, useState, type ComponentProps, type ReactNode} from 'react';
import styles from './styles.module.css';

/** Wide tables scroll inside this region; it becomes keyboard-focusable only when it actually overflows (WCAG 2.1.1). */
export default function TableScroll(props: ComponentProps<'table'>): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const check = () => setOverflowing(el.scrollWidth > el.clientWidth);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={styles.scroll}
      {...(overflowing ? {tabIndex: 0, role: 'region', 'aria-label': 'Table (scrolls sideways)'} : {})}>
      <table {...props} />
    </div>
  );
}
