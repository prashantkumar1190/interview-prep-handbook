// Validates an imported progress file before anything is written (spec §10).
import * as z from 'zod'; // namespace import: Docusaurus's config loader (jiti) breaks the named one

const state = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
const SerializedCard = z.object({
  due: z.number(), stability: z.number(), difficulty: z.number(), elapsed_days: z.number(), scheduled_days: z.number(),
  learning_steps: z.number(), reps: z.number(), lapses: z.number(), state, last_review: z.number().optional(),
});
const lang = z.enum(['python', 'java', 'ts', 'js', 'cpp', 'go']);
export const ExportFileSchema = z.object({
  app: z.literal('prep-handbook'),
  schemaVersion: z.number().int().min(1), // 1 and 2 are both readable; idb.ts rejects newer ones
  contentVersion: z.string(),
  exportedAt: z.number(),
  cards: z.array(z.object({id: z.string().min(1), due: z.number(), fsrs: SerializedCard, updatedAt: z.number()})),
  reviews: z.array(z.object({
    id: z.string().min(1), cardId: z.string().min(1), ts: z.number(),
    grade: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]), prevState: state,
    confidence: z.enum(['guess', 'unsure', 'sure']).optional(), elapsedMs: z.number(), scheduledDays: z.number(),
  })),
  modules: z.array(z.object({
    id: z.string().min(1), readAt: z.number().optional(), pretestAt: z.number().optional(), lastOpenedAt: z.number().optional(),
    notes: z.string().optional(), updatedAt: z.number(),
  })),
  problems: z.array(z.object({
    id: z.string().min(1), status: z.enum(['attempted', 'solved', 'mastered']),
    ladderStep: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]), nextResolveAt: z.number().optional(),
    attempts: z.array(z.object({ts: z.number(), outcome: z.enum(['solved', 'failed']), lang, code: z.string().optional()})),
    code: z.partialRecord(lang, z.string()),
    patternGuesses: z.array(z.object({ts: z.number(), guess: z.string(), correct: z.boolean()})), notes: z.string().optional(), updatedAt: z.number(),
  })).default([]),
  settings: z.object({
    retention: z.number().min(0.8).max(0.95), newPerDay: z.number().int().min(0), reviewsPerDay: z.number().int().min(0),
    confidencePrompt: z.boolean(), patternHidden: z.boolean().default(false), updatedAt: z.number(),
  }).nullable(),
});
