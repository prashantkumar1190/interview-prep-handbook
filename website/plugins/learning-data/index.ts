// Docusaurus plugin: writes practice data as static JSON (spec §4.3) into website/.learning-data/data/,
// which docusaurus.config.ts lists in staticDirectories, so it is served in dev and copied on build.
import fs from 'node:fs';
import path from 'node:path';
import type {LoadContext, Plugin} from '@docusaurus/types';
import {loadContent} from '../../scripts/learning/loadContent';

export default function learningData(context: LoadContext): Plugin {
  const contentDir = path.resolve(context.siteDir, '../content');
  const outDir = path.join(context.siteDir, '.learning-data/data');
  return {
    name: 'learning-data',
    async loadContent() {
      const {manifest, modules, problems, errors} = loadContent(contentDir);
      if (errors.length) throw new Error(`Content errors (run npm run content:check):\n${errors.join('\n')}`);
      fs.rmSync(outDir, {recursive: true, force: true});
      fs.mkdirSync(path.join(outDir, 'modules'), {recursive: true});
      fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest));
      fs.mkdirSync(path.join(outDir, 'problems'), {recursive: true});
      const modulesDir = path.join(outDir, 'modules');
      for (const m of modules) {
        const file = path.resolve(modulesDir, `${m.id}.json`);
        if (path.dirname(file) !== modulesDir) throw new Error(`Unsafe module id "${m.id}"`); // defence in depth
        fs.writeFileSync(file, JSON.stringify(m));
      }
      const problemsDir = path.join(outDir, 'problems');
      for (const p of problems) {
        const file = path.resolve(problemsDir, `${p.id}.json`);
        if (path.dirname(file) !== problemsDir) throw new Error(`Unsafe problem id "${p.id}"`);
        fs.writeFileSync(file, JSON.stringify(p));
      }
    },
    getPathsToWatch: () => [path.join(contentDir, '**/*.md')],
  };
}
