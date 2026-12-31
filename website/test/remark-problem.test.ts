import {test, expect} from 'vitest';
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import {VFile} from 'vfile';
import type {Root} from 'mdast';
import remarkProblem from '../plugins/remark-problem';

const MD = `## Problem

Do it.

## Hints

1. First **hint**
2. Second <script>x</script>

## Approach

Think.

## Complexity

O(n).

## Solution

\`\`\`java
int x;
\`\`\`

## Starter code

\`\`\`java starter
class S {}
\`\`\`

## Follow-ups

- more
`;
function run(md: string, frontMatter: Record<string, unknown>) {
  const p = unified().use(remarkParse).use(remarkGfm).use(remarkProblem);
  const file = new VFile({value: md, data: {frontMatter}});
  return p.runSync(p.parse(file), file) as Root;
}
const name = (n: any) => n.name ?? (n.type === 'heading' ? `h:${n.children[0].value}` : n.type);
const attrs = (n: any) => Object.fromEntries(n.attributes.map((a: any) => [a.name, a.value]));
const P = {id: 'two-sum', difficulty: 'easy'};

const panes = (wb: any) => wb.children.filter((n: any) => n.name === 'Pane');
const tab = (wb: any, t: string) => panes(wb).find((p: any) => attrs(p).tab === t);

test('emits Workbench with problem/hints/solution/notes panes', () => {
  const kids: any[] = run(`# Two Sum\n\n${MD}`, P).children;
  expect(kids.map(name)).toEqual(['Workbench']);
  const wb = kids[0];
  expect(attrs(wb)).toEqual({id: 'two-sum', hasStarter: 'true', hints: '2'});
  // the title rides along so the header row can hold it; the code slot comes last
  expect(wb.children.map(name)).toEqual(['h:Two Sum', 'Pane', 'Pane', 'Pane', 'Pane', 'ProblemWorkspace']);
  expect(panes(wb).map((p: any) => attrs(p).tab)).toEqual(['problem', 'hints', 'solution', 'notes']);
  expect(tab(wb, 'problem').children.map(name)).toEqual(['h:Problem', 'paragraph']);
  const hints = tab(wb, 'hints').children;
  expect(hints.map(name)).toEqual(['h:Hints', 'Hints']);
  expect(JSON.parse(attrs(hints[1]).items)).toEqual(['<p>First <strong>hint</strong></p>', '<p>Second x</p>']);
  expect(tab(wb, 'solution').children.map(name)).toEqual(['h:Approach', 'paragraph', 'h:Complexity', 'paragraph', 'h:Solution', 'code', 'h:Follow-ups', 'list']);
  expect(tab(wb, 'notes').children).toEqual([]);
  expect(attrs(wb.children.at(-1))).toEqual({id: 'two-sum'});
  expect(JSON.stringify(kids)).not.toContain('Starter code');
  expect(JSON.stringify(kids)).not.toContain('"value":"Workspace"'); // no inserted heading
});

test('no hints → no hints pane; no starter → hasStarter false', () => {
  const md = MD.replace(/## Hints[\s\S]*?(?=## Approach)/, '').replace(/## Starter code[\s\S]*?(?=## Follow-ups)/, '');
  const wb: any = run(md, P).children[0];
  expect(panes(wb).map((p: any) => attrs(p).tab)).toEqual(['problem', 'solution', 'notes']);
  expect(attrs(wb).hasStarter).toBe('false');
  expect(attrs(wb).hints).toBe('0');
});

test('follow-ups go to the solution pane', () => {
  const wb: any = run(`${MD}\n## Examples\n\nex\n\n## Constraints\n\n- c\n`, P).children[0];
  expect(tab(wb, 'solution').children.map(name)).toContain('h:Follow-ups');
  // examples and constraints stay with the statement, wherever they appear
  expect(tab(wb, 'problem').children.map(name)).toEqual(['h:Problem', 'paragraph', 'h:Examples', 'paragraph', 'h:Constraints', 'list']);
});

test('other docs are untouched', () => {
  const kids: any[] = run(MD, {id: 'x'}).children;
  expect(kids.map(name)).not.toContain('Workbench');
  expect(kids.map(name)).toContain('h:Starter code');
});

test('similar problems go into the solution pane (their notes name the technique)', () => {
  const wb: any = run(`${MD}\n## Similar problems\n\n- Other — same trick\n`, P).children[0];
  expect(tab(wb, 'solution').children.map(name)).toEqual(['h:Approach', 'paragraph', 'h:Complexity', 'paragraph', 'h:Solution', 'code', 'h:Follow-ups', 'list', 'h:Similar problems', 'list']);
});
