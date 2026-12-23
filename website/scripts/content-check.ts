// Usage: tsx scripts/content-check.ts <contentDir> [--ids-out file] [--ids-only] [--churn base.txt head.txt]
// Fails on any content error (spec §9). --ids-only writes ids even when content has errors (base checkout in CI).
import fs from 'node:fs';
import {loadContent} from './learning/loadContent';
import {churnReport} from './learning/churn';

const args = process.argv.slice(2);
const flag = (name: string) => args.indexOf(name);
const churnAt = flag('--churn');
if (churnAt >= 0) {
  const read = (f: string) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean);
  process.stdout.write(churnReport(read(args[churnAt + 1]), read(args[churnAt + 2])));
  process.exit(0);
}
const {manifest, modules, errors} = loadContent(args[0] ?? '../content');
const out = flag('--ids-out');
if (out >= 0) {
  const ids = modules.flatMap((m) => [...m.cards, ...m.quizzes].map((i) => i.id)).sort();
  fs.writeFileSync(args[out + 1], ids.join('\n') + '\n');
}
if (flag('--ids-only') >= 0) process.exit(0);
if (errors.length) {
  console.error(`content check failed (${errors.length}):\n` + errors.map((e) => `  ${e}`).join('\n'));
  process.exit(1);
}
const count = (k: 'cards' | 'quizzes') => manifest.modules.reduce((n, m) => n + m[k], 0);
console.log(`content OK: ${manifest.modules.length + manifest.problems.length} files, ${count('cards')} cards, ${count('quizzes')} quizzes, ${manifest.problems.length} problems`);
