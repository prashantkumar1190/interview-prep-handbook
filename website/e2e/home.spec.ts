import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {seedProblems} from './seedProblems';
import PATTERNS from '../scripts/patterns.json';

const main = (page: Page) => page.locator('main');
const h1 = (page: Page) => main(page).locator('h1');
const queue = (page: Page) => page.getByTestId('today-queue').getByRole('listitem');
const bars = (page: Page) => page.getByTestId('pattern-bars').getByRole('listitem');
const resolve = (id: string, nextResolveAt = Date.now() - 60e3, status = 'solved') => ({id, status, ladderStep: 1, nextResolveAt});

async function seed(page: Page, ...recs: Record<string, unknown>[]) {
  await page.goto('today/');
  await expect(main(page)).toContainText('Open a module'); // the database exists now
  await seedProblems(page, recs);
  await page.goto('');
}

async function visit(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByTestId('module-header').getByRole('meter')).toBeVisible();
}

test('home shows today’s plan', async ({page}) => {
  await seed(page, resolve('two-sum'), resolve('valid-anagram'), resolve('contains-duplicate', Date.now() + 864e5, 'mastered'));
  await expect(h1(page)).toHaveText('2 things to review today');
  await expect(main(page)).toContainText('About 3 minutes');
  await expect(main(page)).toContainText('0 cards · 2 re-solves');
  await expect(queue(page).filter({hasText: 'Two Sum'})).toHaveText(/Re-solve\s*Two Sum\s*Easy/);
  const text = await page.getByTestId('today-queue').innerText();
  for (const p of PATTERNS) expect(text).not.toContain(p.label);
  await expect(bars(page)).toHaveCount(17);
  await expect(bars(page).first()).toContainText(/Arrays & Hashing: 3 of \d+ solved/);
  await expect(main(page)).toContainText(/3 of \d+ · 1 mastered/);
  await expect(main(page).getByRole('progressbar', {name: 'DSA mastery'})).toBeVisible();
  await expect(main(page).getByRole('heading', {name: 'Continue'})).toHaveCount(0);
  await main(page).getByRole('link', {name: 'Start review'}).click();
  await expect(page).toHaveURL(/\/today\/?$/);
});

test('card prompts are previewed as plain text, five at most', async ({page}) => {
  await visit(page, 'learn/system-design/flashcards/');
  await page.goto('');
  await expect(h1(page)).toHaveText('15 things to review today');
  await expect(main(page)).toContainText('15 cards · 0 re-solves');
  await expect(queue(page)).toHaveCount(5);
  for (const row of await queue(page).allInnerTexts()) {
    expect(row).toMatch(/^Card\s+\S[\s\S]*System Design$/);
    expect(row).not.toMatch(/<\/?\w+>/);
    expect(row.split('\n').filter(Boolean)[1].length).toBeLessThanOrEqual(81);
  }
});

test('phones get the app tab bar', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('');
  await expect(page.getByRole('navigation', {name: 'App'}).getByRole('link', {name: 'Learn'})).toHaveAttribute('aria-current', 'page');
});

test('nothing due: says what to do instead', async ({page}) => {
  await seed(page, resolve('two-sum', Date.now() + 864e5));
  await expect(h1(page)).toHaveText('Nothing to review today');
  await expect(main(page)).not.toContainText(/About \d+ minute/);
  await expect(main(page).getByRole('link', {name: 'Start review'})).toHaveCount(0);
  await expect(main(page).getByRole('link', {name: 'pick a problem'})).toBeVisible();
});

test('continue points at the last opened module', async ({page}) => {
  await visit(page, 'learn/system-design/caching/');
  await visit(page, 'learn/system-design/messaging/');
  await page.goto('');
  const card = main(page).getByRole('region', {name: 'Continue'});
  await expect(card.getByRole('link')).toHaveText(/Messaging/);
  await expect(card.getByRole('meter')).toBeVisible();
  await card.getByRole('link').click();
  await expect(page).toHaveURL(/system-design\/messaging/);
});

for (const blocked of [false, true]) {
  test(`home first visit${blocked ? ' with storage blocked' : ''}`, async ({page}) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    if (blocked) await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', {get: () => undefined}));
    await page.goto('');
    await page.waitForLoadState('networkidle');
    await expect(h1(page)).toHaveText('Prep Handbook');
    await expect(main(page)).toContainText('Learn the job. Pass the interview.');
    await expect(main(page).getByRole('link', {name: /case studies/})).toBeVisible();
    await expect(page.getByTestId('today-queue')).toHaveCount(0);
    await expect(bars(page)).toHaveCount(blocked ? 0 : 17);
    if (!blocked) await expect(main(page)).toContainText(/0 of \d+ · 0 mastered/);
    await expect(main(page).getByRole('alert')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

for (const scheme of ['light', 'dark'] as const) {
  for (const [device, viewport] of Object.entries({phone: {width: 375, height: 812}, laptop: {width: 1024, height: 768}})) {
    test.describe(`${device} ${scheme}`, () => {
      test.use({colorScheme: scheme, viewport});
      test('dashboard has no axe violations and no sideways scroll', async ({page}) => {
        await visit(page, 'learn/system-design/caching/');
        await page.goto('today/');
        await seedProblems(page, [resolve('two-sum')]);
        await page.goto('');
        await expect(queue(page).first()).toBeVisible();
        const {violations} = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
        if (device === 'phone') {
          const small = await main(page).getByRole('link').evaluateAll((els) =>
            els.filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent));
          expect(small).toEqual([]);
        }
        await page.screenshot({path: test.info().outputPath('home.png'), fullPage: true});
      });
    });
  }
}
