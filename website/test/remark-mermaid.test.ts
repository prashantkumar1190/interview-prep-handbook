import { test, expect } from 'vitest';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMermaid from '../plugins/remark-mermaid/index.mjs';

const run = (md: string): any => {
  const proc = unified().use(remarkParse).use(remarkMermaid);
  return proc.runSync(proc.parse(md));
};
const code = (tree: any) => tree.children.find((n: any) => n.type === 'code');

test('adds accTitle from the nearest preceding heading, after the declaration line', () =>
  expect(code(run('## The Four Tiers\n\n```mermaid\nflowchart LR\n  A --> B\n```')).value)
    .toBe('flowchart LR\n  accTitle: The Four Tiers\n  A --> B'));

test('uses the closest heading, not an earlier one', () =>
  expect(code(run('# Page\n\n## Write path\n\n```mermaid\ngraph TD\nA-->B\n```')).value).toContain('accTitle: Write path'));

test('keeps an existing accTitle', () =>
  expect(code(run('## H\n\n```mermaid\nflowchart LR\naccTitle: Mine\nA-->B\n```')).value).toBe('flowchart LR\naccTitle: Mine\nA-->B'));

test('skips %%{init}%% directives and comments before the declaration', () =>
  expect(code(run('## H\n\n```mermaid\n%%{init: {"theme":"base"}}%%\nsequenceDiagram\nA->>B: hi\n```')).value)
    .toBe('%%{init: {"theme":"base"}}%%\nsequenceDiagram\n  accTitle: H\nA->>B: hi'));

test('falls back to "Diagram" with no heading', () =>
  expect(code(run('```mermaid\npie\n"a": 1\n```')).value).toContain('accTitle: Diagram'));

test('strips characters that would break the accTitle line', () =>
  expect(code(run('## A: b\n\n```mermaid\nflowchart LR\nA-->B\n```')).value).toContain('accTitle: A b'));

test('non-mermaid code untouched', () =>
  expect(code(run('## H\n\n```java\nint x;\n```')).value).toBe('int x;'));

test('turns <small> (unsupported by Mermaid 13) into <i> so details stay secondary', () =>
  expect(code(run('## H\n\n```mermaid\nflowchart LR\nA["<b>T</b><br/><small>d1<br/>d2</small>"]\n```')).value)
    .toContain('A["<b>T</b><br/><i>d1<br/>d2</i>"]'));

test('leaves unknown diagram types without accTitle', () =>
  expect(code(run('## H\n\n```mermaid\nmindmap\n  root\n```')).value).toBe('mindmap\n  root'));
