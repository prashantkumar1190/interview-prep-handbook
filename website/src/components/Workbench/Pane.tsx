import React, {type ReactNode} from 'react';
import {useProblem} from './ProblemContext';

export const TAB_LABEL: Record<string, string> = {problem: 'Problem', hints: 'Hints', solution: 'Solution', notes: 'Notes'};

/** One tab's content. `data-pane` lets a URL hash find the tab that holds a heading. */
export default function Pane({tab, children}: {tab: string; children?: ReactNode}) {
  const {gate} = useProblem();
  // The approach names the pattern. SSR and loading keep it in the HTML (search) but hidden, so even an open
  // Solution tab shows nothing until the gate settles; hidden mode then drops it until a guess.
  if (tab !== 'solution' || gate.state === 'open') return <div data-pane={tab}>{children}</div>;
  if (gate.state === 'locked') return <div data-pane={tab}><p>Guess the pattern to unlock the approach and solution</p></div>;
  return <div data-pane={tab} hidden>{children}</div>;
}
