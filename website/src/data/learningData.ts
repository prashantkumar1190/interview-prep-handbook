// Lazy, cached loading of the build-time practice JSON (spec §4.3). Only modules that are needed get fetched.
import type {Manifest, ModuleData} from '../core/content-types/types';
import type {ProblemData} from '../core/content-types/problem/types';

const cache = new Map<string, Promise<unknown>>();
function get<T>(url: string): Promise<T> {
  if (!cache.has(url)) {
    const p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${r.status} loading ${url}`);
      return r.json();
    });
    p.catch(() => cache.delete(url)); // don't remember failures (e.g. offline before precache)
    cache.set(url, p);
  }
  return cache.get(url) as Promise<T>;
}

export const loadManifest = (baseUrl: string) => get<Manifest>(`${baseUrl}data/manifest.json`);
export const loadModule = (baseUrl: string, id: string) => get<ModuleData>(`${baseUrl}data/modules/${encodeURIComponent(id)}.json`);
export const loadProblem = (baseUrl: string, id: string) => get<ProblemData>(`${baseUrl}data/problems/${encodeURIComponent(id)}.json`);
