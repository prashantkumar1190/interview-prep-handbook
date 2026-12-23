// One ProgressStore per page load. Rejects with StorageUnavailableError when IndexedDB is missing or
// blocked, so pages can explain it instead of crashing (handbook reading never needs storage).
import {openProgressStore} from '../core/store/idb';
import type {ProgressStore} from '../core/store/types';

export class StorageUnavailableError extends Error {}

let pending: Promise<ProgressStore> | null = null;
export function getStore(): Promise<ProgressStore> {
  pending ??= (typeof indexedDB === 'undefined'
    ? Promise.reject(new Error('IndexedDB is not available'))
    : openProgressStore(undefined, () => { pending = null; }) // next call reconnects
  ).catch((e: unknown) => {
    pending = null;
    throw new StorageUnavailableError(e instanceof Error ? e.message : String(e));
  });
  return pending;
}
