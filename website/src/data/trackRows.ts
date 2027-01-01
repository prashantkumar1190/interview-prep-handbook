// Mastery per track and module, shared by Progress and Home.
import tracks from '../../scripts/tracks.json';
import type {Manifest, ManifestModule} from '../core/content-types/types';
import {moduleMastery, type Mastery} from '../core/mastery/mastery';
import type {ProgressStore} from '../core/store/types';
import {loadModule} from './learningData';

export interface TrackRow { key: string; label: string; home: string; modules: {m: ManifestModule; mastery: Mastery}[]; empty: number }

export async function loadTrackRows(baseUrl: string, store: ProgressStore, manifest: Manifest, now = Date.now()): Promise<TrackRow[]> {
  const withItems = manifest.modules.filter((m) => m.cards + m.quizzes > 0);
  const datas = await Promise.all(withItems.map((m) => loadModule(baseUrl, m.id)));
  const ids = new Map(datas.map((d) => [d.id, [...d.cards, ...d.quizzes].map((i) => i.id)]));
  const states = await store.getCards([...ids.values()].flat());
  return Object.entries(tracks).sort(([, a], [, b]) => a.position - b.position).map(([key, t]) => {
    const inTrack = manifest.modules.filter((m) => m.track === key);
    return {
      key, label: t.label, home: t.home,
      modules: inTrack.filter((m) => ids.has(m.id)).map((m) => ({m, mastery: moduleMastery(ids.get(m.id)!, states, now)})),
      empty: inTrack.filter((m) => !ids.has(m.id)).length,
    };
  });
}
