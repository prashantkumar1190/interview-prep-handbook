// Generates stable frontmatter (id, slug, ...) for content/**/*.md and _category_.json per directory.
// Usage: node scripts/frontmatter.mjs <contentDir>
import { parse, stringify } from 'yaml';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TRACKS = {
  'system-design': { code: 'sd', label: 'System Design', position: 1 },
  dsa: { code: 'dsa', label: 'DSA', position: 2 },
  'ai-engineering': { code: 'ai', label: 'AI Engineering', position: 3 },
  'senior-staff': { code: 'staff', label: 'Senior & Staff', position: 4 },
  behavioral: { code: 'beh', label: 'Behavioral', position: 5 },
  certifications: { code: 'cert', label: 'Certifications', position: 6 },
};

const KEY_ORDER = ['id', 'title', 'slug', 'track', 'prerequisites', 'minutes', 'tags'];
const FM = /^---\n([\s\S]*?)\n---\n/;
const strip = (seg) => seg.replace(/^\d+-/, '');
const titleCase = (s) => s.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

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
  const id = `${TRACKS[track].code}-${after.length ? after.join('-') : 'overview'}`;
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
    const cat = { label: track ? track.label : titleCase(strip(name)) };
    const pos = track ? track.position : parseInt(name, 10);
    if (!Number.isNaN(pos)) cat.position = pos;
    const readme = results.find((r) => r.rel === `${d}/README.md`);
    // Docusaurus doc id = number-prefix-stripped dir + "/" + frontmatter id
    if (readme) cat.link = { type: 'doc', id: `${segs.map(strip).join('/')}/${readme.fm.id}` };
    fs.writeFileSync(path.join(contentDir, d, '_category_.json'), JSON.stringify(cat, null, 2) + '\n');
  }
  console.log(`${results.length} files, ${results.filter((r) => r.next !== r.src).length} changed, ${allDirs.size} categories`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(path.resolve(process.argv[2] ?? '../content'));
