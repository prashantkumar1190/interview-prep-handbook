import { test, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const css = fs.readFileSync(path.join(__dirname, '../src/css/tokens.css'), 'utf8');

// { 'text': '#1f2328', ... } for the :root (light) or [data-theme='dark'] block
function readTokens(theme: 'light' | 'dark'): Record<string, string> {
  const sel = theme === 'light' ? /:root\s*\{([^}]*)\}/ : /\[data-theme=['"]dark['"]\]\s*\{([^}]*)\}/;
  const block = css.match(sel)![1];
  return Object.fromEntries([...block.matchAll(/--c-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
}
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('contrast helper matches the WCAG reference (black on white = 21)', () =>
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5));

const pairs = [['text', 'bg'], ['text', 'surface'], ['text-muted', 'bg'], ['text-muted', 'surface'], ['accent', 'bg'],
  ['accent', 'surface'], ['accent', 'surface-2'], ['text-muted', 'surface-2'], ['on-accent', 'accent'], ['success', 'success-bg'], ['warning', 'warning-bg'], ['danger', 'danger-bg']];

test('light accent is #3346d3', () => expect(readTokens('light').accent).toBe('#3346d3'));

test.each(['light', 'dark'] as const)('%s theme pairs meet AA', (theme) => {
  const t = readTokens(theme);
  for (const [fg, bg] of pairs) {
    expect(t[fg], `--c-${fg} defined`).toBeDefined();
    expect(t[bg], `--c-${bg} defined`).toBeDefined();
    expect(contrast(t[fg], t[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  }
});

test.each(['light', 'dark'] as const)('%s mastery meter steps have 3:1 against the surface (WCAG 1.4.11)', (theme) => {
  const t = readTokens(theme);
  for (const step of ['mastery-1', 'mastery-2', 'mastery-3', 'mastery-4']) {
    expect(t[step], step).toBeDefined();
    expect(contrast(t[step], t.surface), step).toBeGreaterThanOrEqual(3);
  }
});

test.each(['light', 'dark'] as const)('%s text-field edge has 3:1 against bg and surface (WCAG 1.4.11)', (theme) => {
  const t = readTokens(theme);
  expect(t['border-control'], '--c-border-control defined').toBeDefined();
  for (const bg of ['bg', 'surface']) expect(contrast(t['border-control'], t[bg]), `border-control on ${bg}`).toBeGreaterThanOrEqual(3);
});
