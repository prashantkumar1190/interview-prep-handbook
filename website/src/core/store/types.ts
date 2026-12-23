// Progress records (spec §4.4). Every record has a stable id and updatedAt so files from two
// devices can be merged; times are ms since epoch.

/** ts-fsrs Card with dates as ms numbers (the scheduler converts at its boundary). */
export interface SerializedCard {
  due: number; stability: number; difficulty: number; elapsed_days: number; scheduled_days: number;
  learning_steps: number; reps: number; lapses: number; state: 0 | 1 | 2 | 3; last_review?: number;
}
export interface StoredCard { id: string; due: number; fsrs: SerializedCard; updatedAt: number }
export interface ReviewLog {
  id: string; cardId: string; ts: number; grade: 1 | 2 | 3 | 4; prevState: 0 | 1 | 2 | 3;
  confidence?: 'guess' | 'unsure' | 'sure'; elapsedMs: number; scheduledDays: number;
}
export interface ModuleRecord { id: string; readAt?: number; pretestAt?: number; notes?: string; updatedAt: number }
export interface Settings { retention: number; newPerDay: number; reviewsPerDay: number; confidencePrompt: boolean; updatedAt: number }
export interface ExportFile {
  app: 'prep-handbook'; schemaVersion: number; contentVersion: string; exportedAt: number;
  cards: StoredCard[]; reviews: ReviewLog[]; modules: ModuleRecord[]; settings: Settings | null;
}
export type ImportResult = {ok: true; added: number; updated: number} | {ok: false; error: string};

export interface ProgressStore {
  getCard(id: string): Promise<StoredCard | undefined>;
  putCard(card: StoredCard): Promise<void>;
  dueCards(before: number): Promise<StoredCard[]>;
  getCards(ids: string[]): Promise<Map<string, StoredCard>>;
  addReview(review: ReviewLog): Promise<void>;
  reviewsSince(ts: number): Promise<ReviewLog[]>;
  getModule(id: string): Promise<ModuleRecord | undefined>;
  putModule(m: ModuleRecord): Promise<void>;
  allModules(): Promise<ModuleRecord[]>;
  getSettings(): Promise<Settings>;
  putSettings(s: Settings): Promise<void>;
  exportAll(contentVersion: string): Promise<ExportFile>;
  importMerge(input: unknown): Promise<ImportResult>;
}

export const DEFAULT_SETTINGS = {retention: 0.9, newPerDay: 15, reviewsPerDay: 200, confidencePrompt: true} as const;
export const SCHEMA_VERSION = 1;
