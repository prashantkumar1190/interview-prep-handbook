import {test, expect} from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {loadContent} from '../scripts/learning/loadContent';
import {churnReport} from '../scripts/learning/churn';

const fm = (o: Record<string, unknown>) =>
  '---\n' + Object.entries({prerequisites: [], minutes: 5, tags: [], ...o}).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n') + '\n---\n';

function fixture(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'content-'));
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), {recursive: true});
    fs.writeFileSync(path.join(dir, rel), body);
  }
  return dir;
}

const QUIZ = (answer: number) => '```quiz\nq: Pick `one`?\noptions: [a, b]\nanswer: ' + answer + '\nexplain: Because **b**.\n```\n';

test('emits a manifest and module JSON with sanitized HTML', () => {
  const dir = fixture({
    'system-design/a.md': fm({id: 'sd-a', title: 'A', slug: '/system-design/a', track: 'system-design'}) +
      '# A\n\n## Check yourself\n\n**Q: Why?**\nA: Because <script>x</script>.\n\n## Quiz\n\n' + QUIZ(1),
    'dsa/b.md': fm({id: 'dsa-b', title: 'B', slug: '/dsa/b', track: 'dsa', prerequisites: ['sd-a']}) + '# B\n',
  });
  const {manifest, modules, errors} = loadContent(dir);
  expect(errors).toEqual([]);
  expect(manifest.modules).toEqual([
    {id: 'dsa-b', title: 'B', track: 'dsa', permalink: '/learn/dsa/b/', cards: 0, quizzes: 0, pretest: 0},
    {id: 'sd-a', title: 'A', track: 'system-design', permalink: '/learn/system-design/a/', cards: 1, quizzes: 1, pretest: 0},
  ]);
  expect(manifest.contentVersion).toMatch(/^\w+$/);
  const a = modules.find((m) => m.id === 'sd-a')!;
  expect(a.cards[0]).toMatchObject({type: 'card', moduleId: 'sd-a', kind: 'check', qHtml: '<p>Why?</p>', aHtml: '<p>Because x.</p>'});
  expect(a.quizzes[0]).toMatchObject({type: 'quiz', moduleId: 'sd-a', qHtml: '<p>Pick <code>one</code>?</p>',
    options: ['a', 'b'], answer: 1, explainHtml: '<p>Because <strong>b</strong>.</p>'});
});

test('reports schema, duplicate, prerequisite, track and quiz errors with file and line', () => {
  const dir = fixture({
    'system-design/a.md': fm({id: 'sd-a', title: 'A', slug: '/system-design/a', track: 'system-design', prerequisites: ['nope']}) + '# A\n',
    'system-design/b.md': fm({id: 'sd-a', title: 'B', slug: '/system-design/b', track: 'system-design'}) + '# B\n',
    'dsa/c.md': fm({id: 'dsa-c', title: 'C', slug: '/dsa/c', track: 'cooking'}) + '# C\n',
    'dsa/d.md': fm({id: 'dsa-d', title: 'D', slug: '/dsa/d', track: 'dsa', minutes: 0}) + '# D\n\n' + QUIZ(5),
  });
  const {errors} = loadContent(dir);
  expect(errors).toEqual(expect.arrayContaining([
    expect.stringMatching(/^system-design\/a\.md: unknown prerequisite "nope"$/),
    expect.stringMatching(/^system-design\/b\.md: duplicate id "sd-a" \(also in system-design\/a\.md\)$/),
    expect.stringMatching(/^dsa\/c\.md: frontmatter track/),
    expect.stringMatching(/^dsa\/d\.md: frontmatter minutes/),
    expect.stringMatching(/^dsa\/d\.md:12 Quiz "Pick `one`\?": answer 5 is out of range/),
  ]));
  expect(errors).toHaveLength(5);
});

test('churnReport lists removed or changed card ids', () => {
  expect(churnReport(['a#1', 'a#2'], ['a#2', 'a#3'])).toBe('### Card progress will reset\n\nThese card or quiz ids were removed or their question changed:\n\n- `a#1`\n\n1 added.\n');
  expect(churnReport(['a#1'], ['a#1', 'a#2'])).toBe('');
});

test('real content has no errors', () => {
  const {errors, manifest} = loadContent(path.resolve(__dirname, '../../content'));
  expect(errors).toEqual([]);
  expect(manifest.modules.find((m) => m.id === 'sd-flashcards')).toMatchObject({cards: 60});
}, 30_000); // parses every content file; slow on CI runners

test('migrated quizzes round-trip', () => {
  const {modules} = loadContent(path.resolve(__dirname, '../../content'));
  const counts = Object.fromEntries(modules.filter((m) => m.quizzes.length).map((m) => [m.id, m.quizzes.length]));
  expect(counts).toEqual({
    'sd-sql-vs-nosql': 10, 'sd-caching': 8, 'sd-distributed-systems': 8, 'sd-messaging': 8, 'sd-storage': 8,
    'sd-apis-services-apis': 5, 'sd-estimation-cheat-sheet': 5, 'sd-fundamentals': 5,
    'ai-enterprise-ai': 8, 'ai-ai-for-small-business': 8,
  });
  const q2 = modules.find((m) => m.id === 'sd-sql-vs-nosql')!.quizzes[1];
  expect(q2.answer).toBe(2);
  expect(q2.options[2]).toMatch(/^PostgreSQL/);
}, 30_000); // parses every content file; slow on CI runners

test('rejects ids that are not safe file names', () => {
  const dir = fixture({'dsa/x.md': fm({id: '../../evil', title: 'X', slug: '/dsa/x', track: 'dsa'}) + '# X\n'});
  expect(loadContent(dir).errors).toEqual([expect.stringMatching(/^dsa\/x\.md: frontmatter id must be lowercase letters, digits and dashes$/)]);
});

const PROBLEM = (extra = '') => '# Two Sum\n\n## Problem\n\nFind two indices.\n\n## Examples\n\n```input\na\n```\n\n```output\nb\n```\n\n## Solution\n\n```java\nSECRET_SOLUTION\n```\n\n## Starter code\n\n```java\nclass Main {}\n```\n' + extra;
const pfm = (o: Record<string, unknown> = {}) => fm({id: 'two-sum', title: 'Two Sum', slug: '/dsa/problems/two-sum', track: 'dsa',
  difficulty: 'easy', patterns: ['arrays-hashing'], lists: ['blind-75'], ...o});

test('problem goes to manifest.problems, not modules, and its JSON has no solution', () => {
  const dir = fixture({'dsa/10-problems/two-sum.md': pfm() + PROBLEM(), 'dsa/b.md': fm({id: 'dsa-b', title: 'B', slug: '/dsa/b', track: 'dsa'}) + '# B\n'});
  const {manifest, modules, problems, errors} = loadContent(dir);
  expect(errors).toEqual([]);
  expect(manifest.modules.map((m) => m.id)).toEqual(['dsa-b']);
  expect(modules.map((m) => m.id)).toEqual(['dsa-b']);
  expect(manifest.problems).toEqual([{id: 'two-sum', title: 'Two Sum', difficulty: 'easy', patterns: ['arrays-hashing'],
    lists: ['blind-75'], permalink: '/learn/dsa/problems/two-sum/', hasStarter: true}]);
  expect(JSON.stringify(problems)).not.toContain('SECRET_SOLUTION');
  expect(problems[0].examples).toEqual([{input: 'a', output: 'b'}]);
});

test('problem errors carry file and line; difficulty is rejected outside the problems folder', () => {
  const dir = fixture({
    'dsa/10-problems/two-sum.md': pfm({patterns: ['nope']}) + PROBLEM(),
    'dsa/c.md': fm({id: 'dsa-c', title: 'C', slug: '/dsa/c', track: 'dsa', difficulty: 'easy'}) + '# C\n',
  });
  expect(loadContent(dir).errors).toEqual([
    'dsa/10-problems/two-sum.md:1 Unknown pattern "nope" (see scripts/patterns.json)',
    'dsa/c.md: frontmatter difficulty is only allowed on problem pages (dsa/10-problems/)',
  ]);
});

test('migrated problems', () => {
  const root = path.resolve(__dirname, '../../content');
  const {manifest, problems, errors} = loadContent(root);
  expect(errors).toEqual([]);
  expect(problems).toHaveLength(140);
  expect(new Set(problems.flatMap((p) => p.patterns)).size).toBe(17);
  expect(problems.filter((p) => p.starters.java && p.examples.length)).toHaveLength(24);
  const dir = path.join(root, 'dsa/10-problems');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
  expect(files.filter((s) => s.includes('\n## Hints\n'))).toHaveLength(12);
  for (const s of files) {
    expect(s).toMatch(/\n## Problem\n\n\S/);
    expect(s).toMatch(/\n## Solution\n[\s\S]*?```java\n/);
  }
  const sum = (k: 'cards' | 'quizzes') => manifest.modules.reduce((n, m) => n + m[k], 0);
  expect([sum('cards'), sum('quizzes')]).toEqual([72, 73]);
});

test('timed practice', () => {
  const dir = path.resolve(__dirname, '../../content/system-design/08-case-studies');
  const sections: [string, number][] = [['Requirements', 5], ['Estimation', 3], ['API Design', 4], ['Data Model', 5], ['High-Level Design', 10], ['Deep Dive', 13], ['Bottlenecks & Trade-offs', 5]];
  for (const f of ['01-url-shortener', '02-rate-limiter', '05-chat-system', '12-video-streaming', '17-payment-system']) {
    const s = fs.readFileSync(path.join(dir, `${f}.md`), 'utf8');
    const i = s.indexOf('\n## Timed practice\n');
    expect(i, f).toBeGreaterThan(-1);
    const body = s.slice(i + '\n## Timed practice\n'.length).split(/\n## /)[0];
    expect(body, f).toMatch(/^\n\S[^\n]*\n\n### /); // prompt first
    const parts = body.split(/\n### /).slice(1);
    expect(parts.map((p) => p.split('\n')[0]), f).toEqual(sections.map(([n, m]) => `${n} (${m} min)`));
    for (const p of parts) {
      expect(p, f).toMatch(/^[^\n]+\n\n\S[^\n]*\n\n- \[ \] \S/); // hint paragraph, then checklist
    }
  }
});
