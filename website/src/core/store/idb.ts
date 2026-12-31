// IndexedDB implementation of ProgressStore (spec §4.4): versioned migrations run on open; another tab
// asking to upgrade makes this connection close itself instead of blocking it.
import {openDB, type IDBPDatabase, type IDBPTransaction} from 'idb';
import {DEFAULT_SETTINGS, SCHEMA_VERSION, type ExportFile, type ImportResult, type ProgressStore, type Settings} from './types';
import {mergeExport} from './merge';

type DB = IDBPDatabase<unknown>;
type Tx = IDBPTransaction<unknown, string[], 'versionchange'>;

/** MIGRATIONS[v] upgrades schema v → v+1. The next schema change appends an entry. */
const MIGRATIONS: Array<(db: DB, tx: Tx) => void> = [
  (db, tx) => {
    db.createObjectStore('cards', {keyPath: 'id'}).createIndex('due', 'due');
    db.createObjectStore('reviews', {keyPath: 'id'}).createIndex('ts', 'ts');
    db.createObjectStore('modules', {keyPath: 'id'});
    db.createObjectStore('settings', {keyPath: 'key'});
    db.createObjectStore('meta', {keyPath: 'key'});
    void tx.objectStore('meta').put({key: 'meta', schemaVersion: 1, deviceId: crypto.randomUUID()});
  },
  (db) => { db.createObjectStore('problems', {keyPath: 'id'}).createIndex('nextResolveAt', 'nextResolveAt'); },
];
const STORES = ['cards', 'reviews', 'modules', 'settings', 'meta', 'problems'];
const NEWER = 'This file is from a newer version of the app — update and try again.';

/** `onClose` fires when this connection goes away (another tab upgrading, or the browser dropping it). */
export async function openProgressStore(name = 'prep-handbook', onClose?: () => void): Promise<ProgressStore> {
  const db: DB = await openDB(name, SCHEMA_VERSION, {
    upgrade(database, oldVersion, _newVersion, tx) {
      for (let v = oldVersion; v < SCHEMA_VERSION; v++) MIGRATIONS[v](database, tx as unknown as Tx);
    },
    blocking() { db.close(); onClose?.(); },
    terminated() { onClose?.(); },
  });

  const getSettings = async (): Promise<Settings> => {
    const s = await db.get('settings', 'settings');
    if (!s) return {...DEFAULT_SETTINGS, updatedAt: 0};
    const {key: _k, ...rest} = s;
    return {...DEFAULT_SETTINGS, ...rest} as Settings; // older records lack newer fields
  };

  const exportAll = async (contentVersion: string): Promise<ExportFile> => ({
    app: 'prep-handbook', schemaVersion: SCHEMA_VERSION, contentVersion, exportedAt: Date.now(),
    cards: await db.getAll('cards'), reviews: await db.getAll('reviews'), modules: await db.getAll('modules'), problems: await db.getAll('problems'),
    settings: (await db.get('settings', 'settings')) ? await getSettings() : null,
  });

  return {
    getCard: (id) => db.get('cards', id),
    putCard: async (c) => { await db.put('cards', c); },
    dueCards: (before) => db.getAllFromIndex('cards', 'due', IDBKeyRange.upperBound(before)),
    async getCards(ids) {
      const tx = db.transaction('cards');
      const found = await Promise.all(ids.map((id) => tx.store.get(id)));
      return new Map(found.filter(Boolean).map((c) => [c.id, c]));
    },
    addReview: async (r) => { await db.put('reviews', r); },
    reviewsSince: (ts) => db.getAllFromIndex('reviews', 'ts', IDBKeyRange.lowerBound(ts)),
    getModule: (id) => db.get('modules', id),
    putModule: async (m) => { await db.put('modules', m); },
    allModules: () => db.getAll('modules'),
    getProblem: (id) => db.get('problems', id),
    putProblem: async (p) => { await db.put('problems', p); },
    allProblems: () => db.getAll('problems'),
    dueProblems: (now) => db.getAllFromIndex('problems', 'nextResolveAt', IDBKeyRange.upperBound(now)),
    getSettings,
    putSettings: async (s) => { await db.put('settings', {key: 'settings', ...s}); },
    exportAll,
    async importMerge(input): Promise<ImportResult> {
      let raw: unknown = input;
      if (typeof input === 'string') {
        try { raw = JSON.parse(input); } catch { return {ok: false, error: 'This is not a valid progress file (not JSON).'}; }
      }
      const version = (raw as {schemaVersion?: unknown})?.schemaVersion;
      if (typeof version === 'number' && version > SCHEMA_VERSION) return {ok: false, error: NEWER};
      const {ExportFileSchema} = await import('./schema'); // zod loads only when someone imports a file
      const parsed = ExportFileSchema.safeParse(raw);
      if (!parsed.success) {
        const i = parsed.error.issues[0];
        return {ok: false, error: `This is not a valid progress file (${i.path.join('.') || 'file'}: ${i.message}).`};
      }
      const {merged, added, updated} = mergeExport(await exportAll(''), parsed.data as ExportFile);
      // one transaction across all stores: an import is applied completely or not at all
      const tx = db.transaction(STORES, 'readwrite');
      await Promise.all([
        ...merged.cards.map((c) => tx.objectStore('cards').put(c)),
        ...merged.reviews.map((r) => tx.objectStore('reviews').put(r)),
        ...merged.modules.map((m) => tx.objectStore('modules').put(m)),
        ...merged.problems.map((p) => tx.objectStore('problems').put(p)),
        ...(merged.settings ? [tx.objectStore('settings').put({key: 'settings', ...merged.settings})] : []),
        tx.done,
      ]);
      return {ok: true, added, updated};
    },
  };
}
