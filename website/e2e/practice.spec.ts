import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import {parse} from 'parse5';
import PATTERNS from '../scripts/patterns.json';

// visible text of an HTML document: every text node except inside <script>/<style>
type Node = {nodeName: string; value?: string; attrs?: {name: string; value: string}[]; childNodes?: Node[]; content?: Node};
const textOf = (n: Node): string => n.nodeName === 'script' || n.nodeName === 'style' ? ''
  : n.nodeName === '#text' ? `${n.value} ` : (n.content ?? n).childNodes?.map(textOf).join('') ?? '';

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
const problemTab = (page: Page, name: string) => page.getByRole('tablist', {name: 'Problem'}).getByRole('tab', {name});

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
  await expect(page.getByTestId('problem-bar')).toContainText('Practice /');
  await problemTab(page, 'Solution').click();
  await expect(page.getByRole('tabpanel', {name: 'Solution'})).toHaveText('Guess the pattern to unlock the approach and solution');
  await problemTab(page, 'Hints').click();
  await expect(page.getByText('Guess the pattern to unlock hints')).toBeVisible();
  // the guess select necessarily lists every label, so it is left out
  const body = await page.evaluate(() => {
    const c = document.body.cloneNode(true) as HTMLElement;
    c.querySelectorAll('select').forEach((a) => a.remove());
    return c.textContent ?? '';
  });
  for (const l of labels) expect(body, `problem page leaks ${l}`).not.toContain(l);
  const title = await page.title();
  for (const l of labels) expect(title, `title leaks ${l}`).not.toContain(l);
  await expect(page.getByRole('button', {name: /Show hint/})).toHaveCount(0);
  // starter comments are shown before a guess too
  const lower = labels.map((l) => l.toLowerCase());
  for (const id of ['two-sum', 'lru-cache']) {
    if (id !== 'two-sum') await page.goto(`learn/dsa/problems/${id}/`);
    await page.getByTestId('problem-workspace').scrollIntoViewIfNeeded();
    const code = (await page.getByRole('textbox', {name: 'Code editor'}).innerText()).toLowerCase();
    for (const l of lower) expect(code, `${id} starter names ${l}`).not.toContain(l);
  }
  await page.goto('learn/dsa/problems/two-sum/');

  await page.getByLabel('Which pattern fits?').selectOption({label: 'Two Pointers'});
  await page.getByRole('button', {name: 'Check'}).click();
  await expect(page.getByText("Not quite — it's Arrays & Hashing")).toBeVisible();
  await expect(page.getByTestId('problem-bar')).toContainText('Practice / Arrays & Hashing /');
  await problemTab(page, 'Hints').click();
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
  for (const p of PATTERNS) { expect(html, p.label).not.toContain(p.label); expect(html, p.label).not.toContain(p.label.replaceAll('&', '&amp;')); }
});

test('hidden mode also locks approach and solution', async ({page}) => {
  await page.goto('practice/');
  await page.getByLabel('Hide patterns').check();
  await saved(page, true);
  await page.goto('learn/dsa/problems/combination-sum/');
  await problemTab(page, 'Solution').click();
  await expect(page.getByText('Guess the pattern to unlock the approach and solution')).toBeVisible();
  await expect(page.locator('#approach')).toHaveCount(0); // dropped from the DOM, not just hidden
  const text = await page.evaluate(() => {
    const c = document.body.cloneNode(true) as HTMLElement;
    c.querySelectorAll('select').forEach((a) => a.remove());
    return c.textContent ?? '';
  });
  expect(text).not.toContain('Backtracking');
  await page.getByLabel('Which pattern fits?').selectOption({label: 'Backtracking'});
  await page.getByRole('button', {name: 'Check'}).click();
  await expect(page.getByRole('tabpanel', {name: 'Solution'}).getByRole('heading', {name: 'Approach'})).toBeVisible();
});

test('hidden mode: a deep link to the approach never shows it, even while settings load', async ({page}) => {
  await page.goto('practice/');
  await page.getByLabel('Hide patterns').check();
  await saved(page, true);
  // samples on every DOM change and every frame: was #approach ever laid out (in an unhidden panel)?
  await page.addInitScript(() => {
    const w = window as unknown as {sawApproach: boolean};
    w.sawApproach = false;
    const check = () => { const el = document.getElementById('approach'); if (el && el.getClientRects().length) w.sawApproach = true; };
    new MutationObserver(check).observe(document, {subtree: true, childList: true, attributes: true});
    const tick = () => { check(); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  for (const id of ['combination-sum', 'two-sum']) {
    await page.goto(`learn/dsa/problems/${id}/#approach`);
    await expect(page.getByLabel('Which pattern fits?')).toBeVisible();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as unknown as {sawApproach: boolean}).sawApproach), id).toBe(false);
  }
});

test('built problem pages show no own pattern label outside the title, statement and solution', async () => {
  const dir = path.resolve('build/learn/dsa/problems');
  const leaks: string[] = [];
  let checked = 0;
  // the problem's own title and statement (examples and constraints included: they use its class names)
  // may name a pattern; the solution pane is locked client-side in hidden mode
  const allowed = (n: Node) => n.nodeName === 'h1' || n.attrs?.some((a) => a.name === 'data-pane' && (a.value === 'problem' || a.value === 'solution'));
  const scanText = (n: Node): string => allowed(n) ? '' : n.nodeName === 'script' || n.nodeName === 'style' ? ''
    : n.nodeName === '#text' ? `${n.value} ` : (n.content ?? n).childNodes?.map(scanText).join('') ?? '';
  for (const d of fs.readdirSync(dir)) {
    const f = path.join(dir, d, 'index.html');
    if (!fs.existsSync(f)) continue;
    const html = fs.readFileSync(f, 'utf8');
    if (!/data-testid="?workbench/.test(html)) continue;
    checked++;
    // the regions this test skips must exist, or it would pass by skipping nothing
    for (const pane of ['problem', 'solution']) expect(html, `${d}: no ${pane} pane`).toMatch(new RegExp(`data-pane="?${pane}`));
    const fm = fs.readFileSync(path.resolve(`../content/dsa/10-problems/${d}.md`), 'utf8');
    const own = /^patterns:\n((?:\s+- .*\n)+)/m.exec(fm)![1];
    const labels = PATTERNS.filter((p) => own.includes(`- ${p.slug}\n`)).map((p) => p.label.toLowerCase());
    expect(labels.length, `${d}: no patterns`).toBeGreaterThan(0);
    const title = /<h1[^>]*>(.*?)<\/h1>/s.exec(html)![1];
    const scan = scanText(parse(html) as unknown as Node).split(textOf(parse(title) as unknown as Node).trim()).join('').toLowerCase();
    for (const l of labels) if (scan.includes(l)) leaks.push(`${d}: ${l}`);
  }
  expect(checked).toBe(140);
  expect(leaks).toEqual([]);
});

test('starter comments name no technique', () => {
  const dir = path.resolve('build/data/problems');
  const TECH = /hash ?(map|set)|two pointers?|sliding window|\b(dfs|bfs|dp)\b|recursi|fibonacci|patience|stacks|backtrack|heap|priority queue|greedy|union find|topolog|prefix sum|sort first/;
  const leaks: string[] = [];
  for (const f of fs.readdirSync(dir)) {
    const p = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const s of Object.values(p.starters ?? {}) as string[]) {
      const comments = (s.match(/\/\/.*|\/\*[\s\S]*?\*\/|#.*/g) ?? []).join(' ').toLowerCase().replace(/-/g, ' ');
      const own = PATTERNS.map((x) => x.label.toLowerCase()).filter((l) => !p.title.toLowerCase().includes(l) && comments.includes(l));
      const tech = comments.match(TECH);
      if (own.length || tech) leaks.push(`${f}: ${[...own, tech?.[0]].filter(Boolean).join(', ')}`);
    }
  }
  expect(leaks).toEqual([]);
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
