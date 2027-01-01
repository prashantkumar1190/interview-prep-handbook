import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const header = (page: Page) => page.getByTestId('module-header');
const storedIds = (page: Page, prefix: string) => page.evaluate((p) => new Promise<string[]>((resolve) => {
  const req = indexedDB.open('prep-handbook');
  req.onsuccess = () => {
    const get = req.result.transaction('cards').objectStore('cards').getAllKeys();
    get.onsuccess = () => { req.result.close(); resolve((get.result as string[]).filter((k) => k.startsWith(p))); };
  };
}), prefix);

test('visiting a module unlocks its cards for Today', async ({page}) => {
  await page.goto('today/');
  await expect(page.getByText('Open a module in Learn to unlock its cards.')).toBeVisible();
  await page.goto('learn/system-design/flashcards/');
  await expect(header(page)).toContainText('Not started');
  await page.goto('today/');
  await expect(page.getByTestId('review-progress')).toHaveText('1 / 15');
});

test('pretest: three cards, then the offer disappears', async ({page}) => {
  await page.goto('learn/system-design/caching/');
  const start = page.getByRole('button', {name: 'Take the 3-question pretest'});
  await expect(start).toBeVisible();
  await start.click();
  await expect(page.getByText(/wrong answers are expected/)).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', {name: /^Show answer/}).click();
    await page.getByRole('button', {name: /^Good, next in/}).click();
  }
  await expect(page.getByText(/Pretest done/)).toBeVisible();
  expect(await storedIds(page, 'sd-caching#')).toHaveLength(3);
  await page.reload();
  await expect(header(page)).toBeVisible();
  await expect(start).toHaveCount(0);
});

test('explain it in your own words persists', async ({page}) => {
  await page.goto('learn/system-design/caching/');
  const box = page.getByLabel('Explain it in your own words');
  await box.fill('A cache keeps hot data in memory.');
  await expect(page.getByText('Saved')).toBeVisible();
  await page.reload();
  await expect(box).toHaveValue('A cache keeps hot data in memory.');
});

test('mastery meter reflects recall, not reading', async ({page}) => {
  await page.goto('learn/system-design/flashcards/');
  await expect(header(page).getByRole('meter')).toHaveAttribute('aria-valuetext', 'Not started, 0%');
  await page.goto('today/');
  await expect(page.getByTestId('review-progress')).toHaveText('1 / 15'); // visiting the page unlocked its cards
  await page.keyboard.press('Space');
  await page.keyboard.press('3');
  await expect(page.getByTestId('review-progress')).toHaveText(/^2 \//);
  await page.goto('learn/system-design/flashcards/');
  await expect(header(page).getByRole('meter')).toHaveAttribute('aria-valuetext', /^Learning, \d+%$/);
  await expect(header(page)).toContainText('Learning');
});

test('modules without cards invite contributions', async ({page}) => {
  await page.goto('learn/system-design/observability/');
  const link = header(page).getByRole('link', {name: /No practice cards yet — contribute/});
  await expect(link).toHaveAttribute('href', /^https:\/\/github\.com\/.*observability\.md$/);
  await expect(page.getByLabel('Explain it in your own words')).toHaveCount(0);
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(scheme, () => {
    test.use({colorScheme: scheme});
    test('module header and open pretest pass axe', async ({page}) => {
      await page.goto('learn/system-design/caching/');
      await page.getByRole('button', {name: 'Take the 3-question pretest'}).click();
      await expect(page.getByRole('button', {name: /^Show answer/})).toBeVisible();
      const v = (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;
      expect(v.map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`)).toEqual([]);
    });
  });
}

test('practice header does not re-render the article after load', async ({page}) => {
  await page.addInitScript(() => {
    new MutationObserver(() => {
      const w = window as unknown as {__first?: Element | null};
      w.__first ??= document.querySelector('.theme-doc-markdown');
    }).observe(document, {childList: true, subtree: true});
  });
  await page.goto('learn/system-design/caching/');
  await expect(header(page).getByRole('meter')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as {__first?: Element}).__first === document.querySelector('.theme-doc-markdown'))).toBe(true);
});

test('an unfinished pretest only offers the questions not yet answered', async ({page}) => {
  await page.goto('learn/system-design/caching/');
  await page.getByRole('button', {name: 'Take the 3-question pretest'}).click();
  await page.getByRole('button', {name: /^Show answer/}).click();
  await page.getByRole('button', {name: /^Good, next in /}).click();
  await expect(page.getByText('2 / 3')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', {name: 'Take the 2-question pretest'})).toBeVisible();
});

test('a revisit moves lastOpenedAt but not readAt or updatedAt', async ({page}) => {
  // undefined until the app has created the database and stored the visit
  const stored = () => page.evaluate(() => new Promise<{readAt: number; updatedAt: number; lastOpenedAt: number} | undefined>((resolve) => {
    const req = indexedDB.open('prep-handbook');
    req.onupgradeneeded = () => req.transaction!.abort(); // never create the database ahead of the app
    req.onerror = () => resolve(undefined);
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('modules')) { db.close(); resolve(undefined); return; }
      const get = db.transaction('modules').objectStore('modules').get('sd-caching');
      get.onsuccess = () => { db.close(); resolve(get.result); };
    };
  }));
  await page.goto('learn/system-design/caching/');
  await expect.poll(async () => (await stored())?.lastOpenedAt).toBeDefined();
  const first = (await stored())!;
  await page.reload();
  await expect.poll(async () => (await stored())?.lastOpenedAt).toBeGreaterThan(first.lastOpenedAt);
  const second = (await stored())!;
  expect([second.readAt, second.updatedAt]).toEqual([first.readAt, first.updatedAt]);
});

test('phone: "Check answer" is a 44 px target', async ({page}) => {
  await page.setViewportSize({width: 360, height: 740});
  await page.goto('learn/system-design/caching/');
  const check = page.getByRole('button', {name: 'Check answer'}).first();
  await check.scrollIntoViewIfNeeded();
  expect((await check.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
