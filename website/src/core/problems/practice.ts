// Pure helpers for the /practice list and pattern-hidden mode.
import PATTERNS from '../../../scripts/patterns.json';
import type {ManifestProblem} from '../content-types/problem/types';
import type {ProblemRecord} from '../store/types';
import {isDue} from './ladder';

export type Status = 'not-started' | 'attempted' | 'due' | 'solved' | 'mastered';
export type StatusFilter = 'all' | 'not-started' | 'due' | 'solved';
export interface Filter {pattern: string; difficulties: Set<string>; status: StatusFilter; query: string; list: string}
export const NO_FILTER: Filter = {pattern: '', difficulties: new Set(), status: 'all', query: '', list: ''};

export function statusOf(rec: ProblemRecord | undefined, now: number): Status {
  // a pattern guess alone does not start a problem
  if (!rec || (!rec.attempts.length && !Object.values(rec.code).some(Boolean))) return 'not-started';
  if (isDue(rec, now)) return 'due';
  return rec.status;
}

/** Ever solved, including when it is due again or the last attempt failed. */
export const isSolved = (rec: ProblemRecord | undefined) => rec?.status === 'solved' || rec?.status === 'mastered';

/** Every attempt starts a new cycle that asks for the pattern again; a guess at or after the latest attempt counts. */
export function hasGuessed(rec: ProblemRecord | undefined): boolean {
  if (!rec) return false;
  const last = Math.max(-Infinity, ...rec.attempts.map((a) => a.ts));
  return rec.patternGuesses.some((g) => g.ts >= last);
}

/** The list filter exists only once some problem has lists (none do yet). */
export const listOptions = (problems: ManifestProblem[]): string[] => [...new Set(problems.flatMap((p) => p.lists))].sort();

export function filterProblems(problems: ManifestProblem[], recs: Map<string, ProblemRecord>, f: Filter, now: number): ManifestProblem[] {
  const q = f.query.trim().toLowerCase();
  return problems.filter((p) => {
    if (f.pattern && !p.patterns.includes(f.pattern)) return false;
    if (f.list && !p.lists.includes(f.list)) return false;
    if (f.difficulties.size && !f.difficulties.has(p.difficulty)) return false;
    if (q && !p.title.toLowerCase().includes(q)) return false;
    const rec = recs.get(p.id);
    return f.status === 'all' || (f.status === 'solved' ? isSolved(rec) : statusOf(rec, now) === f.status);
  });
}

const RANK = {easy: 0, medium: 1, hard: 2};

/** Roadmap groups in learning order; hidden mode is one unlabelled list, so position gives no pattern away. */
export function groupProblems(problems: ManifestProblem[], hidden: boolean): {key: string; label: string | null; problems: ManifestProblem[]}[] {
  const sorted = [...problems].sort((a, b) => RANK[a.difficulty] - RANK[b.difficulty] || a.title.localeCompare(b.title));
  if (hidden) return [{key: 'all', label: null, problems: sorted}];
  return PATTERNS.map(({slug, label}) => ({key: slug, label, problems: sorted.filter((p) => p.patterns[0] === slug)}))
    .filter((g) => g.problems.length);
}
