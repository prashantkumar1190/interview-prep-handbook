import {lazy, Suspense, useEffect, useRef, useState, type ReactNode} from 'react';

const CodeWorkspace = lazy(() => import('../CodeWorkspace'));

/** The editor chunk (CodeMirror) loads when the slot scrolls near the viewport or gets focus. Server HTML is an empty slot. */
export default function ProblemWorkspace({id}: {id: string}): ReactNode {
  const [wanted, setWanted] = useState(false);
  const slot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return setWanted(true);
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setWanted(true), {rootMargin: '400px'});
    if (slot.current) io.observe(slot.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={slot} onFocus={() => setWanted(true)} data-testid="problem-workspace" style={{minHeight: wanted ? undefined : 120}}>
      {wanted && <Suspense fallback={<p role="status">Loading editor…</p>}><CodeWorkspace id={id} /></Suspense>}
    </div>
  );
}
