import {test, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const axe = async (page: import('@playwright/test').Page) =>
  (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations
    .map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`);

test('flashcards are collapsed until opened', async ({page}) => {
  await page.goto('learn/system-design/flashcards/');
  const cards = page.locator('.theme-doc-markdown details');
  await expect(cards).toHaveCount(60);
  expect(await cards.evaluateAll((els) => els.filter((e) => (e as HTMLDetailsElement).open).length)).toBe(0);
  const answer = cards.first().locator('> div');
  await expect(answer).toBeHidden();
  await cards.first().locator('summary').click();
  await expect(answer).toBeVisible();
  await expect(answer).toContainText('read replicas');
  expect(await axe(page)).toEqual([]);
});

test('a quiz checks the picked answer and explains it', async ({page}) => {
  await page.goto('learn/system-design/sql-vs-nosql/');
  const quiz = page.locator('[role=radiogroup]').first().locator('..');
  await expect(page.locator('[role=radiogroup]')).toHaveCount(10);
  await quiz.getByRole('radio').first().check(); // q-db-01 answer is option 1, so option 0 is wrong
  await quiz.getByRole('button', {name: 'Check answer'}).click();
  await expect(quiz.getByText(/^Not quite — the answer is “Graph DB/)).toBeVisible();
  await expect(quiz.getByText(/traverse relationships/)).toBeVisible();
  await expect(quiz.getByRole('radio').first()).toBeDisabled();
  await expect(quiz.getByText('Your answer')).toBeVisible();
  expect(await axe(page)).toEqual([]);
});

test.describe('dark', () => {
  test.use({colorScheme: 'dark'});
  test('answered quiz passes axe in dark mode', async ({page}) => {
    await page.goto('learn/system-design/sql-vs-nosql/');
    const quiz = page.locator('[role=radiogroup]').first().locator('..');
    await quiz.getByRole('radio').nth(1).check();
    await quiz.getByRole('button', {name: 'Check answer'}).click();
    await expect(quiz.getByText('Correct.')).toBeVisible();
    expect(await axe(page)).toEqual([]);
  });
});
