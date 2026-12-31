import React, {Children, isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode} from 'react';
import {useLocation} from '@docusaurus/router';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {Tabs} from '../ui';
import ProblemWorkspace from '../ProblemWorkspace';
import Pane, {TAB_LABEL} from './Pane';
import ProblemBar from './ProblemBar';
import {ProblemProvider} from './ProblemContext';
import styles from './styles.module.css';

// The pane scrolls on its own on desktop; scrollIntoView would also scroll the page and push the header away.
function scrollToHeading(el: HTMLElement) {
  const panel = el.closest<HTMLElement>('[role=tabpanel]');
  if (panel && panel.scrollHeight > panel.clientHeight) panel.scrollTop += el.getBoundingClientRect().top - panel.getBoundingClientRect().top;
  else el.scrollIntoView();
}

/** A problem page (built by remark-problem): header row, tabs on the left, the code slot on the right.
 *  Every pane is server-rendered (inactive ones only `hidden`), so search and no-JS readers keep the content. */
export default function Workbench({id, hasStarter, children}: {id: string; hasStarter: string; children: ReactNode}) {
  const {patterns} = useDoc().frontMatter as {patterns?: string[]};
  const kids = Children.toArray(children);
  const panes = kids.filter((k): k is ReactElement<{tab: string}> => isValidElement(k) && k.type === Pane);
  const workspace = kids.filter((k) => isValidElement(k) && k.type === ProblemWorkspace);
  const title = kids.filter((k) => !panes.includes(k as ReactElement<{tab: string}>) && !workspace.includes(k));
  const [selected, setSelected] = useState('problem');

  // a link to a heading (#approach) opens the tab holding it, then scrolls it into view once that tab is shown
  const {hash} = useLocation();
  const target = useRef<HTMLElement | null>(null);
  const scrollPending = () => {
    const el = target.current;
    if (el && !el.closest('[hidden]')) { target.current = null; scrollToHeading(el); }
  };
  useEffect(() => {
    const el = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    const tab = el?.closest('[data-pane]')?.getAttribute('data-pane');
    if (!el || !tab) return;
    target.current = el;
    setSelected(tab);
    scrollPending(); // already on that tab: no re-render will come
  }, [hash]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(scrollPending, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ProblemProvider id={id} patterns={patterns ?? []}>
      <div className={styles.workbench} data-workbench data-has-starter={hasStarter} data-testid="workbench">
        <ProblemBar title={title} />
        <div className={styles.split}>
          <div className={styles.left}>
            <Tabs label="Problem sections" selected={selected} onSelect={setSelected}
              tabs={panes.map((p) => ({id: p.props.tab, label: TAB_LABEL[p.props.tab] ?? p.props.tab, content: p}))} />
          </div>
          <div className={styles.right}>{workspace}</div>
        </div>
      </div>
    </ProblemProvider>
  );
}
