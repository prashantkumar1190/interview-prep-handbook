import React, {Children, isValidElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode} from 'react';
import {useLocation} from '@docusaurus/router';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {Tabs} from '../ui';
import ProblemWorkspace from '../ProblemWorkspace';
import Pane, {TAB_LABEL} from './Pane';
import ProblemBar from './ProblemBar';
import {ProblemProvider, useProblem, type View} from './ProblemContext';
import {useShortcuts} from './useShortcuts';
import styles from './styles.module.css';

// The pane scrolls on its own on desktop; scrollIntoView would also scroll the page and push the header away.
function scrollToHeading(el: HTMLElement) {
  const panel = el.closest<HTMLElement>('[role=tabpanel]');
  // a desktop pane is a scroll box even when its content fits; then the heading is already in view
  if (panel && getComputedStyle(panel).overflowY !== 'visible') panel.scrollTop += el.getBoundingClientRect().top - panel.getBoundingClientRect().top;
  else el.scrollIntoView();
}

// the target id from the URL hash; a malformed escape (#100%) is no target, not a crash
function hashTarget(hash: string) {
  try { return hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null; } catch { return null; }
}

/** A problem page (built by remark-problem): header row, tabs on the left, the code slot on the right.
 *  Every pane is server-rendered (inactive ones only `hidden`), so search and no-JS readers keep the content. */
export default function Workbench({id, hasStarter, hints, children}: {id: string; hasStarter: string; hints: string; children: ReactNode}) {
  const {patterns} = useDoc().frontMatter as {patterns?: string[]};
  return (
    <ProblemProvider id={id} patterns={patterns ?? []} hasStarter={hasStarter === 'true'} hintTotal={Number(hints) || 0}>
      <Body hasStarter={hasStarter}>{children}</Body>
    </ProblemProvider>
  );
}

/** The right pane on a page without starter code: still a finished panel, and the outcome works from the header. */
function NoStarter() {
  const {editUrl} = useDoc().metadata;
  const {storageOk} = useProblem();
  return (
    <div className={styles.noStarter} data-testid="no-starter" role="region" aria-label="Starter code">
      <p className={styles.noStarterTitle}>No starter code yet{editUrl && <> — <a href={editUrl}>contribute</a></>}</p>
      <p>Work it out on paper or in your own editor, then mark it solved.</p>
      {!storageOk && <p role="status">Progress can't be saved in this browser.</p>}
    </div>
  );
}

function Body({hasStarter, children}: {hasStarter: string; children: ReactNode}) {
  const {gate, hints, showHint, narrow, view, setView} = useProblem();
  const viewId = useId();
  const kids = Children.toArray(children);
  const panes = kids.filter((k): k is ReactElement<{tab: string}> => isValidElement(k) && k.type === Pane);
  const workspace = kids.filter((k) => isValidElement(k) && k.type === ProblemWorkspace);
  const title = kids.filter((k) => !panes.includes(k as ReactElement<{tab: string}>) && !workspace.includes(k));
  const [selected, setSelected] = useState('problem');

  // a link to a heading (#approach) opens the tab holding it, then scrolls it into view once that tab is shown
  const {hash} = useLocation();
  // wait for the pattern gate: in hidden mode a hash must not open the solution before it settles to locked
  const settled = gate.state !== 'loading';
  const target = useRef<HTMLElement | null>(null);
  const scrollPending = () => {
    const el = target.current;
    if (el && !el.closest('[hidden]')) {
      target.current = null;
      for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true; // the collapsed solution, when stacked
      scrollToHeading(el);
    }
  };
  useEffect(() => {
    const el = settled ? hashTarget(hash) : null;
    const tab = el?.closest('[data-pane]')?.getAttribute('data-pane');
    if (!el || !tab) return;
    target.current = el;
    setSelected(tab);
    setView('problem');
    scrollPending(); // already on that tab: no re-render will come
  }, [hash, settled]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(scrollPending, [selected, view]); // eslint-disable-line react-hooks/exhaustive-deps

  useShortcuts({
    // a hint revealed in a closed tab would go unseen
    hint: () => { if (showHint()) { setSelected('hints'); setView('problem'); } },
  });
  const label = (tab: string) => (tab === 'hints' ? `Hints · ${hints.shown} of ${hints.total}` : TAB_LABEL[tab] ?? tab);

  // phones: Problem · Code · Result over the same two columns, so the editor is never remounted
  const phoneTabs = narrow && hasStarter === 'true';
  const panel = (v: 'problem' | 'code') => ({role: 'tabpanel', id: `${viewId}panel-${v}`, 'aria-labelledby': `${viewId}tab-${v === 'problem' ? v : view}`});

  return (
    <div className={styles.workbench} data-workbench data-has-starter={hasStarter} data-view={phoneTabs ? view : undefined} data-testid="workbench">
      <ProblemBar title={title} />
      {phoneTabs && (
        <div className={styles.views}>
          <Tabs label="Problem, code and result" idBase={viewId} selected={view} onSelect={(v) => setView(v as View)}
            tabs={[{id: 'problem', label: 'Problem'}, {id: 'code', label: 'Code'}, {id: 'result', label: 'Result', panel: 'code'}]} />
        </div>
      )}
      <div className={styles.split}>
        <div className={styles.left} {...(phoneTabs && {...panel('problem'), hidden: view !== 'problem', tabIndex: 0})}>
          <Tabs label="Problem sections" selected={selected} onSelect={setSelected} stacked={narrow}
            tabs={panes.map((p) => ({id: p.props.tab, label: label(p.props.tab), content: p,
              // the content has its own "## Solution" further down
              heading: p.props.tab === 'solution' ? 'Approach and solution' : undefined}))} />
        </div>
        {/* never hidden as a whole: the code pane's live region must stay announced on every tab */}
        <div className={styles.right} {...(phoneTabs && view !== 'problem' && panel('code'))}>{hasStarter === 'true' ? workspace : <NoStarter />}</div>
      </div>
    </div>
  );
}
