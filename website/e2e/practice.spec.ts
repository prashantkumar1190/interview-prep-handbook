import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import {parse} from 'parse5';
import PATTERNS from '../scripts/patterns.json';
import {seedProblems} from './seedProblems';

// visible text of an HTML document: every text node except inside <script>/<style>
type Node = {nodeName: string; value?: string; attrs?: {name: string; value: string}[]; childNodes?: Node[]; content?: Node};
const textOf = (n: Node): string => n.nodeName === 'script' || n.nodeName === 'style' ? ''
  : n.nodeName === '#text' ? `${n.value} ` : (n.content ?? n).childNodes?.map(textOf).join('') ?? '';

const rows = (page: Page) => page.getByTestId('practice-list').getByRole('listitem');
const row = (page: Page, title: string) => rows(page).filter({has: page.getByRole('link', {name: title, exact: true})});
const group = (page: Page, label: string) => page.getByRole('button', {name: new RegExp(`^${label} \\d`)});
const total = (page: Page) => page.getByTestId('practice-count');
const hideSwitch = (page: Page) => page.getByRole('switch', {name: 'Hide patterns'});
async function hide(page: Page) {
  await hideSwitch(page).click();
  await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'true'); // flips only after the write
}
const record = (page: Page, id: string) => page.evaluate((key) => new Promise<{status: string; attempts: {outcome: string; lang: string}[]} | null>((resolve) => {
  const req = indexedDB.open('prep-handbook');
  req.onsuccess = () => {
    const g = req.result.transaction('problems').objectStore('problems').get(key);
    g.onsuccess = () => { req.result.close(); resolve(g.result ?? null); };
  };
}), id);
const problemTab = (page: Page, name: string) => page.getByRole('tablist', {name: 'Problem'}).getByRole('tab', {name});
test('groups follow the roadmap', async ({page}) => {
  await page.goto('practice/');
  await expect(total(page)).toHaveText('Showing 140 of 140');
  await expect(page.locator('main')).toContainText('0 of 140 solved · 0 due today');
  const heads = page.locator('main h2');
  await expect(heads).toHaveCount(PATTERNS.length);
  await expect(heads.first()).toContainText('Arrays & Hashing');
  await expect(heads.first()).toContainText('0 of 9');
  await expect(group(page, 'Arrays & Hashing')).toHaveAttribute('aria-expanded', 'true');
  await expect(group(page, 'Two Pointers')).toHaveAttribute('aria-expanded', 'false');
  await expect(rows(page)).toHaveCount(9);
  const titles = await rows(page).getByRole('link').allInnerTexts();
  expect(titles.indexOf('Two Sum')).toBeGreaterThanOrEqual(0);
  expect(titles.indexOf('Two Sum')).toBeLessThan(titles.indexOf('Group Anagrams'));
  await expect(row(page, 'Two Sum')).toContainText('Easy');
  await expect(row(page, 'Two Sum')).toContainText('Runs code');
  await expect(row(page, 'Two Sum').getByRole('link')).toHaveAttribute('href', /\/dsa\/problems\/two-sum\/$/);
  await group(page, 'Arrays & Hashing').click();
  await expect(rows(page)).toHaveCount(0);
});

test('search and filters apply inside groups, open them and hide empty ones', async ({page}) => {
  await page.goto('practice/');
  await page.getByRole('group', {name: 'Difficulty'}).getByRole('button', {name: 'Easy'}).click();
  await page.getByLabel('Search problems').fill('two sum');
  await expect(total(page)).toHaveText('Showing 1 of 140');
  await expect(page.locator('main h2')).toHaveCount(1);
  await expect(row(page, 'Two Sum')).toBeVisible();
  await page.getByLabel('Search problems').fill('linked');
  await expect(page.locator('main h2')).toContainText(['Linked List']);
  await expect(group(page, 'Linked List')).toHaveAttribute('aria-expanded', 'true');
  await group(page, 'Linked List').click();
  await expect(rows(page)).toHaveCount(0);
  await page.getByRole('group', {name: 'Status'}).getByRole('button', {name: 'Solved'}).click();
  await expect(total(page)).toHaveText('Showing 0 of 140');
  await expect(page.getByText('No problems match these filters.')).toBeVisible();
});

test('ticking marks solved and can\'t be unticked', async ({page}) => {
  await page.goto('practice/');
  const box = page.getByRole('checkbox', {name: 'Mark Two Sum solved'});
  await expect(box).not.toBeChecked();
  await box.click();
  await expect(box).toBeChecked();
  await expect(box).toBeDisabled();
  await expect(box).toHaveAttribute('title', 'Record re-solves on the problem page');
  await expect(row(page, 'Two Sum')).toContainText('Solved');
  await expect(row(page, 'Two Sum').getByRole('link')).toBeFocused();
  await expect(page.locator('main')).toContainText('1 of 140 solved');
  await expect(group(page, 'Arrays & Hashing')).toContainText('1 of 9');
  await expect(page.locator('.navbar').getByTestId('today-progress')).toContainText('Today 1 of 1'); // counts refresh without navigation
  expect((await record(page, 'two-sum'))!.attempts).toMatchObject([{outcome: 'solved', lang: 'java'}]);
  await page.reload();
  await expect(box).toBeChecked();
  await expect(box).toBeDisabled();
});

test('the preferred language is recorded; a record solved elsewhere is not solved again', async ({page}) => {
  // picking a code tab creates the site-suffixed preference key (no starter offers a second language)
  await page.goto('learn/dsa/problems/two-sum/');
  await problemTab(page, 'Solution').click();
  for (const name of ['Java', 'Python']) { // Python is the default, and only a change is stored
    await page.getByRole('tabpanel', {name: 'Solution'}).getByRole('tab', {name}).first().click();
  }
  await page.goto('practice/');
  await page.getByRole('checkbox', {name: 'Mark Two Sum solved'}).click();
  await expect(row(page, 'Two Sum')).toContainText('Solved');
  expect((await record(page, 'two-sum'))!.attempts[0].lang).toBe('python');
  // another tab solves it while this list is stale
  await seedProblems(page, [{id: 'valid-anagram', status: 'solved', ladderStep: 1, attempts: [{ts: 1, outcome: 'solved', lang: 'java'}], nextResolveAt: Date.now() + 1e8}]);
  await page.getByRole('checkbox', {name: 'Mark Valid Anagram solved'}).click();
  await expect(page.getByRole('checkbox', {name: 'Mark Valid Anagram solved'})).toBeDisabled();
  expect((await record(page, 'valid-anagram'))!.attempts).toHaveLength(1);
});

test('a failed write leaves the box unticked and says so', async ({page}) => {
  await page.goto('practice/');
  await expect(rows(page).first()).toBeVisible();
  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('disk full', 'QuotaExceededError'); }; });
  const box = page.getByRole('checkbox', {name: 'Mark Two Sum solved'});
  await box.click();
  await expect(row(page, 'Two Sum').getByRole('alert')).toContainText('Couldn\'t save');
  await expect(box).not.toBeChecked();
  await expect(box).toBeEnabled();
});

test('a due-again solved problem stays ticked', async ({page}) => {
  await page.goto('practice/');
  await expect(rows(page).first()).toBeVisible();
  await seedProblems(page, [
    {id: 'koko-eating-bananas', status: 'solved', ladderStep: 1, attempts: [{ts: 1, outcome: 'solved', lang: 'java'}], nextResolveAt: 1},
    {id: 'lru-cache', status: 'attempted', ladderStep: 0, attempts: [{ts: 1, outcome: 'failed', lang: 'java'}], nextResolveAt: 1},
  ]);
  await page.reload();
  await expect(page.locator('main')).toContainText('1 of 140 solved · 2 due today');
  await expect(group(page, 'Binary Search')).toHaveAttribute('aria-expanded', 'true'); // a due group starts open
  await expect(row(page, 'Koko Eating Bananas')).toContainText('Due today');
  await expect(page.getByRole('checkbox', {name: 'Mark Koko Eating Bananas solved'})).toBeChecked();
  await expect(page.getByRole('checkbox', {name: 'Mark Koko Eating Bananas solved'})).toBeDisabled();
  // due but never solved: not ticked
  await expect(row(page, 'LRU Cache')).toContainText('Due today');
  await expect(page.getByRole('checkbox', {name: 'Mark LRU Cache solved'})).not.toBeChecked();
  // every ticked row shows under Solved, and the due-again one under Due too
  const status = page.getByRole('group', {name: 'Status'});
  await status.getByRole('button', {name: 'Solved'}).click();
  await expect(row(page, 'Koko Eating Bananas')).toContainText('Due today');
  await expect(row(page, 'LRU Cache')).toHaveCount(0);
  await status.getByRole('button', {name: 'Due'}).click();
  await expect(row(page, 'Koko Eating Bananas')).toBeVisible();
});

test('the hide-patterns switch keeps keyboard focus', async ({page}) => {
  await page.goto('practice/');
  await hideSwitch(page).focus();
  await page.keyboard.press('Space');
  await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'true');
  await expect(hideSwitch(page)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'false');
  await expect(hideSwitch(page)).toBeFocused();
});

for (const scheme of ['light', 'dark'] as const) {
  test(`${scheme}: text fields have a 3:1 edge (WCAG 1.4.11)`, async ({page}) => {
    await page.emulateMedia({colorScheme: scheme});
    await page.goto('practice/');
    const ratio = await page.getByRole('searchbox', {name: 'Search problems'}).evaluate((el) => {
      const rgb = (c: string) => c.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
      const lum = (c: string) => rgb(c).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      const cs = getComputedStyle(el);
      const [a, b] = [lum(cs.borderTopColor), lum(cs.backgroundColor)].sort((x, y) => y - x);
      return (a + 0.05) / (b + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(3);
  });
}

test('hidden mode list is flat and names no pattern', async ({page}) => {
  await page.goto('practice/');
  await hide(page);
  await expect(page.locator('main h2')).toHaveCount(0);
  await expect(rows(page)).toHaveCount(140);
  await expect(page.getByRole('progressbar', {name: /Arrays|Pointers/})).toHaveCount(0);
  const html = await page.locator('main').evaluate((m) => {
    const c = m.cloneNode(true) as HTMLElement;
    c.querySelectorAll('li').forEach((li) => li.remove()); // titles are content
    return c.outerHTML.replaceAll('&amp;', '&');
  });
  for (const p of PATTERNS) expect(html, p.label).not.toContain(p.label);
  await page.reload();
  await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'true');
  await expect(rows(page)).toHaveCount(140);
});

test('shows at least 15 rows at 1440x900', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('practice/');
  // the first two groups hold 14 problems, so a third is opened too
  await group(page, 'Two Pointers').click();
  await group(page, 'Sliding Window').click();
  await expect(rows(page)).toHaveCount(20);
  const inView = await rows(page).evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().bottom <= window.innerHeight).length);
  expect(inView).toBeGreaterThanOrEqual(15);
});

test('320px: no sideways scroll and 44px targets', async ({page}) => {
  await page.setViewportSize({width: 320, height: 700});
  await page.goto('practice/');
  await expect(rows(page).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const targets = page.locator('main').locator('button, input[type=search], li a, li label');
  const small = await targets.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return {t: e.textContent, h: r.height, w: r.width, r: r.right}; })
    .filter((x) => x.h < 44 || x.w < 44 || x.r > 320));
  expect(small).toEqual([]);
});

test('hidden mode reveals no pattern before a guess', async ({page}) => {
  await page.goto('practice/');
  await hide(page);
  await expect(page.locator('main h2')).toHaveCount(0);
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
  await hide(page);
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
  expect(sizes.length).toBeGreaterThan(0);
  for (const s of sizes) expect(s).toBeGreaterThanOrEqual(16);
  await hide(page);
  await page.goto('learn/dsa/problems/two-sum/');
  expect(await page.getByLabel('Which pattern fits?').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
});

test('the server HTML of a problem page has no pattern label', async ({request, baseURL}) => {
  const html = await (await request.get(`${baseURL}learn/dsa/problems/two-sum/`)).text();
  for (const p of PATTERNS) { expect(html, p.label).not.toContain(p.label); expect(html, p.label).not.toContain(p.label.replaceAll('&', '&amp;')); }
});

test('hidden mode also locks approach and solution', async ({page}) => {
  await page.goto('practice/');
  await hide(page);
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
  await hide(page);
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

const TECH = /hash ?(map|set)|two pointers?|sliding window|\b(dfs|bfs|dp)\b|recursi|fibonacci|patience|stacks|backtrack|\b(min |max )?heap|priority queue|greedy|union find|topolog|prefix sum|sort first/;

test('starter comments name no technique', () => {
  const dir = path.resolve('build/data/problems');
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

// the Problem pane is shown before a guess in hidden mode; a technique the title already names is no leak
test('statements name no technique', () => {
  const dir = path.resolve('../content/dsa/10-problems');
  const leaks: string[] = [];
  for (const f of fs.readdirSync(dir)) {
    const md = fs.readFileSync(path.join(dir, f), 'utf8');
    const title = md.match(/^title: (.*)$/m)?.[1].toLowerCase().replace(/-/g, ' ') ?? '';
    const text = md.split(/^## /m).filter((s) => /^(Problem|Examples|Constraints)\n/.test(s)).join(' ').toLowerCase().replace(/-/g, ' ');
    const tech = text.match(new RegExp(TECH, 'g'))?.filter((t) => !title.includes(t)) ?? [];
    if (tech.length) leaks.push(`${f}: ${tech.join(', ')}`);
  }
  expect(leaks).toEqual([]);
});

test('a correct guess says so; the setting persists across reload', async ({page}) => {
  await page.goto('practice/');
  await hide(page);
  await page.reload();
  await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'true');
  await page.goto('learn/dsa/problems/two-sum/');
  await page.getByLabel('Which pattern fits?').selectOption({label: 'Arrays & Hashing'});
  await page.getByRole('button', {name: 'Check'}).click();
  await expect(page.getByText("Correct — it's Arrays & Hashing")).toBeVisible();
  await page.goto('practice/');
  await hideSwitch(page).click();
  await expect(group(page, 'Arrays & Hashing')).toBeVisible();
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

    test('practice passes axe in hidden mode', async ({page}) => {
      await page.goto('practice/');
      await hide(page);
      await expect(page.locator('main h2')).toHaveCount(0);
      const v = (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;
      expect(v.map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`)).toEqual([]);
    });
  });
}
