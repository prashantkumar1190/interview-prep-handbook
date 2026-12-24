import type {Page} from '@playwright/test';

/** Writes problem records straight into the app's IndexedDB (the app must have been opened once so the DB exists). */
export async function seedProblems(page: Page, recs: Record<string, unknown>[]) {
  await page.evaluate((rows) => new Promise<void>((resolve, reject) => {
    const req = indexedDB.open('prep-handbook');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('problems', 'readwrite');
      for (const r of rows) tx.objectStore('problems').put({attempts: [], code: {}, patternGuesses: [], updatedAt: Date.now(), ...r});
      tx.oncomplete = () => { req.result.close(); resolve(); };
    };
  }), recs);
}
