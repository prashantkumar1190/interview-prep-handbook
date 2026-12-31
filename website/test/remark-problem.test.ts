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

test('a problem page is restructured: hints, workspace, revealed solution, no starter', () => {
  const kids: any[] = run(MD, P).children;
  expect(kids.map(name)).toEqual(['h:Problem', 'paragraph', 'h:Hints', 'Hints', 'h:Workspace', 'ProblemWorkspace', 'Reveal', 'h:Follow-ups', 'list']);
  expect(JSON.parse(attrs(kids[3]).items)).toEqual(['<p>First <strong>hint</strong></p>', '<p>Second x</p>']);
  expect(attrs(kids[5])).toEqual({id: 'two-sum'});
  expect(attrs(kids[6]).label).toBe('Show approach and solution');
  expect(kids[6].children.map(name)).toEqual(['h:Approach', 'paragraph', 'h:Complexity', 'paragraph', 'h:Solution', 'code']);
});

test('no starter, no Workspace heading', () => {
  const kids: any[] = run(MD.replace(/## Starter code[\s\S]*?(?=## Follow-ups)/, ''), P).children;
  expect(kids.map(name)).toEqual(['h:Problem', 'paragraph', 'h:Hints', 'Hints', 'ProblemWorkspace', 'Reveal', 'h:Follow-ups', 'list']);
});

test('other docs are untouched', () => {
  const kids: any[] = run(MD, {id: 'x'}).children;
  expect(kids.map(name)).not.toContain('Reveal');
  expect(kids.map(name)).toContain('h:Starter code');
});

test('similar problems go into the Reveal (their notes name the technique)', () => {
  const kids: any[] = run(`${MD}\n## Similar problems\n\n- Other — same trick\n`, P).children;
  expect(kids.map(name)).toEqual(['h:Problem', 'paragraph', 'h:Hints', 'Hints', 'h:Workspace', 'ProblemWorkspace', 'Reveal', 'h:Follow-ups', 'list']);
  expect(kids[6].children.map(name)).toEqual(['h:Approach', 'paragraph', 'h:Complexity', 'paragraph', 'h:Solution', 'code', 'h:Similar problems', 'list']);
});
