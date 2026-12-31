// Build-only. A problem page's H2 sections (see CONTRIBUTING "Problem file format").
import type {Root, RootContent} from 'mdast';
import type {Lang, ParseError} from '../types';
import type {Difficulty, ProblemData} from './types';
import PATTERNS from '../../../../scripts/patterns.json';

const LANGS: Lang[] = ['python', 'java', 'ts', 'js', 'cpp', 'go'];
const DIFFICULTIES = ['easy', 'medium', 'hard'];
const textOf = (n: any): string => n.value ?? (n.children ?? []).map(textOf).join('');

export interface ProblemFrontMatter { id: string; title: string; slug: string; difficulty?: unknown; patterns?: unknown }

export function parseProblem(root: Root, fm: ProblemFrontMatter): {data: ProblemData; errors: ParseError[]} {
  const errors: ParseError[] = [];
  const err = (line: number, message: string) => errors.push({line, message});

  // frontmatter is blanked out of the body, so its problems are reported at line 1
  if (!DIFFICULTIES.includes(fm.difficulty as string)) err(1, `difficulty "${String(fm.difficulty)}" must be easy, medium or hard`);
  const patterns = Array.isArray(fm.patterns) ? fm.patterns.map(String) : [];
  if (!patterns.length) err(1, 'patterns must list at least one pattern');
  const known = new Set(PATTERNS.map((p) => p.slug));
  for (const p of patterns) if (!known.has(p)) err(1, `Unknown pattern "${p}" (see scripts/patterns.json)`);

  const sections = new Map<string, RootContent[]>();
  let cur: RootContent[] | null = null;
  for (const n of root.children) {
    if (n.type === 'heading' && n.depth === 2) sections.set(textOf(n).trim().toLowerCase(), (cur = []));
    else cur?.push(n);
  }
  for (const [key, label] of [['problem', 'Problem'], ['solution', 'Solution']]) {
    if (!sections.has(key)) err(1, `Missing "## ${label}" section`);
  }
  const codes = (key: string) => (sections.get(key) ?? []).filter((n): n is Extract<RootContent, {type: 'code'}> => n.type === 'code');
  const lineOf = (n: RootContent) => n.position?.start.line ?? 0;

  if (sections.has('solution') && !codes('solution').length) err(1, 'Solution: needs at least one fenced code block');

  const examples: ProblemData['examples'] = [];
  let pending: Extract<RootContent, {type: 'code'}> | null = null;
  for (const c of codes('examples')) {
    if (c.lang === 'input') {
      if (pending) err(lineOf(pending), 'Examples: input block has no output block after it');
      pending = c;
    } else if (c.lang === 'output') {
      if (!pending) err(lineOf(c), 'Examples: output block has no input block before it');
      else examples.push({input: pending.value, output: c.value});
      pending = null;
    }
  }
  if (pending) err(lineOf(pending), 'Examples: input block has no output block after it');

  const starters: ProblemData['starters'] = {};
  for (const c of codes('starter code')) {
    if (!LANGS.includes(c.lang as Lang)) err(lineOf(c), `Starter code: unsupported language "${c.lang ?? ''}" (use ${LANGS.join(', ')})`);
    else if (c.lang! in starters) err(lineOf(c), `Starter code: duplicate "${c.lang}" starter`);
    else starters[c.lang as Lang] = c.value;
  }

  return {
    data: {id: fm.id, title: fm.title, difficulty: fm.difficulty as Difficulty, patterns, permalink: `/learn${fm.slug}/`, examples, starters},
    errors,
  };
}
