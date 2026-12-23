// Groups ≥2 directly adjacent fenced code blocks in different supported languages into
// <LangTabs><TabItem value=lang label=..>code</TabItem>…</LangTabs>. Content stays plain markdown.
import LANGS_JSON from './langs.json' with { type: 'json' };

export const LANGS = LANGS_JSON;
const ORDER = new Map(LANGS.map((l, i) => [l.lang, i]));
const attr = (name, value) => ({ type: 'mdxJsxAttribute', name, value });
const isTabbable = (n) => n.type === 'code' && ORDER.has(n.lang);

function toTabs(run) {
  const sorted = [...run].sort((a, b) => ORDER.get(a.lang) - ORDER.get(b.lang));
  return {
    type: 'mdxJsxFlowElement',
    name: 'LangTabs',
    attributes: [],
    children: sorted.map((code) => ({
      type: 'mdxJsxFlowElement',
      name: 'TabItem',
      attributes: [attr('value', code.lang), attr('label', LANGS[ORDER.get(code.lang)].label)],
      children: [code],
    })),
  };
}

function groupChildren(parent) {
  if (!Array.isArray(parent.children)) return;
  const out = [];
  let run = [];
  const flush = () => {
    if (run.length >= 2) out.push(toTabs(run));
    else out.push(...run);
    run = [];
  };
  for (const child of parent.children) {
    if (isTabbable(child) && !run.some((c) => c.lang === child.lang)) run.push(child);
    else {
      flush();
      if (isTabbable(child)) run.push(child); // same-language repeat starts a new run
      else { groupChildren(child); out.push(child); }
    }
  }
  flush();
  parent.children = out;
}

export default function remarkCodeTabs() {
  return (tree) => groupChildren(tree);
}
