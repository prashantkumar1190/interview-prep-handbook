// Build-only. Fenced ```quiz YAML blocks among a document's top-level nodes (spec §4.2).
import type {Root} from 'mdast';
import {parse} from 'yaml';
import * as z from 'zod'; // namespace import: Docusaurus's config loader (jiti) breaks the named one
import type {ParseError} from '../types';
import {textHash} from '../hash';

export const QuizSource = z.object({
  q: z.string().min(1),
  options: z.array(z.string().min(1)).min(2),
  answer: z.number().int().min(0),
  explain: z.string().min(1),
});
export interface ParsedQuiz { id: string; q: string; options: string[]; answer: number; explain: string; index: number }

export function parseQuizzes(root: Root, moduleId: string): {quizzes: ParsedQuiz[]; errors: ParseError[]} {
  const quizzes: ParsedQuiz[] = [];
  const errors: ParseError[] = [];
  const seen = new Map<string, number>();
  root.children.forEach((n, index) => {
    if (n.type !== 'code' || n.lang !== 'quiz') return;
    const line = n.position?.start.line ?? 0;
    let raw: unknown;
    try {
      raw = parse(n.value);
    } catch (e) {
      errors.push({line, message: `Quiz YAML: ${(e as Error).message.split('\n')[0]}`});
      return;
    }
    const r = QuizSource.safeParse(raw);
    if (!r.success) {
      errors.push({line, message: `Quiz: ${r.error.issues.map((i) => `${i.path.join('.') || 'block'} ${i.message}`).join('; ')}`});
      return;
    }
    const {q, options, answer, explain} = r.data;
    if (answer >= options.length) {
      errors.push({line, message: `Quiz "${q}": answer ${answer} is out of range (0–${options.length - 1})`});
      return;
    }
    const id = `${moduleId}#q${textHash(q)}`;
    if (seen.has(id)) errors.push({line, message: `Duplicate quiz question "${q}" (same id as line ${seen.get(id)})`});
    else {
      seen.set(id, line);
      quizzes.push({id, q, options, answer, explain, index});
    }
  });
  return {quizzes, errors};
}
