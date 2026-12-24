// Docusaurus plugin: GitHub Pages sends no headers, so every built page gets a CSP <meta> as the first child of <head>.
// script-src lists the SHA-256 of each executable inline script (Docusaurus's theme/color-mode bootstrap etc.).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {parse} from 'parse5';
import type {Plugin} from '@docusaurus/types';

const EXECUTABLE = new Set(['', 'text/javascript', 'module']);

export function policy(hashes: string[]): string {
  return [
    "default-src 'self'",
    `script-src 'self'${hashes.map((h) => ` '${h}'`).join('')}`,
    "style-src 'self' 'unsafe-inline'", // Mermaid, Docusaurus and CodeMirror inject styles
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self' https://wandbox.org",
    "worker-src 'self'",
    "manifest-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'", // no frame-ancestors: browsers ignore it in a meta tag
  ].join('; ') + ';';
}

/** Hash executable inline scripts on their exact source text and insert the CSP meta right after `<head ...>`. */
export function addCsp(html: string): string {
  const doc = parse(html, {sourceCodeLocationInfo: true});
  const hashes: string[] = [];
  let head: {sourceCodeLocation?: {startTag?: {endOffset: number}}} | undefined;
  const walk = (node: any): void => {
    if (node.nodeName === 'head') head = node;
    if (node.nodeName === 'script' && !node.attrs.some((a: any) => a.name === 'src')) {
      const type = (node.attrs.find((a: any) => a.name === 'type')?.value ?? '').trim().toLowerCase();
      const loc = node.sourceCodeLocation;
      if (EXECUTABLE.has(type) && loc?.startTag && loc.endTag) {
        const text = html.slice(loc.startTag.endOffset, loc.endTag.startOffset); // raw, as the browser hashes it
        hashes.push(`sha256-${crypto.createHash('sha256').update(text).digest('base64')}`);
      }
    }
    for (const child of node.childNodes ?? []) walk(child);
    if (node.content) walk(node.content);
  };
  walk(doc);
  const at = head?.sourceCodeLocation?.startTag?.endOffset;
  if (at === undefined) throw new Error('CSP: page has no <head>');
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy([...new Set(hashes)])}">`;
  return html.slice(0, at) + meta + html.slice(at);
}

function htmlFiles(dir: string): string[] {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => {
    const file = path.join(dir, e.name);
    return e.isDirectory() ? htmlFiles(file) : e.name.endsWith('.html') ? [file] : [];
  });
}

export default function csp(): Plugin {
  return {
    name: 'csp',
    async postBuild({outDir}) {
      for (const file of htmlFiles(outDir)) fs.writeFileSync(file, addCsp(fs.readFileSync(file, 'utf8')));
    },
  };
}
