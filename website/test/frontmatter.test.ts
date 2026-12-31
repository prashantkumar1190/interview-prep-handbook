import { describe, it, test, expect } from 'vitest';
import { parse } from 'yaml';
import { deriveMeta, applyFrontmatter, categoryLabel } from '../scripts/frontmatter.mjs';

const parseFrontmatter = (md: string) => parse(md.match(/^---\n([\s\S]*?)\n---\n/)![1]);

test('module file', () => expect(deriveMeta('system-design/03-caching/caching.md', '# Caching & CDN\n'))
  .toMatchObject({ id: 'sd-caching', slug: '/system-design/caching', title: 'Caching & CDN', track: 'system-design' }));

test('folder readme', () => expect(deriveMeta('system-design/03-caching/README.md', '# Caching\n'))
  .toMatchObject({ id: 'sd-caching-overview', slug: '/system-design/caching/overview' }));

test('track root readme', () => expect(deriveMeta('dsa/README.md', '# DSA\n'))
  .toMatchObject({ id: 'dsa-overview', slug: '/dsa' }));

test('nested cert', () => expect(deriveMeta('certifications/claude/ccar-f/README.md', '# X\n'))
  .toMatchObject({ id: 'cert-claude-ccar-f-overview', track: 'certifications' }));

test('root-level module', () => expect(deriveMeta('system-design/00-estimation-cheat-sheet.md', '# Est\n'))
  .toMatchObject({ id: 'sd-estimation-cheat-sheet', slug: '/system-design/estimation-cheat-sheet' }));

test('title falls back to Title Case base name', () =>
  expect(deriveMeta('dsa/01-foundations/big-o.md', 'no heading here').title).toBe('Big O'));

test('minutes', () => expect(deriveMeta('dsa/a.md', 'word '.repeat(450)).minutes).toBe(3));

test('escapes YAML-hostile titles', () => {
  const src = '# CAP: "Pick 2" #1\nbody';
  const out = applyFrontmatter(src, deriveMeta('dsa/cap.md', src));
  expect(parseFrontmatter(out).title).toBe('CAP: "Pick 2" #1');
});

test('key order', () => {
  const out = applyFrontmatter('# T\nx', deriveMeta('dsa/t.md', '# T\nx'));
  expect(Object.keys(parseFrontmatter(out))).toEqual(['id', 'title', 'slug', 'track', 'prerequisites', 'minutes', 'tags']);
});

test('is idempotent', () => {
  const once = applyFrontmatter('# T\nx', deriveMeta('dsa/t.md', '# T\nx'));
  expect(applyFrontmatter(once, deriveMeta('dsa/t.md', once))).toBe(once);
});

test('keeps existing id/slug', () => {
  const src = '---\nid: custom\nslug: /x\n---\n# T\n';
  expect(parseFrontmatter(applyFrontmatter(src, deriveMeta('dsa/t.md', src)))).toMatchObject({ id: 'custom', slug: '/x' });
});

test('body is preserved after frontmatter', () => {
  const out = applyFrontmatter('# T\n\nbody --- text\n', deriveMeta('dsa/t.md', '# T\n'));
  expect(out.endsWith('\n# T\n\nbody --- text\n')).toBe(true);
});

test('reads frontmatter from CRLF files instead of stacking a second block', () => {
  const src = '---\r\nid: custom\r\nslug: /x\r\n---\r\n# T\r\nbody\r\n';
  const out = applyFrontmatter(src, deriveMeta('dsa/t.md', src));
  expect(parseFrontmatter(out)).toMatchObject({ id: 'custom', slug: '/x' });
  expect(out.match(/^---$/gm)).toHaveLength(2);
});

describe('categoryLabel', () => {
  it('uses the folder README title without the "Module NN —" prefix or a subtitle', () => {
    expect(categoryLabel('05-apis-services', 'Module 05 — APIs & Services')).toBe('APIs & Services');
    expect(categoryLabel('02-rag', 'Module 02 — RAG (Retrieval-Augmented Generation)')).toBe('RAG');
    expect(categoryLabel('ccdv-f', 'CCDV-F — Claude Certified Developer: Foundations')).toBe('CCDV-F');
    expect(categoryLabel('08-case-studies', 'System Design Case Studies', 'System Design')).toBe('Case Studies');
  });
  it('falls back to the folder name, keeping acronyms and small words', () => {
    expect(categoryLabel('12-ai-for-small-business')).toBe('AI for Small Business');
    expect(categoryLabel('08-llms-vs-slms')).toBe('LLMs vs SLMs');
    expect(categoryLabel('08-low-level-design')).toBe('Low Level Design');
  });
});

test('problem file: id is the file name, slug is under /dsa/problems', () =>
  expect(deriveMeta('dsa/10-problems/two-sum.md', '# Two Sum\n')).toMatchObject({ id: 'two-sum', slug: '/dsa/problems/two-sum', track: 'dsa' }));

test('problems folder README keeps the module rule', () =>
  expect(deriveMeta('dsa/10-problems/README.md', '# Problems\n')).toMatchObject({ id: 'dsa-problems-overview', slug: '/dsa/problems/overview' }));

test('keeps author-written problem keys', () => {
  const src = '---\ndifficulty: easy\npatterns: [arrays-hashing]\nlists: [blind-75]\nsource: https://x.test\n---\n# T\n';
  expect(parseFrontmatter(applyFrontmatter(src, deriveMeta('dsa/10-problems/t.md', src))))
    .toMatchObject({ id: 't', difficulty: 'easy', patterns: ['arrays-hashing'], lists: ['blind-75'], source: 'https://x.test' });
});
