// Everything a handbook page needs for practice: opens the module (sets readAt once, which unlocks its
// cards in Today), loads its items and computes recall-based mastery. Browser only.
import {useCallback, useEffect, useState} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import type {ModuleData} from '../core/content-types/types';
import type {ModuleRecord, ProgressStore, Settings, StoredCard} from '../core/store/types';
import {moduleMastery, type Mastery} from '../core/mastery/mastery';
import {getStore, StorageUnavailableError} from './store';
import {loadManifest, loadModule} from './learningData';

export type ModulePractice =
  | {kind: 'loading'}
  | {kind: 'unavailable'}
  | {kind: 'ready'; store: ProgressStore; settings: Settings; record: ModuleRecord; data: ModuleData | null; mastery: Mastery; states: Map<string, StoredCard>};

export function useModulePractice(moduleId: string): {practice: ModulePractice; reload: () => void} {
  const {siteConfig} = useDocusaurusContext();
  const [practice, setPractice] = useState<ModulePractice>({kind: 'loading'});
  const load = useCallback(async () => {
    try {
      const store = await getStore();
      const now = Date.now();
      let record = await store.getModule(moduleId);
      if (!record?.readAt) {
        record = {...record, id: moduleId, readAt: now, updatedAt: now};
        await store.putModule(record);
      }
      const entry = (await loadManifest(siteConfig.baseUrl)).modules.find((m) => m.id === moduleId);
      const data = entry && entry.cards + entry.quizzes > 0 ? await loadModule(siteConfig.baseUrl, moduleId) : null;
      const ids = data ? [...data.cards, ...data.quizzes].map((i) => i.id) : [];
      const [states, settings] = await Promise.all([store.getCards(ids), store.getSettings()]);
      setPractice({kind: 'ready', store, settings, record, data, states, mastery: moduleMastery(ids, states, Date.now())});
    } catch (e) {
      // storage blocked, or data not reachable (offline before caching): the page still reads fine
      setPractice(e instanceof StorageUnavailableError ? {kind: 'unavailable'} : {kind: 'loading'});
    }
  }, [moduleId, siteConfig.baseUrl]);
  useEffect(() => { void load(); }, [load]);
  return {practice, reload: () => void load()};
}
