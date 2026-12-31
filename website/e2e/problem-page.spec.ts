import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const URL = 'learn/dsa/problems/two-sum/';

const tab = (page: Page, name: RegExp | string) => page.getByRole('tablist', {name: 'Problem'}).getByRole('tab', {name});
const problemRecord = (page: Page, id: string) => page.evaluate((key) => new Promise<{attempts: {outcome: string}[]} | null>((resolve) => {
  const req = indexedDB.open('prep-handbook');
  req.onsuccess = () => {
    const g = req.result.transaction('problems').objectStore('problems').get(key);
    g.onsuccess = () => { req.result.close(); resolve(g.result ?? null); };
  };
}), id);

test('header shows breadcrumb, title, difficulty and the re-solve track as text', async ({page}) => {
  await page.goto(URL);
  const h = page.getByTestId('problem-bar');
  await expect(h).toContainText('Easy');
  await expect(h).toContainText('Practice / Arrays & Hashing /');
  await expect(h.getByRole('link', {name: 'Practice'})).toHaveAttribute('href', /\/practice\/$/);
  await expect(h).toContainText('back tomorrow if solved');
  await expect(h.getByRole('heading', {level: 1, name: 'Two Sum'})).toBeVisible();
  await expect(page.getByRole('button', {name: /practice|today/i})).toHaveCount(0); // no module header
});

test('hints are revealed one at a time', async ({page}) => {
  await page.goto(URL);
  await tab(page, 'Hints').click();
  await expect(page.getByText('Try a brute-force')).toHaveCount(0);
  await page.getByRole('button', {name: 'Show hint 1 of 3'}).click();
  await expect(page.getByText('Try a brute-force')).toBeVisible();
  await expect(page.getByText('Can you trade space')).toHaveCount(0);
  await page.getByRole('button', {name: 'Show hint 2 of 3'}).click();
  await page.getByRole('button', {name: 'Show hint 3 of 3'}).click();
  await expect(page.getByText('Use a HashMap')).toBeVisible();
  await expect(page.getByRole('button', {name: /Show hint/})).toHaveCount(0);
});

test('the solution is in its own tab, and keeps its language tabs', async ({page}) => {
  await page.goto(URL);
  const solution = page.getByRole('tabpanel', {name: 'Solution'});
  await expect(solution).toBeHidden();
  await expect(page.getByText('O(n) time, O(n) space.')).toBeHidden();
  await tab(page, 'Solution').click();
  await expect(solution.getByText('O(n) time, O(n) space.')).toBeVisible();
  await expect(solution.getByRole('tab', {name: 'Python'})).toBeVisible();
  await expect(solution.getByRole('tab', {name: 'Java'})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Starter code'})).toHaveCount(0);
  await expect(page.getByRole('heading', {name: 'Workspace'})).toHaveCount(0);
});

test('a problem without hints has no Hints tab', async ({page}) => {
  await page.goto('learn/dsa/problems/koko-eating-bananas/');
  await expect(page.getByRole('tablist', {name: 'Problem'}).getByRole('tab')).toHaveText(['Problem', 'Solution', 'Notes']);
});

test.describe('desktop', () => {
  test.use({viewport: {width: 1440, height: 900}});

  test('workbench layout', async ({page}) => {
    await page.goto(URL);
    await expect(page.getByRole('tablist', {name: 'Problem'})).toBeVisible();
    await expect(page.locator('.table-of-contents')).toHaveCount(0);
    const [tabs, code] = await Promise.all([page.getByRole('tablist', {name: 'Problem'}).boundingBox(), page.getByTestId('problem-workspace').boundingBox()]);
    expect(code!.x).toBeGreaterThanOrEqual(tabs!.x + tabs!.width - 1); // side by side
    for (const b of [tabs!, code!]) expect(b.y).toBeLessThan(900); // above the fold
    // the workbench fills the viewport below the top bar, and the page itself has not scrolled
    const wb = await page.getByTestId('workbench').boundingBox();
    expect(Math.round(wb!.y + wb!.height)).toBe(900);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('hash opens the tab holding the heading', async ({page}) => {
    await page.goto(`${URL}#approach`);
    await expect(tab(page, 'Solution')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#approach')).toBeInViewport();
    await page.evaluate(() => { location.hash = 'examples'; });
    await expect(tab(page, 'Problem')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#examples')).toBeInViewport();
    await expect(page.getByTestId('problem-bar')).toBeInViewport(); // the header is not scrolled away
  });
});

test('a malformed hash is ignored', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${URL}#100%`);
  await expect(page.getByTestId('problem-bar')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(tab(page, 'Problem')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', {name: 'Problem'})).toContainText('integer array');
  expect(errors).toEqual([]);
});

test('header outcome waits for the editor on a page with a starter', async ({page}) => {
  let release!: () => void;
  const held = new Promise<void>((r) => { release = r; });
  await page.route('**/data/problems/two-sum.json', async (route) => { await held; await route.continue(); });
  await page.goto(URL);
  const bar = page.getByTestId('problem-bar');
  await expect(tab(page, 'Problem')).toBeVisible();
  await page.waitForTimeout(500); // hydrated, the record read, the problem JSON still held
  for (const name of ['Solved', "Couldn't solve"]) await expect(bar.getByRole('button', {name, exact: true})).toBeDisabled();
  release();
  await expect(page.getByRole('textbox', {name: 'Code editor'})).toBeVisible();
  for (const name of ['Solved', "Couldn't solve"]) await expect(bar.getByRole('button', {name, exact: true})).toBeEnabled();
});

test('tabs are keyboard operable', async ({page}) => {
  await page.goto(URL);
  await tab(page, 'Problem').focus();
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'Hints')).toBeFocused();
  await expect(tab(page, 'Hints')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', {name: 'Show hint 1 of 3'})).toBeVisible();
  await page.keyboard.press('End');
  await expect(tab(page, 'Notes')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(tab(page, 'Problem')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', {name: 'Problem'})).toContainText('integer array');
});

test('Solved in the header records an attempt', async ({page}) => {
  let progress = 0;
  await page.exposeFunction('onProgress', () => progress++);
  await page.addInitScript(() => window.addEventListener('prep:progress', () => (window as any).onProgress()));
  await page.goto('learn/dsa/problems/koko-eating-bananas/');
  const bar = page.getByTestId('problem-bar');
  await bar.getByRole('button', {name: 'Solved', exact: true}).click();
  await expect(bar).toContainText('Solved — re-solve tomorrow');
  await expect(bar.getByRole('button', {name: 'Solved', exact: true})).toBeDisabled();
  await expect(bar).toContainText('back in 7 days if solved'); // the track follows the record
  expect((await problemRecord(page, 'koko-eating-bananas'))!.attempts).toMatchObject([{outcome: 'solved'}]);
  await expect.poll(() => progress).toBe(1); // the top bar counts refresh
});

test('Practice, not Learn, is the active top bar item', async ({page}) => {
  await page.goto(URL);
  const nav = page.locator('.navbar__inner');
  await expect(nav.getByRole('link', {name: 'Practice'})).toHaveClass(/navbar__link--active/);
  await expect(nav.getByRole('link', {name: 'Learn'})).not.toHaveClass(/navbar__link--active/);
  await page.goto('learn/system-design/caching/');
  await expect(nav.getByRole('link', {name: 'Learn'})).toHaveClass(/navbar__link--active/);
  await expect(nav.getByRole('link', {name: 'Practice'})).not.toHaveClass(/navbar__link--active/);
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
    test('problem page passes axe on the hints and solution tabs', async ({page}) => {
      await page.goto(URL);
      await tab(page, 'Hints').click();
      await page.getByRole('button', {name: 'Show hint 1 of 3'}).click();
      const axe = async () => (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations
        .map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`);
      expect(await axe()).toEqual([]);
      await tab(page, 'Solution').click();
      expect(await axe()).toEqual([]);
    });
  });
}

test.describe('no starter', () => {
  test.use({viewport: {width: 1280, height: 800}});
  test('no-starter problem is a complete workbench', async ({page}) => {
    const scripts: string[] = [];
    page.on('response', async (r) => { if (r.url().endsWith('.js')) scripts.push(await r.text()); });
    await page.goto('learn/dsa/problems/koko-eating-bananas/');
    const note = page.getByTestId('no-starter');
    await expect(note).toBeInViewport();
    await expect(note).toContainText('No starter code yet — contribute');
    await expect(note.getByRole('link', {name: 'contribute'})).toHaveAttribute('href', /koko-eating-bananas\.md$/);
    await expect(note).toContainText('Work it out on paper or in your own editor, then mark it solved.');
    await expect(page.getByRole('tablist', {name: 'Problem'}).getByRole('tab')).toHaveText(['Problem', 'Solution', 'Notes']);
    // the statement gets the room: the note column is the narrow one
    const [left, right] = await Promise.all([page.getByRole('tablist', {name: 'Problem'}).boundingBox(), note.boundingBox()]);
    expect(left!.width).toBeGreaterThan(right!.width);
    const bar = page.getByTestId('problem-bar');
    await bar.getByRole('button', {name: 'Solved', exact: true}).click();
    await expect(bar).toContainText('Solved — re-solve tomorrow');
    expect((await problemRecord(page, 'koko-eating-bananas'))!.attempts).toMatchObject([{outcome: 'solved'}]);
    await page.waitForLoadState('networkidle');
    expect(scripts.some((s) => s.includes('cm-scroller')), 'CodeMirror loaded').toBe(false);
  });
});

test('notes autosave and survive reload', async ({page}) => {
  await page.goto('learn/dsa/problems/koko-eating-bananas/');
  await tab(page, 'Notes').click();
  const notes = page.getByRole('textbox', {name: 'Notes'});
  await expect(notes).toBeEditable();
  await notes.fill('binary search on the answer');
  await expect(page.getByRole('tabpanel', {name: 'Notes'})).toContainText('Saved');
  await page.reload();
  await tab(page, 'Notes').click();
  await expect(notes).toHaveValue('binary search on the answer');
  expect(await page.evaluate(() => new Promise((resolve) => {
    const req = indexedDB.open('prep-handbook');
    req.onsuccess = () => {
      const g = req.result.transaction('problems').objectStore('problems').get('koko-eating-bananas');
      g.onsuccess = () => { req.result.close(); resolve(g.result?.notes); };
    };
  }))).toBe('binary search on the answer');
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`no starter ${scheme}`, () => {
    test.use({colorScheme: scheme, viewport: {width: 1280, height: 800}});
    test('the no-starter pane and notes pass axe', async ({page}) => {
      await page.goto('learn/dsa/problems/koko-eating-bananas/');
      await tab(page, 'Notes').click();
      await expect(page.getByRole('textbox', {name: 'Notes'})).toBeEditable();
      const v = (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;
      expect(v.map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`)).toEqual([]);
    });
  });
}
