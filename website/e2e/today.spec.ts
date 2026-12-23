import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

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
