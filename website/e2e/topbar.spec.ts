import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {seedProblems} from './seedProblems';

const due = (id: string) => ({id, status: 'solved', ladderStep: 1, nextResolveAt: Date.now() - 60e3});
const bar = (page: Page) => page.locator('.navbar__inner');
const todayLink = (page: Page) => bar(page).getByRole('link', {name: /^Today/});
const badge = (page: Page) => page.getByTestId('today-badge');
const progress = (page: Page) => page.getByTestId('today-progress');

async function seedDue(page: Page, ...ids: string[]) {
  await page.goto('today/');
  await expect(page.locator('main')).toContainText('Open a module'); // the database exists now
  await seedProblems(page, ids.map(due));
}

test('bar order is Today, Learn, Practice, Quiz, Progress', async ({page}) => {
  await page.goto('practice/');
  const names = await bar(page).locator('a.navbar__link').allInnerTexts();
  expect(names.map((n) => n.trim())).toEqual(['Today', 'Learn', 'Practice', 'Quiz', 'Progress', 'GitHub']);
});

test('badge shows what is left, on app screens only', async ({page}) => {
  await seedDue(page, 'two-sum', 'valid-anagram');
  // with and without a trailing slash, plus home and a problem page
  for (const url of ['', 'today', 'practice/', 'progress/', 'quiz/', 'learn/dsa/problems/two-sum/']) {
    await page.goto(url);
    await expect(badge(page), url).toHaveText('2');
    await expect(progress(page), url).toContainText('Today 0 of 2');
  }
  await expect(todayLink(page)).toHaveAccessibleName('Today 2 left');
  await expect(progress(page).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  // reading pages, including the problems overview that sits beside the problem pages
  for (const url of ['learn/system-design/caching/', 'learn/dsa/problems/overview/']) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await expect(todayLink(page), url).toHaveText('Today');
    await expect(badge(page), url).toHaveCount(0);
    await expect(progress(page), url).toHaveCount(0);
  }
});

test('counts refresh on route change and when the tab becomes visible', async ({page}) => {
  await seedDue(page, 'two-sum');
  await page.reload();
  await expect(badge(page)).toHaveText('1');
  await seedProblems(page, [due('valid-anagram')]);
  await bar(page).getByRole('link', {name: 'Practice'}).click();
  await expect(badge(page)).toHaveText('2');
  await seedProblems(page, [due('contains-duplicate')]);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(badge(page)).toHaveText('3');
});

test('phone: the badge is in the menu, the progress text is not shown', async ({page}) => {
  await page.setViewportSize({width: 375, height: 812});
  await seedDue(page, 'two-sum');
  await page.goto('practice/');
  await expect(progress(page)).toBeHidden();
  await page.getByRole('button', {name: 'Toggle navigation bar'}).click();
  const item = page.locator('.navbar-sidebar').getByRole('link', {name: /^Today/});
  await expect(item).toHaveAccessibleName('Today 1 left');
  await expect(page.locator('.navbar-sidebar')).not.toContainText('Today 0 of 1');
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(scheme, () => {
    test.use({colorScheme: scheme, viewport: {width: 1024, height: 768}});
    test('top bar with counts has no axe violations and fits one row', async ({page}) => {
      await seedDue(page, 'two-sum');
      await page.goto('practice/');
      await expect(progress(page)).toBeVisible();
      const scan = await new AxeBuilder({page}).include('.navbar').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(scan.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1024);
      const boxes = await bar(page).locator('a.navbar__link, [data-testid=today-progress]').evaluateAll((els) =>
        els.map((e) => { const r = e.getBoundingClientRect(); return {top: r.top, bottom: r.bottom, height: r.height}; }));
      for (const b of boxes) { expect(b.top).toBeGreaterThanOrEqual(0); expect(b.bottom).toBeLessThanOrEqual(48); expect(b.height).toBeLessThan(40); }
    });
  });
}

test('top bar survives blocked storage', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', {get: () => undefined}));
  await page.goto('practice/');
  await page.waitForLoadState('networkidle');
  await expect(todayLink(page)).toHaveText('Today');
  await expect(page.locator('h1')).toHaveText(/Practice/);
  await expect(badge(page)).toHaveCount(0);
  await expect(progress(page)).toHaveCount(0);
  await expect(page.locator('.navbar').getByRole('alert')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('top bar adds no JS to reading pages', async ({page}) => {
  const scripts: string[] = [];
  page.on('response', (r) => { if (r.request().resourceType() === 'script') scripts.push(new URL(r.url()).pathname); });
  for (const url of ['learn/system-design/caching/', 'learn/dsa/problems/overview/']) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    expect(scripts.filter((s) => s.includes('todayPlan')), url).toEqual([]);
  }
  scripts.length = 0;
  // positive control: the same chunk name does show up on an app screen
  await page.goto('practice/');
  await expect.poll(() => scripts.filter((s) => s.includes('todayPlan')).length).toBeGreaterThan(0);
});

test('counts update as you review, without navigation', async ({page}) => {
  await page.goto('today/');
  await expect(page.locator('main')).toContainText('Open a module');
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const req = indexedDB.open('prep-handbook');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('modules', 'readwrite');
      tx.objectStore('modules').put({id: 'sd-flashcards', readAt: Date.now(), updatedAt: Date.now()});
      tx.oncomplete = () => { req.result.close(); resolve(); };
    };
  }));
  await page.reload();
  await expect(badge(page)).toHaveText('15');
  await expect(progress(page)).toContainText('Today 0 of 15');
  await page.getByRole('button', {name: /^Show answer/}).click();
  await page.getByRole('button', {name: /^Good, next in /}).click();
  await expect(badge(page)).toHaveText('14');
  await expect(progress(page)).toContainText('Today 1 of 15');
});

test.describe('touch screen at desktop width', () => {
  test.use({viewport: {width: 1280, height: 800}, hasTouch: true, isMobile: false});
  test('top-bar targets are at least 44px tall', async ({page}) => {
    await seedDue(page, 'two-sum');
    await page.goto('practice/');
    await expect(progress(page)).toBeVisible();
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
    const targets = bar(page).locator('a:visible, button:visible, input.navbar__search-input');
    const sizes = await targets.evaluateAll((els) => els.map((e) => {
      const r = e.getBoundingClientRect();
      return {name: e.textContent?.trim() || e.getAttribute('aria-label'), height: r.height, top: r.top, bottom: r.bottom};
    }));
    expect(sizes.length).toBeGreaterThanOrEqual(8); // brand, four screens, GitHub, colour toggle, search
    expect(sizes.filter((s) => s.height < 44 || s.top < 0 || s.bottom > 48)).toEqual([]);
  });
});
