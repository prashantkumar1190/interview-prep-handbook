import {test, expect} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import type {Root, RootContent} from 'mdast';
import {parseCards} from '../../src/core/content-types/card/parse';
import {parseQuizzes} from '../../src/core/content-types/quiz/parse';
import {toSafeHtml, mdToSafeHtml} from '../../src/core/content-types/html';

const md = (s: string) => unified().use(remarkParse).use(remarkGfm).parse(s) as Root;
const sha8 = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 8);
const text = (nodes: RootContent[] | any[]): string =>
  nodes.map((n: any) => (n.value ?? '') + (n.children ? text(n.children) : '')).join('');

test('same-paragraph Q/A (flashcards style)', () => {
  const {cards, errors} = parseCards(md('## Caching\n\n**Q: Why cache?**\nA: Memory is fast.'), 'sd-x');
  expect(errors).toEqual([]);
  expect(cards).toHaveLength(1);
  expect(text(cards[0].question)).toBe('Why cache?');
  expect(toSafeHtml(cards[0].answer)).toBe('<p>Memory is fast.</p>');
  expect(cards[0].kind).toBe('flash');
  expect(cards[0].id).toBe('sd-x#' + sha8('why cache?'));
});

test('blockquote answer and code-block answer run until the next Q', () => {
  const src = '## Interview\n\n**Q: Volatile?**\n> Visibility only.\n\n**Q: Singleton?**\n```java\nclass S {}\n```\n\nUse a holder.\n';
  const {cards} = parseCards(md(src), 'dsa-c');
  expect(cards.map((c) => text(c.question))).toEqual(['Volatile?', 'Singleton?']);
  expect(toSafeHtml(cards[0].answer)).toContain('<blockquote>');
  expect(toSafeHtml(cards[1].answer)).toContain('class S {}');
  expect(toSafeHtml(cards[1].answer)).toContain('Use a holder.');
});

test('**Q:** prefix variant with A: in the next paragraph', () => {
  const {cards} = parseCards(md('**Q:** Why put a cache in front?\n\nA: Hot keys.\n\nMore detail.'), 'm');
  expect(text(cards[0].question)).toBe('Why put a cache in front?');
  expect(toSafeHtml(cards[0].answer)).toBe('<p>Hot keys.</p>\n<p>More detail.</p>');
});

test('kind from nearest heading: Pretest → pretest, Check yourself → check', () => {
  const {cards} = parseCards(md('## Pretest\n\n**Q: a?**\nA: 1\n\n## Check yourself\n\n**Q: b?**\nA: 2\n\n### Notes\n\n**Q: c?**\nA: 3'), 'm');
  expect(cards.map((c) => c.kind)).toEqual(['pretest', 'check', 'flash']);
});

test('answer stops at heading and ---', () => {
  const {cards} = parseCards(md('**Q: a?**\nA: one\n\n---\n\nnot answer\n\n**Q: b?**\nA: two\n\n## Next\n\nnot answer'), 'm');
  expect(toSafeHtml(cards[0].answer)).toBe('<p>one</p>');
  expect(toSafeHtml(cards[1].answer)).toBe('<p>two</p>');
});

test('answer stops at a quiz block', () => {
  const {cards} = parseCards(md('**Q: a?**\nA: one\n\n```quiz\nq: x\n```\n'), 'm');
  expect(cards[0].length).toBe(1);
  expect(toSafeHtml(cards[0].answer)).toBe('<p>one</p>');
});

test('id ignores case and whitespace in the question', () => {
  const a = parseCards(md('**Q: Why   Cache?**\nA: x'), 'm').cards[0].id;
  const b = parseCards(md('**Q:** why cache?\n\nA: y'), 'm').cards[0].id;
  expect(a).toBe(b);
});

test('index/length cover the card span in root.children', () => {
  const root = md('# T\n\n**Q: a?**\n\nA: 1\n\nmore\n\n## H');
  const [c] = parseCards(root, 'm').cards;
  expect(c.index).toBe(1);
  expect(c.length).toBe(3);
});

test('reports empty answers and duplicate questions with line numbers', () => {
  const {errors} = parseCards(md('**Q: a?**\n\n## H\n\n**Q: b?**\nA: 1\n\n**Q: B?**\nA: 2'), 'm');
  expect(errors).toEqual([
    {line: 1, message: 'Card "a?" has no answer'},
    {line: 8, message: 'Duplicate card question "B?" (same id as line 5)'},
  ]);
});

const QUIZ = '## Quiz\n\n```quiz\nq: Strongest fit?\noptions:\n  - Cassandra\n  - PostgreSQL\nanswer: 1\nexplain: Multi-row **ACID**.\n```\n';

test('quiz: parses YAML block, id is <module>#q<hash>', () => {
  const {quizzes, errors} = parseQuizzes(md(QUIZ), 'sd-sql');
  expect(errors).toEqual([]);
  expect(quizzes[0]).toMatchObject({id: 'sd-sql#q' + sha8('strongest fit?'), q: 'Strongest fit?', options: ['Cassandra', 'PostgreSQL'], answer: 1, index: 1});
  expect(mdToSafeHtml(quizzes[0].explain)).toBe('<p>Multi-row <strong>ACID</strong>.</p>');
});

test('quiz: answer out of range and missing options are errors with the block line', () => {
  const bad = '# T\n\n```quiz\nq: x\noptions: [a, b]\nanswer: 2\nexplain: e\n```\n\n```quiz\nq: y\nanswer: 0\nexplain: e\n```\n\n```quiz\nq: [\n```\n';
  const {quizzes, errors} = parseQuizzes(md(bad), 'm');
  expect(quizzes).toEqual([]);
  expect(errors.map((e) => e.line)).toEqual([3, 10, 16]);
  expect(errors[0].message).toMatch(/answer 2 is out of range/);
  expect(errors[1].message).toMatch(/options/);
  expect(errors[2].message).toMatch(/YAML/);
});

test('sanitizes unsafe HTML', () => {
  const html = mdToSafeHtml('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\nok <b onclick=alert(1)>x</b> [x](javascript:alert(1))');
  expect(html).not.toMatch(/script|onerror|onclick|javascript:/);
  expect(html).toContain('ok');
});

test('real content parses with no errors', () => {
  const dir = path.resolve(__dirname, '../../../content');
  const files = (function walk(d: string): string[] {
    return fs.readdirSync(d, {withFileTypes: true}).flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []);
  })(dir);
  let cards = 0;
  const errors: string[] = [];
  for (const f of files) {
    const body = fs.readFileSync(f, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
    const root = md(body);
    const c = parseCards(root, 'm');
    const q = parseQuizzes(root, 'm');
    cards += c.cards.length;
    errors.push(...[...c.errors, ...q.errors].map((e) => `${path.relative(dir, f)}:${e.line} ${e.message}`));
  }
  expect(errors).toEqual([]);
  expect(cards).toBe(72);
});

// ---- problems ----
import {parseProblem} from '../../src/core/content-types/problem/parse';

const FMP = {id: 'two-sum', title: 'Two Sum', slug: '/dsa/problems/two-sum', difficulty: 'easy', patterns: ['arrays-hashing']};
const PROB = [
  '# Two Sum', '', '## Problem', '', 'Find two indices.', '', '## Examples', '',
  '```input', 'nums = [2,7], target = 9', '```', '', '```output', '[0,1]', '```', '',
  '```input', 'nums = [3,3], target = 6', '```', '', '```output', '[0,1]', '```', '',
  '## Solution', '', '```python', 'print(1)', '```', '', '```java', 'class A {}', '```', '',
  '## Starter code', '', '```java', 'public class Main {}', '```', '',
].join('\n');
const pp = (s: string, fm: Record<string, unknown> = FMP) => parseProblem(md(s), fm as any);
const without = (s: string, from: string, to: string) => s.replace(new RegExp(from + '[\\s\\S]*?(?=' + to + ')'), '');

test('problem: examples in order and starters by language', () => {
  const {data, errors} = pp(PROB);
  expect(errors).toEqual([]);
  expect(data).toEqual({
    id: 'two-sum', title: 'Two Sum', difficulty: 'easy', patterns: ['arrays-hashing'], permalink: '/learn/dsa/problems/two-sum/',
    examples: [{input: 'nums = [2,7], target = 9', output: '[0,1]'}, {input: 'nums = [3,3], target = 6', output: '[0,1]'}],
    starters: {java: 'public class Main {}'},
  });
});

test('problem: missing Problem and Solution sections', () => {
  expect(pp(without(PROB, '## Problem', '## Examples')).errors).toEqual([{line: 1, message: 'Missing "## Problem" section'}]);
  expect(pp(without(PROB, '## Solution', '## Starter')).errors).toEqual([{line: 1, message: 'Missing "## Solution" section'}]);
});

test('problem: input without output, unsupported starter language, bad pattern and difficulty', () => {
  const noOut = PROB.replace('```output\n[0,1]\n```\n\n```input\nnums = [3,3]', '```input\nnums = [3,3]');
  expect(pp(noOut).errors).toEqual([{line: 9, message: 'Examples: input block has no output block after it'}]);
  const rust = PROB.replace('```java\npublic class Main {}', '```rust\nfn main() {}');
  expect(pp(rust).errors).toEqual([{line: 37, message: 'Starter code: unsupported language "rust" (use python, java, ts, js, cpp, go)'}]);
  expect(pp(PROB, {...FMP, patterns: ['arrays-hashing', 'nope']}).errors)
    .toEqual([{line: 1, message: 'Unknown pattern "nope" (see scripts/patterns.json)'}]);
  expect(pp(PROB, {...FMP, difficulty: 'impossible'}).errors)
    .toEqual([{line: 1, message: 'difficulty "impossible" must be easy, medium or hard'}]);
});
