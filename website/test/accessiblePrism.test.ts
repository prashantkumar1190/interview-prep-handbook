import { test, expect } from 'vitest';
import { themes } from 'prism-react-renderer';
import { accessibleTheme, contrast } from '../plugins/accessiblePrism.mjs';

const colors = (t: any) => [t.plain.color, ...t.styles.map((s: any) => s.style.color)].filter(Boolean);

test.each([['github', themes.github], ['dracula', themes.dracula]])('%s: every token color meets 4.5:1 on its background', (_, theme) => {
  const t = accessibleTheme(theme);
  for (const c of colors(t)) expect(contrast(c, t.plain.backgroundColor), c).toBeGreaterThanOrEqual(4.5);
});

test('colors that already pass are left untouched', () => {
  const t = accessibleTheme(themes.github);
  expect(t.plain.color).toBe(themes.github.plain.color);
});

test('rgb() inputs are handled and returned as hex', () => {
  const t = accessibleTheme({ plain: { color: '#ffffff', backgroundColor: '#282a36' }, styles: [{ types: ['comment'], style: { color: 'rgb(98, 114, 164)' } }] });
  expect(t.styles[0].style.color).toMatch(/^#[0-9a-f]{6}$/);
  expect(contrast(t.styles[0].style.color, '#282a36')).toBeGreaterThanOrEqual(4.5);
});

test('input theme is not mutated', () => {
  const before = JSON.stringify(themes.github);
  accessibleTheme(themes.github);
  expect(JSON.stringify(themes.github)).toBe(before);
});
