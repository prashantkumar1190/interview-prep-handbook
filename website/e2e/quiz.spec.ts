import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import type {Manifest, ModuleData} from '../src/core/content-types/types';

const data = <T>(file: string): T => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../build/data', file), 'utf8'));
const topics = () => data<Manifest>('manifest.json').modules.filter((m) => m.quizzes > 0);
const total = () => topics().reduce((n, m) => n + m.quizzes, 0);
const cards = (page: Page) => page.getByTestId('quiz-topics').getByRole('button');
const heading = (page: Page, k: number, n: number) => page.getByRole('heading', {name: `Question ${k} of ${n}`});

async function answer(page: Page, option: number) {
  await page.getByRole('radio').nth(option).check();
  await page.getByRole('button', {name: 'Check answer'}).click();
}

test('hub lists quiz topics', async ({page}) => {
  await page.goto('quiz/');
  await expect(page.locator('main')).toContainText(`${total()} questions across ${topics().length} topics`);
  await expect(cards(page)).toHaveCount(topics().length);
  const first = topics().find((m) => m.id === 'sd-caching')!;
  const card = cards(page).filter({hasText: first.title});
  await expect(card).toContainText('System Design');
  await expect(card).toContainText(`${first.quizzes} questions`);
  await expect(page.locator('main h2')).toHaveText(['System Design', 'AI Engineering']); // track order
  await expect(page.getByRole('navigation', {name: 'Main'}).getByRole('link', {name: 'Quiz'})).toHaveAttribute('aria-current', 'page');
});

test('a topic runs one question at a time and shows a score', async ({page}) => {
  const module = topics().find((m) => m.id === 'sd-apis-services-apis')!;
  const {quizzes} = data<ModuleData>(`modules/${module.id}.json`);
  const n = quizzes.length;
  await page.goto('quiz/');
  await cards(page).filter({hasText: module.title}).click();
  await expect(page).toHaveURL(new RegExp(`\\?topic=${module.id}$`));
  for (const [i, q] of quizzes.entries()) {
    await expect(heading(page, i + 1, n)).toBeFocused();
    await expect(page.getByRole('radiogroup')).toHaveCount(1);
    await expect(page.getByRole('button', {name: 'Next'})).toHaveCount(0);
    await answer(page, i === 0 ? (q.answer + 1) % q.options.length : q.answer); // one wrong
    await page.getByRole('button', {name: 'Next'}).click();
  }
  await expect(page.getByRole('heading', {name: `You got ${n - 1} of ${n}`})).toBeFocused();
  await page.getByRole('button', {name: 'Try again'}).click();
  await expect(heading(page, 1, n)).toBeFocused();
  await expect(page.getByRole('button', {name: 'Check answer'})).toBeDisabled();
  await page.reload();
  await expect(heading(page, 1, n)).toBeVisible();
  await page.goBack();
  await expect(cards(page)).toHaveCount(topics().length);
});

test('start all covers every question, in the same order after a reload', async ({page}) => {
  await page.goto('quiz/');
  await page.getByRole('button', {name: 'Start all'}).click();
  await expect(page).toHaveURL(/\?topic=all$/);
  await expect(heading(page, 1, total())).toBeVisible();
  const first = await page.getByRole('radiogroup').innerText();
  await page.reload();
  await expect(page.getByRole('radiogroup')).toHaveText(first, {useInnerText: true});
});

test('the end screen leads back to the hub; an unknown topic shows it', async ({page}) => {
  await page.goto('quiz/?topic=nope');
  await expect(cards(page)).toHaveCount(topics().length);
  const module = topics().find((m) => m.id === 'sd-apis-services-apis')!;
  await page.goto(`quiz/?topic=${module.id}`);
  for (let i = 0; i < module.quizzes; i++) {
    await answer(page, 0);
    await page.getByRole('button', {name: 'Next'}).click();
  }
  await page.getByRole('link', {name: 'Back to quizzes'}).click();
  await expect(cards(page)).toHaveCount(topics().length);
  await expect(page.getByText(/questions across/)).toBeFocused();
});

test('the quiz hub stores nothing', async ({page}) => {
  await page.goto('quiz/?topic=sd-caching');
  await answer(page, 0);
  await page.getByRole('button', {name: 'Next'}).click();
  await expect(page.getByRole('button', {name: 'Check answer'})).toBeVisible();
  // the top bar's counts create the database; opening it before that would create an empty one
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toContain('prep-handbook');
  const counts = await page.evaluate(() => new Promise<number[]>((resolve) => {
    const req = indexedDB.open('prep-handbook');
    req.onsuccess = () => {
      const tx = req.result.transaction(['reviews', 'cards', 'modules']);
      const all = ['reviews', 'cards', 'modules'].map((s) => tx.objectStore(s).count());
      tx.oncomplete = () => { req.result.close(); resolve(all.map((r) => r.result)); };
    };
  }));
  expect(counts).toEqual([0, 0, 0]);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`axe: hub and session (${colorScheme})`, async ({page}) => {
    await page.emulateMedia({colorScheme});
    const clean = async () => expect((await new AxeBuilder({page}).include('main').analyze()).violations).toEqual([]);
    await page.goto('quiz/');
    await expect(cards(page)).toHaveCount(topics().length);
    await clean();
    await cards(page).first().click();
    await answer(page, 0);
    await clean();
  });
}

test('phone: 44 px targets and no sideways scroll', async ({page}) => {
  await page.setViewportSize({width: 360, height: 740});
  await page.goto('quiz/');
  await expect(cards(page)).toHaveCount(topics().length);
  for (const b of [page.getByRole('button', {name: 'Start all'}), cards(page).first()]) {
    expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole('button', {name: 'Start all'}).click();
  expect((await page.getByRole('button', {name: 'Check answer'}).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await answer(page, 0);
  expect((await page.getByRole('button', {name: 'Next'}).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
