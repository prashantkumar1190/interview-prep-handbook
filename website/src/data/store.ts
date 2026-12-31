// One ProgressStore per page load. Rejects with StorageUnavailableError when IndexedDB is missing or
// blocked, so pages can explain it instead of crashing (handbook reading never needs storage).
import {openProgressStore} from '../core/store/idb';
import type {ProgressStore} from '../core/store/types';

export class StorageUnavailableError extends Error {}
export const NEWER_TAB = 'A newer version of this site is open in another tab — reload to continue.';
// an old tab (or an installed app still on old code) can't open a database a newer version upgraded
const isNewer = (e: unknown) => e instanceof Error && (e.name === 'VersionError' || /lower version|less than the existing/i.test(e.message));

let pending: Promise<ProgressStore> | null = null;
export function getStore(): Promise<ProgressStore> {
  pending ??= (typeof indexedDB === 'undefined'
    ? Promise.reject(new Error('IndexedDB is not available'))
    : openProgressStore(undefined, () => { pending = null; }) // next call reconnects
  ).catch((e: unknown) => {
    pending = null;
    throw new StorageUnavailableError(isNewer(e) ? NEWER_TAB : e instanceof Error ? e.message : String(e));
  });
  return pending;
}
