// Reads content/**/*.md once and derives everything practice needs (spec §4.3): the manifest,
// per-module JSON with sanitized HTML, and every content error as "path[:line] message".
import fs from 'node:fs';
import path from 'node:path';
import {execSync} from 'node:child_process';
import {parse as parseYaml} from 'yaml';
import * as z from 'zod'; // namespace import: Docusaurus's config loader (jiti) breaks the named one
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import type {Root} from 'mdast';
import type {Manifest, ModuleData} from '../../src/core/content-types/types';
import type {ProblemData} from '../../src/core/content-types/problem/types';
import {parseProblem} from '../../src/core/content-types/problem/parse';
import {parseCards} from '../../src/core/content-types/card/parse';
import {parseQuizzes} from '../../src/core/content-types/quiz/parse';
import {toSafeHtml, mdToSafeHtml} from '../../src/core/content-types/html';

const TRACKS: Record<string, unknown> = JSON.parse(fs.readFileSync(path.join(__dirname, '../tracks.json'), 'utf8'));
const FM = /^---\n([\s\S]*?)\n---\n/;

const Frontmatter = z.object({
  // ids become file names (/data/modules/<id>.json) and item-id prefixes, so keep them filename-safe
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'must be lowercase letters, digits and dashes'),
  title: z.string().min(1),
  slug: z.string().startsWith('/'),
  track: z.string().refine((t) => t in TRACKS, {message: 'is not a known track (scripts/tracks.json)'}),
  prerequisites: z.array(z.string()),
  minutes: z.number().int().min(1),
  tags: z.array(z.string()),
});

function walk(dir: string): string[] {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []);
}

function contentVersion(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', {stdio: ['ignore', 'pipe', 'ignore']}).toString().trim() || 'dev';
  } catch {
    return 'dev';
  }
}

const isProblemPath = (rel: string) => rel.startsWith('dsa/10-problems/') && !rel.endsWith('/README.md');

export function loadContent(contentDir: string): {manifest: Manifest; modules: ModuleData[]; problems: ProblemData[]; errors: string[]} {
  const errors: string[] = [];
  const modules: ModuleData[] = [];
  const problems: ProblemData[] = [];
  const problemMeta = new Map<string, string[]>(); // id -> lists
  const meta: Array<{rel: string; fm: z.infer<typeof Frontmatter>; pretest: number; problem: boolean}> = [];
  for (const file of walk(contentDir).sort()) {
    const rel = path.relative(contentDir, file).split(path.sep).join('/');
    const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const m = src.match(FM);
    if (!m) { errors.push(`${rel}: missing frontmatter (run node scripts/frontmatter.mjs ../content)`); continue; }
    const raw = parseYaml(m[1]);
    const r = Frontmatter.safeParse(raw);
    if (!r.success) for (const i of r.error.issues) errors.push(`${rel}: frontmatter ${i.path.join('.')} ${i.message}`);
    // blank out the frontmatter so parser line numbers match the file
    const body = '\n'.repeat(m[0].split('\n').length - 1) + src.slice(m[0].length);
    const root = unified().use(remarkParse).use(remarkGfm).parse(body) as Root;
    const id = r.success ? r.data.id : String(raw?.id ?? rel); // still report body errors when frontmatter is bad
    if (isProblemPath(rel)) {
      // problems are not modules: no cards or quizzes, no module JSON
      const p = parseProblem(root, {id, title: r.success ? r.data.title : id, slug: r.success ? r.data.slug : '', difficulty: raw?.difficulty, patterns: raw?.patterns});
      for (const e of p.errors) errors.push(`${rel}:${e.line} ${e.message}`);
      const lists = raw?.lists ?? [];
      if (!Array.isArray(lists) || !lists.every((l) => typeof l === 'string')) errors.push(`${rel}: frontmatter lists must be a list of strings`);
      if (raw?.source !== undefined && !/^https?:\/\//.test(String(raw.source))) errors.push(`${rel}: frontmatter source must be an http(s) URL`);
      if (!r.success) continue;
      problems.push(p.data);
      problemMeta.set(id, Array.isArray(lists) ? lists.map(String) : []);
      meta.push({rel, fm: r.data, pretest: 0, problem: true});
      continue;
    }
    if (raw && 'difficulty' in raw) errors.push(`${rel}: frontmatter difficulty is only allowed on problem pages (dsa/10-problems/)`);
    const c = parseCards(root, id);
    const q = parseQuizzes(root, id);
    for (const e of [...c.errors, ...q.errors]) errors.push(`${rel}:${e.line} ${e.message}`);
    if (!r.success) continue;
    modules.push({
      id, title: r.data.title, track: r.data.track,
      cards: c.cards.map((card) => ({type: 'card', id: card.id, moduleId: id, kind: card.kind,
        qHtml: toSafeHtml([{type: 'paragraph', children: card.question}]), aHtml: toSafeHtml(card.answer)})),
      quizzes: q.quizzes.map((quiz) => ({type: 'quiz', id: quiz.id, moduleId: id, qHtml: mdToSafeHtml(quiz.q),
        options: quiz.options, answer: quiz.answer, explainHtml: mdToSafeHtml(quiz.explain)})),
    });
    meta.push({rel, fm: r.data, pretest: c.cards.filter((x) => x.kind === 'pretest').length, problem: false});
  }
  for (const key of ['id', 'slug'] as const) {
    const seen = new Map<string, string>();
    for (const {rel, fm} of meta) {
      if (seen.has(fm[key])) errors.push(`${rel}: duplicate ${key} "${fm[key]}" (also in ${seen.get(fm[key])})`);
      else seen.set(fm[key], rel);
    }
  }
  const ids = new Set(meta.map((x) => x.fm.id));
  for (const {rel, fm} of meta) for (const p of fm.prerequisites) if (!ids.has(p)) errors.push(`${rel}: unknown prerequisite "${p}"`);

  const byId = new Map(modules.map((x) => [x.id, x]));
  const manifest: Manifest = {
    contentVersion: contentVersion(),
    modules: meta.filter((x) => !x.problem).map(({fm, pretest}) => ({
      id: fm.id, title: fm.title, track: fm.track, permalink: `/learn${fm.slug}/`,
      cards: byId.get(fm.id)!.cards.length, quizzes: byId.get(fm.id)!.quizzes.length, pretest,
    })).sort((a, b) => a.id.localeCompare(b.id)),
    problems: problems.map((p) => ({id: p.id, title: p.title, difficulty: p.difficulty, patterns: p.patterns,
      lists: problemMeta.get(p.id)!, permalink: p.permalink, hasStarter: Object.keys(p.starters).length > 0}))
      .sort((a, b) => a.id.localeCompare(b.id)),
  };
  return {manifest, modules, problems, errors};
}
