import {test, expect} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BUDGET = 200 * 1024; // gzipped bytes of JS an app page executes
const BASE = '/interview-prep-handbook/';
const BUILD = path.resolve(__dirname, '../build');

for (const url of ['', 'today/', 'practice/', 'progress/', 'quiz/']) {
  test(`JS on /${url} is under 200 KB gzipped`, async ({page}) => {
    const scripts = new Set<string>();
    page.on('response', (r) => r.request().resourceType() === 'script' && scripts.add(new URL(r.url()).pathname));
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    let total = 0;
    for (const p of scripts) total += zlib.gzipSync(fs.readFileSync(path.join(BUILD, p.slice(BASE.length)))).length;
    for (const p of scripts) console.log(p, (zlib.gzipSync(fs.readFileSync(path.join(BUILD, p.slice(BASE.length)))).length / 1024).toFixed(1));
    console.log(`/${url}: ${scripts.size} scripts, ${(total / 1024).toFixed(1)} KB gzipped`);
    expect(scripts.size).toBeGreaterThan(0);
    expect(total).toBeLessThan(BUDGET);
  });
}
