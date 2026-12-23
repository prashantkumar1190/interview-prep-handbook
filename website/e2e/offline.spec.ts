import {test, expect} from '@playwright/test';

test.use({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});

test('full review session works offline', async ({page, context, request}) => {
  // online once: opens the module (unlocks its cards) and installs the offline cache
  await page.goto('learn/system-design/flashcards/?offlineMode=true');
  await expect(page.getByTestId('module-header').getByRole('meter')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).some((k) => k.includes('precache'))),
    {timeout: 60_000}).toBe(true);

  await context.setOffline(true);
  await page.goto('today/');
  const progress = page.getByTestId('review-progress');
  await expect(progress).toHaveText('1 / 15');
  for (const next of ['2', '3', '4']) {
    await expect(page.getByTestId('review-answer')).toBeHidden();
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', {name: /^Good, next in /})).toBeVisible();
    await page.keyboard.press('3');
    await expect(progress).toHaveText(new RegExp(`^${next} /`));
  }
  await page.reload();
  await expect(progress).toHaveText('1 / 12'); // 3 new cards already introduced today

  await page.goto('learn/system-design/caching/');
  await expect(page.getByRole('heading', {level: 1, name: 'Caching'})).toBeVisible();
  await context.setOffline(false);

  const manifest = await (await request.get('manifest.json')).json();
  expect(manifest.start_url).toBe('/interview-prep-handbook/today/');
  for (const icon of manifest.icons) expect((await request.get(new URL(icon.src, 'http://127.0.0.1:3300').href)).status()).toBe(200);
});
