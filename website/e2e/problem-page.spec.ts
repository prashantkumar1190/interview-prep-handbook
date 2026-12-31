import {test, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const URL = 'learn/dsa/problems/two-sum/';

test('header shows title, difficulty and pattern as text', async ({page}) => {
  await page.goto(URL);
  const h = page.getByTestId('problem-header');
  await expect(h).toContainText('Easy');
  await expect(h).toContainText('Arrays & Hashing');
  await expect(page.getByRole('heading', {level: 1, name: 'Two Sum'})).toBeVisible();
  await expect(page.getByRole('button', {name: /practice|today/i})).toHaveCount(0); // no module header
});

test('hints are revealed one at a time', async ({page}) => {
  await page.goto(URL);
  await expect(page.getByText('Try a brute-force')).toHaveCount(0);
  await page.getByRole('button', {name: 'Show hint 1 of 3'}).click();
  await expect(page.getByText('Try a brute-force')).toBeVisible();
  await expect(page.getByText('Can you trade space')).toHaveCount(0);
  await page.getByRole('button', {name: 'Show hint 2 of 3'}).click();
  await page.getByRole('button', {name: 'Show hint 3 of 3'}).click();
  await expect(page.getByText('Use a HashMap')).toBeVisible();
  await expect(page.getByRole('button', {name: /Show hint/})).toHaveCount(0);
});

test('solution is collapsed until revealed, and keeps its language tabs', async ({page}) => {
  await page.goto(URL);
  const solution = page.locator('details', {hasText: 'Show approach and solution'});
  await expect(solution.getByText('O(n) time, O(n) space.')).toBeHidden();
  await page.getByText('Show approach and solution').click();
  await expect(solution.getByText('O(n) time, O(n) space.')).toBeVisible();
  await expect(solution.getByRole('tab', {name: 'Python'})).toBeVisible();
  await expect(solution.getByRole('tab', {name: 'Java'})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Starter code'})).toHaveCount(0);
});

test('the workspace has its own heading, in the TOC; pages without a starter get none', async ({page}) => {
  await page.goto(URL);
  await expect(page.getByRole('heading', {level: 2, name: 'Workspace'})).toBeVisible();
  await expect(page.locator('.table-of-contents').getByRole('link', {name: 'Workspace'})).toHaveCount(1);
  await page.goto('learn/dsa/problems/median-of-two-sorted-arrays/');
  await expect(page.getByRole('heading', {name: 'Workspace'})).toHaveCount(0);
});

test('problems are not in the sidebar; the category links to its README', async ({page}) => {
  await page.goto('learn/dsa/problems/overview/');
  const side = page.locator('.theme-doc-sidebar-container');
  await expect(side.locator('a[href$="/dsa/problems/overview/"]')).toBeVisible();
  await expect(side.locator('a[href$="/dsa/problems/two-sum/"]')).toHaveCount(0);
  await expect(side.locator('a[href$="/dsa/problems/3sum/"]')).toHaveCount(0);
  expect(await page.locator('a[href$="/dsa/problems/two-sum/"]').count()).toBeGreaterThan(0); // the README links them, outside the sidebar
});

test('problem sets link to problem pages', async ({page}) => {
  await page.goto('learn/dsa/problem-sets/arrays-hashing/');
  await page.getByRole('link', {name: 'Two Sum', exact: true}).first().click();
  await expect(page).toHaveURL(/\/dsa\/problems\/two-sum\/$/);
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(scheme, () => {
    test.use({colorScheme: scheme});
    test('problem page passes axe with hints and solution open', async ({page}) => {
      await page.goto(URL);
      await page.getByRole('button', {name: 'Show hint 1 of 3'}).click();
      await page.getByText('Show approach and solution').click();
      const v = (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;
      expect(v.map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`)).toEqual([]);
    });
  });
}
