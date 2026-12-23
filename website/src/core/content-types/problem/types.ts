import type {Lang} from '../types';

export type Difficulty = 'easy' | 'medium' | 'hard';
/** Per-problem JSON for the browser (data/problems/<id>.json). No solution, approach, hints or statement text. */
export interface ProblemData {
  id: string; title: string; difficulty: Difficulty; patterns: string[]; permalink: string;
  examples: {input: string; output: string}[];
  starters: Partial<Record<Lang, string>>;
}
export interface ManifestProblem {
  id: string; title: string; difficulty: Difficulty; patterns: string[]; lists: string[]; permalink: string; hasStarter: boolean;
}
