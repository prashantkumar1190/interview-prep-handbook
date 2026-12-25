import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import PATTERNS from '../scripts/patterns.json';

const count = async (page: Page) => Number(/Showing (\d+) of 140/.exec(await page.getByTestId('practice-count').innerText())![1]);
const pattern = (page: Page) => page.getByRole('combobox', {name: /^Pattern/});
// the switch writes asynchronously; navigating before the write lands would drop it
const saved = (page: Page, on: boolean) => expect.poll(() => page.evaluate(() => new Promise<boolean>((resolve) => {
  const req = indexedDB.open('prep-handbook');
  req.onsuccess = () => {
    const g = req.result.transaction('settings').objectStore('settings').getAll();
    g.onsuccess = () => { req.result.close(); resolve(g.result.some((s) => s.patternHidden)); };
  };
}))).toBe(on);
const rows = (page: Page) => page.getByTestId('practice-list').getByRole('listitem');

test('lists 140 problems; filters combine and the count follows', async ({page}) => {
  await page.goto('practice/');
  await expect(page.getByTestId('practice-count')).toHaveText('Showing 140 of 140');
  await pattern(page).selectOption({label: 'Arrays & Hashing'});
  await expect(page.getByTestId('practice-count')).toHaveText('Showing 9 of 140');
  await expect(rows(page)).toHaveCount(9);
  const easy = page.getByRole('button', {name: 'Easy', exact: true});
  await expect(easy).toHaveAttribute('aria-pressed', 'false');
  await easy.click();
  await expect(easy).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('practice-count')).toHaveText('Showing 3 of 140');
  await page.getByLabel('Search title').fill('two sum');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText('Two Sum');
  await page.getByLabel('Status').selectOption('solved');
  await expect(page.getByTestId('practice-count')).toHaveText('Showing 0 of 140');
});

test('rows show difficulty and status as text, and Runs in browser', async ({page}) => {
  await page.goto('practice/');
  const row = rows(page).filter({hasText: 'Two Sum'}).first();
  await expect(row).toContainText('Easy');
  await expect(row).toContainText('Not started');
  await expect(row).toContainText('Runs in browser');
  await expect(row).toContainText('Arrays & Hashing');
  await expect(row.getByRole('link', {name: 'Two Sum', exact: true})).toHaveAttribute('href', /\/dsa\/problems\/two-sum\/$/);
  expect(await count(page)).toBe(140);
  await expect(page.getByRole('combobox', {name: /^List/})).toHaveCount(0); // no problem has lists yet
});

test('hidden mode reveals no pattern before a guess', async ({page}) => {
  await page.goto('practice/');
  await page.getByLabel('Hide patterns').check();
  await saved(page, true);
  await expect(pattern(page)).toHaveCount(0);
  await expect(rows(page).first()).toBeVisible();
  const labels = PATTERNS.map((p) => p.label);
  // titles are content ("Sliding Window Maximum"), so leave them out; everything else must be pattern-free
  const text = await page.evaluate(() => {
    const c = document.body.cloneNode(true) as HTMLElement;
    c.querySelectorAll('[data-testid=practice-list] a').forEach((a) => a.remove());
    return c.textContent ?? '';
  });
  for (const l of labels) expect(text, `/practice leaks ${l}`).not.toContain(l);

  await page.goto('learn/dsa/problems/two-sum/');
  await expect(page.getByLabel('Which pattern fits?')).toBeVisible();
  await expect(page.getByText('Guess the pattern to unlock hints')).toBeVisible();
  // the guess select necessarily lists every label, so it is left out
  const body = await page.evaluate(() => {
    const c = document.body.cloneNode(true) as HTMLElement;
    c.querySelectorAll('select').forEach((a) => a.remove());
    return c.textContent ?? '';
  });
  for (const l of labels) expect(body, `problem page leaks ${l}`).not.toContain(l);
  expect(await page.title()).not.toMatch(new RegExp(labels.join('|').replace(/[()]/g, '\\$&')));
  await expect(page.getByRole('button', {name: /Show hint/})).toHaveCount(0);

  await page.getByLabel('Which pattern fits?').selectOption({label: 'Two Pointers'});
  await page.getByRole('button', {name: 'Check'}).click();
  await expect(page.getByText("Not quite — it's Arrays & Hashing")).toBeVisible();
  await expect(page.getByTestId('problem-header')).toContainText('Arrays & Hashing');
  await page.getByRole('button', {name: 'Show hint 1 of 3'}).click();
  await expect(page.getByText('Try a brute-force')).toBeVisible();
  await expect(page.getByLabel('Which pattern fits?')).toHaveCount(0);

  const guesses = await page.evaluate(() => new Promise<{guess: string; correct: boolean}[]>((resolve) => {
    const req = indexedDB.open('prep-handbook');
    req.onsuccess = () => {
      const g = req.result.transaction('problems').objectStore('problems').get('two-sum');
      g.onsuccess = () => { req.result.close(); resolve(g.result.patternGuesses); };
    };
  }));
  expect(guesses).toMatchObject([{guess: 'two-pointers', correct: false}]);
});

test('the guess starts unchosen: Check without a pick logs nothing', async ({page}) => {
  await page.goto('practice/');
  await page.getByLabel('Hide patterns').check();
  await saved(page, true);
  await page.goto('learn/dsa/problems/two-sum/');
  const pick = page.getByLabel('Which pattern fits?');
  await expect(pick).toHaveValue(''); // the first option was Arrays & Hashing, a free right answer here
  await page.getByRole('button', {name: 'Check'}).click();
  await expect(pick).toBeVisible();
  expect(await pick.evaluate((s: HTMLSelectElement) => s.validity.valid)).toBe(false);
  const rec = await page.evaluate(() => new Promise((resolve) => {
    const req = indexedDB.open('prep-handbook');
    req.onsuccess = () => {
      const g = req.result.transaction('problems').objectStore('problems').get('two-sum');
      g.onsuccess = () => { req.result.close(); resolve(g.result ?? null); };
    };
  }));
  expect(rec).toBeNull();
});

test('form controls use the body font size (under 16px, phones zoom on focus)', async ({page}) => {
  await page.goto('practice/');
  await expect(rows(page).first()).toBeVisible();
  const sizes = await page.locator('main').locator('input[type=search], select').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
  expect(sizes.length).toBeGreaterThan(1);
  for (const s of sizes) expect(s).toBeGreaterThanOrEqual(16);
  await page.getByLabel('Hide patterns').check();
  await saved(page, true);
  await page.goto('learn/dsa/problems/two-sum/');
  expect(await page.getByLabel('Which pattern fits?').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
});

test('the server HTML of a problem page has no pattern label', async ({request, baseURL}) => {
  const html = await (await request.get(`${baseURL}learn/dsa/problems/two-sum/`)).text();
  for (const p of PATTERNS) { expect(html, p.label).not.toContain(p.label); expect(html, p.label).not.toContain(p.label.replace('&', '&amp;')); }
});

test('hidden mode also locks approach and solution', async ({page}) => {
  await page.goto('practice/');
  await page.getByLabel('Hide patterns').check();
  await saved(page, true);
  await page.goto('learn/dsa/problems/combination-sum/');
  await expect(page.getByText('Guess the pattern to unlock approach and solution')).toBeVisible();
  await expect(page.locator('article details')).toHaveCount(0);
  const text = await page.evaluate(() => {
    const c = document.body.cloneNode(true) as HTMLElement;
    c.querySelectorAll('select').forEach((a) => a.remove());
    return c.textContent ?? '';
  });
  expect(text).not.toContain('Backtracking');
  await page.getByLabel('Which pattern fits?').selectOption({label: 'Backtracking'});
  await page.getByRole('button', {name: 'Check'}).click();
  await page.getByText('Show approach and solution').click();
  await expect(page.locator('article details[open]')).toHaveCount(1);
});

test('built problem pages keep pattern labels out of title, header and TOC', async () => {
  const dir = path.resolve('build/learn/dsa/problems');
  const labels = PATTERNS.map((p) => p.label);
  let checked = 0;
  for (const d of fs.readdirSync(dir)) {
    const f = path.join(dir, d, 'index.html');
    if (!fs.existsSync(f)) continue;
    const html = fs.readFileSync(f, 'utf8').replace(/&amp;/g, '&');
    if (!html.includes('data-testid=problem-header')) continue;
    checked++;
    const parts = [/<title>.*?<\/title>/s, /data-testid=problem-header.*?<\/div>/s, /<ul class="?table-of-contents.*?<\/ul>\s*<\/div>/s]
      .map((re) => re.exec(html)?.[0] ?? '');
    // the page title and TOC are compared with the problem's own title removed (titles may name a pattern)
    const title = /<h1[^>]*>(.*?)<\/h1>/s.exec(html)?.[1] ?? '';
    const scan = parts.join(' ').split(title).join('');
    for (const l of labels) if (!title.includes(l)) expect(scan, `${d}: ${l}`).not.toContain(l);
  }
  expect(checked).toBe(140);
});

test('a correct guess says so; the setting persists across reload', async ({page}) => {
  await page.goto('practice/');
  await page.getByLabel('Hide patterns').check();
  await saved(page, true);
  await page.reload();
  await expect(page.getByLabel('Hide patterns')).toBeChecked();
  await page.goto('learn/dsa/problems/two-sum/');
  await page.getByLabel('Which pattern fits?').selectOption({label: 'Arrays & Hashing'});
  await page.getByRole('button', {name: 'Check'}).click();
  await expect(page.getByText("Correct — it's Arrays & Hashing")).toBeVisible();
  await page.goto('practice/');
  await page.getByLabel('Hide patterns').uncheck();
  await expect(pattern(page)).toBeVisible();
});

test('Practice is in the navbar and the phone bottom nav', async ({page}) => {
  await page.goto('practice/');
  await expect(page.locator('.navbar').getByRole('link', {name: 'Practice'})).toBeVisible();
  await page.setViewportSize({width: 390, height: 800});
  const links = page.getByRole('navigation', {name: 'App'}).getByRole('link');
  await expect(links).toHaveText(['Today', 'Learn', 'Practice', 'Progress']);
  await expect(page.getByRole('navigation', {name: 'App'}).getByRole('link', {name: 'Practice'})).toHaveAttribute('aria-current', 'page');
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(scheme, () => {
    test.use({colorScheme: scheme});
    test('practice passes axe', async ({page}) => {
      await page.goto('practice/');
      await expect(rows(page).first()).toBeVisible();
      const v = (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;
      expect(v.map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`)).toEqual([]);
    });
  });
}
