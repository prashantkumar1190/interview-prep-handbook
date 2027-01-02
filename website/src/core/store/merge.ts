// Merge two progress exports (spec §4.4): records last-writer-wins by updatedAt; reviews are a union by id.
// This is the whole sync model, so a future sync backend is just automated export → merge.
import type {ExportFile, ModuleRecord, ProblemRecord} from './types';

function lww<T extends {id: string; updatedAt: number}>(local: T[], incoming: T[]) {
  const out = new Map(local.map((r) => [r.id, r]));
  let added = 0;
  let updated = 0;
  for (const r of incoming) {
    const mine = out.get(r.id);
    if (!mine) added++;
    else if (r.updatedAt > mine.updatedAt) updated++;
    else continue;
    out.set(r.id, r);
  }
  return {records: [...out.values()], added, updated};
}

const earliest = (a?: number, b?: number) => (a === undefined ? b : b === undefined ? a : Math.min(a, b));
const latest = (a?: number, b?: number) => (a === undefined ? b : b === undefined ? a : Math.max(a, b));

/** Module records merge field by field: a page visit on one device must not wipe notes typed on another. */
function mergeModules(local: ModuleRecord[], incoming: ModuleRecord[]) {
  const {records, added, updated} = lww(local, incoming);
  const mine = new Map(local.map((r) => [r.id, r]));
  const theirs = new Map(incoming.map((r) => [r.id, r]));
  const merged = records.map((winner) => {
    const a = mine.get(winner.id);
    const b = theirs.get(winner.id);
    if (!a || !b) return winner;
    const older = winner === a ? b : a;
    const out = {id: winner.id, updatedAt: winner.updatedAt, readAt: earliest(a.readAt, b.readAt),
      pretestAt: earliest(a.pretestAt, b.pretestAt), lastOpenedAt: latest(a.lastOpenedAt, b.lastOpenedAt), notes: winner.notes ?? older.notes};
    return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as unknown as ModuleRecord;
  });
  return {records: merged, added, updated};
}

const unionByTs = <T extends {ts: number}>(a: T[], b: T[]) =>
  [...new Map([...a, ...b].map((x) => [x.ts, x])).values()].sort((x, y) => x.ts - y.ts);

/** Problems merge field by field: the newer record wins status and ladder; attempts and guesses are a union by ts; drafts per language; notes survive a record without them. */
function mergeProblems(local: ProblemRecord[], incoming: ProblemRecord[]) {
  const {records, added, updated} = lww(local, incoming);
  const mine = new Map(local.map((r) => [r.id, r]));
  const theirs = new Map(incoming.map((r) => [r.id, r]));
  const merged = records.map((winner) => {
    const a = mine.get(winner.id);
    const b = theirs.get(winner.id);
    if (!a || !b) return winner;
    const older = winner === a ? b : a;
    return {...winner, attempts: unionByTs(a.attempts, b.attempts), patternGuesses: unionByTs(a.patternGuesses, b.patternGuesses),
      code: {...older.code, ...winner.code}, notes: winner.notes ?? older.notes};
  });
  return {records: merged, added, updated};
}

export function mergeExport(local: ExportFile, incoming: ExportFile): {merged: ExportFile; added: number; updated: number} {
  const cards = lww(local.cards, incoming.cards);
  const modules = mergeModules(local.modules, incoming.modules);
  const problems = mergeProblems(local.problems, incoming.problems);
  const seen = new Set(local.reviews.map((r) => r.id));
  const newReviews = incoming.reviews.filter((r) => !seen.has(r.id));
  const settings = !incoming.settings || (local.settings && local.settings.updatedAt >= incoming.settings.updatedAt)
    ? local.settings : incoming.settings;
  return {
    merged: {...local, cards: cards.records, modules: modules.records, problems: problems.records, reviews: [...local.reviews, ...newReviews], settings},
    added: cards.added + modules.added + problems.added + newReviews.length,
    updated: cards.updated + modules.updated + problems.updated,
  };
}
