// Generates stable frontmatter (id, slug, ...) for content/**/*.md and _category_.json per directory.
// Usage: node scripts/frontmatter.mjs <contentDir>
import { parse, stringify } from 'yaml';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import TRACKS_JSON from './tracks.json' with { type: 'json' };

export const TRACKS = TRACKS_JSON;

const KEY_ORDER = ['id', 'title', 'slug', 'track', 'prerequisites', 'minutes', 'tags'];
const FM = /^---\n([\s\S]*?)\n---\n/;
const strip = (seg) => seg.replace(/^\d+-/, '');
const titleCase = (s) => s.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const WORDS = { ai: 'AI', api: 'API', apis: 'APIs', llms: 'LLMs', slms: 'SLMs', rag: 'RAG', for: 'for', vs: 'vs', and: 'and' };

/** Sidebar label for a folder: its README title (minus "Module NN —", subtitle and track name), else the folder name. */
export function categoryLabel(folder, readmeTitle, trackLabel) {
  if (readmeTitle) {
    let t = readmeTitle.replace(/^Module \d+\s*—\s*/, '').split(' — ')[0].replace(/\s*\(.*\)$/, '');
    if (trackLabel && t.startsWith(`${trackLabel} `)) t = t.slice(trackLabel.length + 1);
    return t;
  }
  return strip(folder).split('-').map((w, i) => WORDS[w] && (i > 0 || !/^[a-z]/.test(WORDS[w])) ? WORDS[w] : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

export function deriveMeta(relPath, markdown) {
  const segs = relPath.replace(/\.md$/, '').split('/').map(strip);
  const [track, ...rest] = segs;
  const base = rest.pop() ?? '';
  const dir = [track, ...rest];
  const parent = dir[dir.length - 1];
  let slugSegs;
  if (base === 'README') slugSegs = rest.length ? [...dir, 'overview'] : [track];
  else if (rest.length && base === parent) slugSegs = dir;
  else slugSegs = [...dir, base];
  const after = slugSegs.slice(1);
  // problems are keyed by file name alone (ids never carry the track code)
  const isProblem = relPath.startsWith('dsa/10-problems/') && base !== 'README';
  const id = isProblem ? base : `${TRACKS[track].code}-${after.length ? after.join('-') : 'overview'}`;
  const heading = markdown.replace(FM, '').match(/^# (.+)$/m);
  const words = markdown.split(/\s+/).filter(Boolean).length;
  return {
    id,
    title: heading ? heading[1].trim() : titleCase(base === 'README' ? parent : base),
    slug: '/' + slugSegs.join('/'),
    track,
    minutes: Math.max(1, Math.ceil(words / 200)),
  };
}

export function applyFrontmatter(markdown, meta) {
  markdown = markdown.replace(/\r\n/g, '\n'); // CRLF files would otherwise miss FM and get a second block
  const m = markdown.match(FM);
  const existing = m ? parse(m[1]) ?? {} : {};
  const body = (m ? markdown.slice(m[0].length) : markdown).replace(/^\n+/, '');
  const defaults = { ...meta, prerequisites: [], tags: [] };
  const out = {};
  for (const k of KEY_ORDER) out[k] = k in existing ? existing[k] : defaults[k];
  for (const k of Object.keys(existing)) if (!(k in out)) out[k] = existing[k]; // keep unknown keys
  return `---\n${stringify(out, { lineWidth: 0 })}---\n\n${body}`;
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []);
}

function main(contentDir) {
  const files = walk(contentDir).sort();
  const results = files.map((file) => {
    const rel = path.relative(contentDir, file).split(path.sep).join('/');
    const src = fs.readFileSync(file, 'utf8');
    const next = applyFrontmatter(src, deriveMeta(rel, src));
    return { file, rel, src, next, fm: parse(next.match(FM)[1]) };
  });
  // refuse to write anything if ids or slugs clash
  for (const key of ['id', 'slug']) {
    const seen = new Map();
    const clashes = [];
    for (const r of results) {
      if (seen.has(r.fm[key])) clashes.push(`${key} "${r.fm[key]}": ${seen.get(r.fm[key])} <-> ${r.rel}`);
      else seen.set(r.fm[key], r.rel);
    }
    if (clashes.length) { console.error(clashes.join('\n')); process.exit(1); }
  }
  for (const r of results) if (r.next !== r.src) fs.writeFileSync(r.file, r.next);

  // one _category_.json per directory below the content root
  const dirs = [...new Set(results.map((r) => path.dirname(r.rel)))].filter((d) => d !== '.');
  const allDirs = new Set(dirs.flatMap((d) => d.split('/').map((_, i, a) => a.slice(0, i + 1).join('/'))));
  for (const d of allDirs) {
    const segs = d.split('/');
    const name = segs[segs.length - 1];
    const track = segs.length === 1 ? TRACKS[name] : null;
    const readme = results.find((r) => r.rel === `${d}/README.md`);
    const trackLabel = TRACKS[segs[0]]?.label;
    const cat = { label: track ? track.label : categoryLabel(name, readme?.fm.title, trackLabel) };
    const pos = track ? track.position : parseInt(name, 10);
    if (!Number.isNaN(pos)) cat.position = pos;
    // Docusaurus doc id = number-prefix-stripped dir + "/" + frontmatter id
    if (readme) cat.link = { type: 'doc', id: `${segs.map(strip).join('/')}/${readme.fm.id}` };
    fs.writeFileSync(path.join(contentDir, d, '_category_.json'), JSON.stringify(cat, null, 2) + '\n');
  }
  console.log(`${results.length} files, ${results.filter((r) => r.next !== r.src).length} changed, ${allDirs.size} categories`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(path.resolve(process.argv[2] ?? '../content'));
