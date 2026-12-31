import {test, expect} from 'vitest';
import crypto from 'node:crypto';
import {addCsp} from '../plugins/csp';

const sha = (s: string) => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`;
const csp = (html: string) => addCsp(html).match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/)![1];

test('hashes executable inline scripts exactly, skips src, JSON and non-script text', () => {
  const a = '\n  document.title = "a<b";\n';
  const b = 'import("x")';
  const html = `<!doctype html><html><head><meta charset="utf-8"><script>${a}</script>
    <script type="module">${b}</script><script src="/x.js">ignored()</script>
    <script type="application/ld+json">{"a":1}</script></head><body><p>&lt;script&gt;nope&lt;/script&gt;</p></body></html>`;
  const policy = csp(html);
  expect(policy).toContain(`script-src 'self' ${sha(a)} ${sha(b)};`);
  expect(policy).not.toContain(sha('ignored()'));
  expect(policy).not.toContain(sha('{"a":1}'));
  expect(policy).toContain("connect-src 'self' https://wandbox.org;");
  expect(policy).not.toContain('frame-ancestors');
});

test('meta is the first child of head, even when head has attributes', () => {
  const out = addCsp('<html><head data-x="1"><title>t</title></head><body></body></html>');
  expect(out).toMatch(/<head data-x="1"><meta http-equiv="Content-Security-Policy"/);
});

test('page without inline scripts gets plain script-src self', () => {
  expect(csp('<html><head></head><body></body></html>')).toContain("script-src 'self';");
});
