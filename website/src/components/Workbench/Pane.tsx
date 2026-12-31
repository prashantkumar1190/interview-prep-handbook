import React, {type ReactNode} from 'react';
import {useProblem} from './ProblemContext';

export const TAB_LABEL: Record<string, string> = {problem: 'Problem', hints: 'Hints', solution: 'Solution', notes: 'Notes'};

/** One tab's content. `data-pane` lets a URL hash find the tab that holds a heading. */
export default function Pane({tab, children}: {tab: string; children?: ReactNode}) {
  const {gate} = useProblem();
  // the approach names the pattern: SSR and loading keep the content (search, no-JS), hidden mode drops it until a guess
  const locked = tab === 'solution' && gate.state === 'locked';
  return <div data-pane={tab}>{locked ? <p>Guess the pattern to unlock the approach and solution</p> : children}</div>;
}
