// Restructures problem pages (frontmatter `difficulty`) into a <Workbench>: the title, then one <Pane> per tab
// (problem; hints when the page has them; solution; notes) and the <ProblemWorkspace> code slot.
// ## Hints list → <Hints>; ## Starter code is dropped (the workspace owns it).
// Must run before remark-code-tabs so solution blocks inside the solution pane still become language tabs.
import type {Root, RootContent} from 'mdast';
import type {VFile} from 'vfile';
import {toSafeHtml} from '../../src/core/content-types/html';

const attr = (name: string, value: string) => ({type: 'mdxJsxAttribute', name, value});
const el = (name: string, attributes: unknown[], children: unknown[] = []) =>
  ({type: 'mdxJsxFlowElement', name, attributes, children}) as unknown as RootContent;
const textOf = (n: any): string => n.value ?? (n.children ?? []).map(textOf).join('');
// similar problems' notes and follow-ups name the technique, so hidden mode locks them with the approach
const SOLUTION = new Set(['approach', 'complexity', 'solution', 'similar problems', 'follow-ups']);

export default function remarkProblem() {
  return (tree: Root, file: VFile) => {
    const fm = (file.data as {frontMatter?: {id?: unknown; difficulty?: unknown}}).frontMatter;
    if (typeof fm?.id !== 'string' || !fm.difficulty) return;

    const title: RootContent[] = []; // what comes before the first ## (the h1)
    const pane = {problem: [] as RootContent[], hints: [] as RootContent[], solution: [] as RootContent[]};
    let section = '';
    let hasStarter = false;
    let hints = 0;
    for (const n of tree.children) {
      if (n.type === 'heading' && n.depth === 2) section = textOf(n).trim().toLowerCase();
      if (section === 'starter code') { hasStarter = true; continue; }
      if (!section) title.push(n);
      else if (SOLUTION.has(section)) pane.solution.push(n);
      else if (section === 'hints') {
        if (n.type !== 'list') { pane.hints.push(n); continue; }
        hints += n.children.length;
        pane.hints.push(el('Hints', [attr('items', JSON.stringify(n.children.map((li) => toSafeHtml(li.children))))]));
      } else pane.problem.push(n);
    }
    const tab = (name: string, children: RootContent[] = []) => el('Pane', [attr('tab', name)], children);
    tree.children = [el('Workbench', [attr('id', fm.id), attr('hasStarter', String(hasStarter)), attr('hints', String(hints))], [
      ...title,
      tab('problem', pane.problem),
      ...(hints ? [tab('hints', pane.hints)] : []),
      tab('solution', pane.solution),
      tab('notes'),
      el('ProblemWorkspace', [attr('id', fm.id)]),
    ])];
  };
}
