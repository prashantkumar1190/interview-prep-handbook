// Restructures problem pages (frontmatter `difficulty`): ## Hints list → <Hints>, ## Starter code dropped
// (the workspace owns it), Approach/Complexity/Solution/Similar problems → <Reveal>, and a <ProblemWorkspace> slot before them
// (under a ## Workspace heading when the page has a starter).
// Must run before remark-code-tabs so solution blocks inside the Reveal still become language tabs.
import type {Root, RootContent} from 'mdast';
import type {VFile} from 'vfile';
import {toSafeHtml} from '../../src/core/content-types/html';

const attr = (name: string, value: string) => ({type: 'mdxJsxAttribute', name, value});
const el = (name: string, attributes: unknown[], children: unknown[] = []) =>
  ({type: 'mdxJsxFlowElement', name, attributes, children}) as unknown as RootContent;
const textOf = (n: any): string => n.value ?? (n.children ?? []).map(textOf).join('');
// similar problems' notes name the technique, so hidden mode must lock them with the approach
const REVEALED = new Set(['approach', 'complexity', 'solution', 'similar problems']);

export default function remarkProblem() {
  return (tree: Root, file: VFile) => {
    const fm = (file.data as {frontMatter?: {id?: unknown; difficulty?: unknown}}).frontMatter;
    if (typeof fm?.id !== 'string' || !fm.difficulty) return;

    const out: RootContent[] = [];
    const revealed: RootContent[] = [];
    let at = -1; // where the Reveal goes: where the first revealed section started
    let section = '';
    let hasStarter = false;
    for (const n of tree.children) {
      if (n.type === 'heading' && n.depth === 2) section = textOf(n).trim().toLowerCase();
      if (section === 'starter code') { hasStarter = true; continue; }
      if (REVEALED.has(section)) {
        if (at < 0) at = out.length;
        revealed.push(n);
      } else if (section === 'hints' && n.type === 'list') {
        const items = n.children.map((li) => toSafeHtml(li.children));
        out.push(el('Hints', [attr('items', JSON.stringify(items))]));
      } else out.push(n);
    }
    // a heading so the editor is in the TOC and heading navigation, not read as part of Hints
    const heading = {type: 'heading', depth: 2, children: [{type: 'text', value: 'Workspace'}]} as RootContent;
    const workspace = el('ProblemWorkspace', [attr('id', fm.id)]);
    const reveal = el('Reveal', [attr('label', 'Show approach and solution')], revealed);
    out.splice(at < 0 ? out.length : at, 0, ...(hasStarter ? [heading] : []), workspace, ...(revealed.length ? [reveal] : []));
    tree.children = out;
  };
}
