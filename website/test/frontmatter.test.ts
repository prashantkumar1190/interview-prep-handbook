import { test, expect } from 'vitest';
import { parse } from 'yaml';
import { deriveMeta, applyFrontmatter } from '../scripts/frontmatter.mjs';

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
