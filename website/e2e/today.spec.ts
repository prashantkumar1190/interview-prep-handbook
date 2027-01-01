import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {seedProblems} from './seedProblems';

// Marks modules as opened by writing straight into the app's IndexedDB. Task 9 makes a page visit do this.
async function openModules(page: Page, ids: string[]) {
  await page.goto('today/');
  await expect(page.locator('main')).toContainText(/Open a module|Nothing due|\d+ \/ \d+/);
  await page.evaluate((moduleIds) => new Promise<void>((resolve, reject) => {
    const req = indexedDB.open('prep-handbook');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('modules', 'readwrite');
      for (const id of moduleIds) tx.objectStore('modules').put({id, readAt: Date.now(), updatedAt: Date.now()});
      tx.oncomplete = () => { req.result.close(); resolve(); };
    };
  }), ids);
  await page.reload();
}

const progress = (page: Page) => page.getByTestId('review-progress');

test('first visit explains how to unlock cards', async ({page}) => {
  await page.goto('today/');
  await expect(page.getByText('Open a module in Learn to unlock its cards.')).toBeVisible();
});

test('full session: reveal with Space, grade with keys, progress survives reload', async ({page}) => {
  await openModules(page, ['sd-flashcards']);
  await expect(progress(page)).toHaveText('1 / 15');
  const answer = page.getByTestId('review-answer');
  await expect(answer).toBeHidden();
  await page.keyboard.press('Space');
  await expect(answer).toBeVisible();
  await expect(answer).toBeFocused();
  await expect(page.getByRole('button', {name: /^Good, next in /})).toBeVisible();
  await page.keyboard.press('3');
  await expect(progress(page)).toHaveText(/^2 \/ \d+$/);
  await page.reload();
  await expect(progress(page)).toHaveText('1 / 14'); // one new card already introduced today
});

test('focus stays in the review after each answer', async ({page}) => {
  await openModules(page, ['sd-flashcards']);
  const inMain = () => page.evaluate(() => !!document.activeElement?.closest('main'));
  await expect(progress(page)).toHaveText('1 / 15');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('review-answer')).toBeVisible();
  await page.keyboard.press('3');
  await expect(progress(page)).toHaveText(/^2 \/ \d+$/);
  expect(await inMain()).toBe(true);
  await page.getByRole('button', {name: /^Show answer/}).click();
  await page.getByRole('button', {name: /^Good, next in /}).click();
  await expect(progress(page)).toHaveText(/^3 \/ \d+$/);
  expect(await inMain()).toBe(true);
});

test('quiz items are answered in the queue', async ({page}) => {
  await openModules(page, ['sd-sql-vs-nosql']);
  await page.getByRole('radio').first().check();
  await page.getByRole('button', {name: 'Check answer'}).click();
  await expect(page.getByText(/^(Correct\.|Not quite)/)).toBeVisible();
  await page.getByRole('button', {name: 'Next'}).click();
  await expect(progress(page)).toHaveText(/^2 \/ \d+$/);
});

test('explains when storage is unavailable', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', {get: () => undefined}));
  await page.goto('today/');
  await expect(page.getByText(/Progress can't be saved in this browser/)).toBeVisible();
  await page.goto('learn/system-design/caching/');
  await expect(page.locator('h1')).toHaveText(/Caching/);
});

for (const scheme of ['light', 'dark'] as const) {
  for (const [device, viewport] of Object.entries({phone: {width: 375, height: 812}, desktop: {width: 1280, height: 800}})) {
    test.describe(`${device} ${scheme}`, () => {
      test.use({viewport, colorScheme: scheme});
      test('no WCAG 2.1 AA violations, question and revealed', async ({page}) => {
        await openModules(page, ['sd-flashcards']);
        await expect(progress(page)).toBeVisible();
        const scan = async () => (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze())
          .violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`);
        expect(await scan()).toEqual([]);
        await page.getByRole('button', {name: /^Show answer/}).click();
        await expect(page.getByTestId('review-answer')).toBeVisible();
        // the reveal fades in; measure contrast once it has finished
        await page.waitForFunction(() => document.getAnimations().every((a) => a.playState === 'finished'));
        expect(await scan()).toEqual([]);
        const nav = page.getByRole('navigation', {name: 'App'});
        if (device === 'phone') {
          await expect(nav).toBeVisible();
          const heights = await nav.getByRole('link').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
          expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
          await expect(nav.getByRole('link', {name: 'Today'})).toHaveAttribute('aria-current', 'page');
          // the fixed nav must not cover the footer when scrolled to the bottom
          const link = page.locator('.footer a').first();
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          expect(await link.evaluate((a) => {
            // a wrapped link has one box per line; every line must be on top
            return [...a.getClientRects()].every((r) => a.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)));
          })).toBe(true);
        } else await expect(nav).toBeHidden();
      });
    });
  }
}

const dueTwoSum = {id: 'two-sum', status: 'solved', ladderStep: 1, nextResolveAt: Date.now() - 60e3};
const body = (page: Page) => page.locator('main');

test('a due re-solve shows title and difficulty, never the pattern, and opens the workspace', async ({page}) => {
  await page.goto('today/');
  await expect(body(page)).toContainText('Open a module');
  await seedProblems(page, [dueTwoSum]);
  await page.reload();
  await expect(progress(page)).toHaveText('1 / 1');
  await expect(page.getByText('Re-solve · Two Sum · easy')).toBeVisible();
  await expect(page.getByTestId('queue-summary')).toHaveText('0 cards · 1 re-solve');
  await expect(body(page)).not.toContainText('Arrays & Hashing');
  await expect(page.getByRole('link', {name: 'Open workspace'})).toHaveAttribute('href', /\/dsa\/problems\/two-sum\/$/);
  expect(await page.evaluate(() => document.title)).not.toContain('Arrays');
});

test('Later moves the re-solve to the end of the queue', async ({page}) => {
  await openModules(page, ['sd-flashcards']);
  await seedProblems(page, [dueTwoSum]);
  await page.reload();
  await expect(page.getByTestId('queue-summary')).toHaveText('15 cards · 1 re-solve');
  const resolve = page.getByText('Re-solve · Two Sum · easy');
  // grading a new card Good can requeue it (learning step), so walk until the re-solve shows
  const walkTo = async () => {
    const show = page.getByRole('button', {name: /^Show answer/});
    for (let i = 0; i < 60; i++) {
      await expect(resolve.or(show)).toBeVisible();
      if (await resolve.isVisible()) break;
      await show.click();
      await page.getByRole('button', {name: /^Good, next in /}).click();
    }
    await expect(resolve).toBeVisible();
  };
  const posOf = async () => Number(/^(\d+) \//.exec(await progress(page).innerText())![1]);
  await walkTo();
  const first = await posOf();
  await page.getByRole('button', {name: 'Later'}).click();
  await expect(resolve).toBeHidden();
  await walkTo();
  expect(await posOf()).toBeGreaterThan(first); // it came back after the cards that followed it
});

test('empty states count a due re-solve', async ({page}) => {
  await page.goto('today/');
  await expect(body(page)).toContainText('Open a module');
  await seedProblems(page, [dueTwoSum]);
  await page.reload();
  await expect(page.getByText('Open a module in Learn to unlock its cards.')).toBeHidden();
  await page.getByRole('button', {name: 'Later'}).click();
  await page.getByRole('button', {name: 'Later'}).click();
  await expect(page.getByText('Done for today — 0 reviewed · 1 re-solve.')).toBeVisible();
  // a text link is marked by more than its colour
  await expect(page.getByRole('link', {name: 'Back to Learn'})).toHaveCSS('text-decoration-line', 'underline');
  expect(await page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(true); // Later's button is gone; focus isn't
});

test.describe('touch', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
  test('Show answer label is centred once the key hint hides', async ({page}) => {
    await openModules(page, ['sd-flashcards']);
    const off = await page.getByRole('button', {name: /^Show answer/}).evaluate((b) => {
      const r = document.createRange();
      r.selectNodeContents(b.firstChild!); // the label text
      const t = r.getBoundingClientRect(), box = b.getBoundingClientRect();
      return Math.abs((t.left + t.right) / 2 - (box.left + box.right) / 2);
    });
    expect(off).toBeLessThan(1);
  });
});

test('two due re-solves and no cards are both queued', async ({page}) => {
  await page.goto('today/');
  await expect(body(page)).toContainText('Open a module');
  await seedProblems(page, [dueTwoSum, {...dueTwoSum, id: 'valid-anagram'}]);
  await page.reload();
  await expect(progress(page)).toHaveText('1 / 2');
  await expect(page.getByTestId('queue-summary')).toHaveText('0 cards · 2 re-solves');
});
