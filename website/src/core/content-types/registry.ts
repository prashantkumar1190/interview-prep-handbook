// Build-side content-type registry (spec §8.1). Review adapters live in each type's review.ts,
// which the browser imports directly so node-only parsers never reach the client bundle.
import {parseCards} from './card/parse';
import {parseQuizzes, QuizSource} from './quiz/parse';
import {parseProblem} from './problem/parse';

export const CONTENT_TYPES = {
  card: {parse: parseCards},
  quiz: {parse: parseQuizzes, schema: QuizSource},
  problem: {parse: parseProblem},
} as const;
