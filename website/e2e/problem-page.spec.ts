import {test, expect, type Page, type Locator} from '@playwright/test';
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
  await page.getByRole('button', {name: 'Show hint 3 of 3'}).press('Enter');
  await expect(page.getByText('Use a HashMap')).toBeVisible();
  await expect(page.getByRole('button', {name: /Show hint/})).toHaveCount(0);
  // the button is gone; focus goes to the hint it revealed, not <body>
  expect(await page.evaluate(() => (document.activeElement === document.body ? 'BODY' : document.activeElement?.textContent))).toContain('Use a HashMap');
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
  await bar.getByRole('button', {name: 'Solved', exact: true}).click({force: true}); // aria-disabled only: the click must be ignored
  await page.waitForTimeout(300);
  expect((await problemRecord(page, 'two-sum'))?.attempts ?? []).toHaveLength(0);
  release();
  await expect(page.getByRole('textbox', {name: 'Code editor'})).toBeVisible();
  for (const name of ['Solved', "Couldn't solve"]) await expect(bar.getByRole('button', {name, exact: true})).toBeEnabled();
});

test('the outcome buttons keep keyboard focus once pressed', async ({page}) => {
  await page.goto('learn/dsa/problems/koko-eating-bananas/');
  const bar = page.getByTestId('problem-bar');
  const solved = bar.getByRole('button', {name: 'Solved', exact: true});
  await expect(solved).toBeEnabled();
  await solved.focus();
  await page.keyboard.press('Enter');
  await expect(bar).toContainText('Solved — re-solve tomorrow');
  await expect(solved).toBeDisabled();
  await expect(solved).toBeFocused();
  await page.keyboard.press('Enter'); // pressing again records nothing
  await page.keyboard.press('Shift+Tab');
  await expect(bar.getByRole('button', {name: "Couldn't solve"})).toBeFocused();
  await page.keyboard.press('Enter');
  expect((await problemRecord(page, 'koko-eating-bananas'))!.attempts).toHaveLength(1);
});

test('pane headings stay below the page title', async ({page}) => {
  await page.setViewportSize({width: 1280, height: 800});
  await page.goto(URL);
  const size = (el: Locator) => el.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  const title = await size(page.getByTestId('problem-bar').locator('h1'));
  const pane = page.getByRole('tabpanel', {name: 'Problem'});
  for (const h of await pane.locator('h2, h3').all()) expect(await size(h)).toBeLessThan(title);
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
    page.on('response', (r) => { if (r.url().endsWith('.js')) r.text().then((t) => scripts.push(t), () => {}); }); // a body is gone once its page navigates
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

const API = 'https://wandbox.org/api/compile.json';
const CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS'};
const mockRun = (page: Page) => page.route(API, (route) => route.request().method() === 'OPTIONS'
  ? route.fulfill({status: 204, headers: CORS})
  : route.fulfill({status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({program_output: '[0, 1]\n[1, 2]\n', status: '0'})}));
const axeViolations = async (page: Page) => (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze())
  .violations.map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`);
const views = (page: Page) => page.getByRole('tablist', {name: 'Problem, code and result'});
const button = (page: Page, name: string) => page.getByRole('button', {name, exact: true});

async function hidePatterns(page: Page) {
  const toggle = page.getByRole('switch', {name: 'Hide patterns'});
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true'); // flips only after the write
}

test.describe('phone', () => {
  test.use({viewport: {width: 390, height: 844}});

  test('phone tabs and pinned actions', async ({page}) => {
    await mockRun(page);
    await page.goto(URL);
    await expect(views(page).getByRole('tab')).toHaveText(['Problem', 'Code', 'Result']);
    await expect(page.getByRole('tablist', {name: 'Problem sections'})).toHaveCount(0);
    for (const name of ['Hints · 0 of 3', 'Approach and solution', 'Notes']) await expect(page.getByRole('heading', {level: 2, name}).first()).toBeVisible();
    // usable without ever opening Code or scrolling to the editor
    for (const name of ['Run', 'Solved', "Couldn't solve"]) {
      await expect(button(page, name)).toBeEnabled();
      await expect(button(page, name)).toBeInViewport({ratio: 1});
      expect((await button(page, name).boundingBox())!.height, name).toBeGreaterThanOrEqual(44);
    }
    await expect(page.getByRole('textbox', {name: 'Code editor'})).toBeHidden();
    await views(page).getByRole('tab', {name: 'Code'}).click();
    await expect(page.getByRole('textbox', {name: 'Code editor'})).toBeVisible();
    await expect(page.getByTestId('output')).toBeHidden();
    await views(page).getByRole('tab', {name: 'Problem'}).click();
    await button(page, 'Run').click();
    await expect(views(page).getByRole('tab', {name: 'Result'})).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('run-summary')).toContainText('2 of 2 pass');
    await expect(page.getByRole('textbox', {name: 'Code editor'})).toBeHidden();
    await expect(page.getByRole('status').filter({hasText: '2 of 2 examples pass.'})).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await button(page, 'Solved').click();
    await expect(page.getByText('Solved — re-solve tomorrow')).toBeInViewport();
  });

  test('stacked sections have one heading each, with room before the next', async ({page}) => {
    await page.goto(URL);
    const h2 = (name: RegExp | string) => page.getByRole('heading', {level: 2, name, exact: true});
    await expect(h2('Approach and solution')).toBeVisible();
    await expect(h2(/^Hints/)).toHaveCount(1);
    // the content's own "## Solution", inside the collapsed solution
    await expect(page.getByRole('heading', {level: 2, name: /^Solution/, includeHidden: true})).toHaveCount(1);
    await expect(page.locator('#hints')).toBeHidden();
    const [hint, next] = await Promise.all([button(page, 'Show hint 1 of 3').boundingBox(), h2('Approach and solution').boundingBox()]);
    expect(next!.y - (hint!.y + hint!.height)).toBeGreaterThanOrEqual(16);
    // the hidden heading still takes a link to its section
    await page.evaluate(() => { location.hash = 'hints'; });
    await expect(h2(/^Hints/)).toBeInViewport({ratio: 1});
  });

  test('Mod+Enter from the editor leaves focus on the results', async ({page}) => {
    await mockRun(page);
    await page.goto(URL);
    await views(page).getByRole('tab', {name: 'Code'}).click();
    await page.getByRole('textbox', {name: 'Code editor'}).click();
    await page.keyboard.press('ControlOrMeta+Enter');
    await expect(views(page).getByRole('tab', {name: 'Result'})).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('region', {name: 'Output'})).toBeFocused();
  });

  for (const width of [390, 320]) {
    test(`during a run Stop stays clear of Run and the bar keeps one row at ${width}px`, async ({page}) => {
      await page.setViewportSize({width, height: 844});
      await page.route(API, () => {}); // never answers
      await page.goto(URL);
      await expect(button(page, 'Run')).toBeEnabled();
      const bar = page.getByTestId('actions');
      const names = ['Run', 'Solved', "Couldn't solve"];
      const before = await Promise.all(names.map(async (n) => (await button(page, n).boundingBox())!));
      const height = (await bar.boundingBox())!.height;
      expect(new Set(before.map((b) => b.y)).size).toBe(1);
      await button(page, 'Run').click();
      const running = button(page, 'Running…');
      await expect(running).toBeDisabled();
      const [run, stop] = [(await running.boundingBox())!, (await button(page, 'Stop').boundingBox())!];
      expect(Math.abs(run.x - before[0].x)).toBeLessThan(8);
      expect(run.y).toBe(before[0].y);
      expect((await bar.boundingBox())!.height).toBe(height);
      expect(stop.y + stop.height).toBeLessThanOrEqual(before[0].y); // above the row, under no earlier target
      expect(stop.height).toBeGreaterThanOrEqual(44);
      for (const n of ['Solved', "Couldn't solve"]) expect((await button(page, n).boundingBox())!.y).toBe(before[0].y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await button(page, 'Stop').click();
      await expect(button(page, 'Run')).toBeEnabled();
    });
  }

  test('a deep link selects Problem and scrolls to the heading', async ({page}) => {
    await page.goto(`${URL}#approach`);
    await expect(page.locator('#approach')).toBeInViewport();
    await views(page).getByRole('tab', {name: 'Code'}).click();
    await expect(page.locator('#approach')).toBeHidden();
    await page.evaluate(() => { location.hash = 'examples'; });
    await expect(views(page).getByRole('tab', {name: 'Problem'})).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#examples')).toBeInViewport();
  });

  for (const width of [390, 820]) {
    test(`at ${width}px the solution stays collapsed until it is opened`, async ({page}) => {
      await page.setViewportSize({width, height: 844});
      await page.goto(URL);
      const reveal = page.getByText('Show approach and solution');
      await expect(reveal).toBeVisible();
      for (const id of ['#approach', '#solution']) await expect(page.locator(id)).toBeHidden();
      await reveal.click();
      for (const id of ['#approach', '#solution']) await expect(page.locator(id)).toBeVisible();
    });

    test(`at ${width}px a #approach link opens the solution and scrolls to the heading`, async ({page}) => {
      await page.setViewportSize({width, height: 844});
      await page.goto(`${URL}#approach`);
      await expect(page.locator('details', {hasText: 'Show approach and solution'})).toHaveAttribute('open', '');
      await expect(page.locator('#approach')).toBeInViewport();
    });
  }

  test('hidden mode keeps the stacked hints and solution locked', async ({page}) => {
    await page.goto('practice/');
    await hidePatterns(page);
    await page.goto(URL);
    await expect(page.getByText('Guess the pattern to unlock hints')).toBeVisible();
    await expect(page.getByText('Guess the pattern to unlock the approach and solution')).toBeVisible();
    await expect(page.locator('#approach')).toHaveCount(0);
    await expect(page.getByText('Show approach and solution')).toHaveCount(0);
  });

  test('rotating to desktop and back keeps the editor and notes mounted', async ({page}) => {
    await page.goto(URL);
    const notes = page.getByRole('textbox', {name: 'Notes'});
    await notes.fill('keep me');
    await views(page).getByRole('tab', {name: 'Code'}).click();
    const editor = page.getByRole('textbox', {name: 'Code editor'});
    await editor.fill('// mine');
    await page.setViewportSize({width: 1200, height: 800});
    await expect(editor).toHaveText('// mine');
    await expect(button(page, 'Run')).toHaveCount(1);
    await page.getByRole('tab', {name: 'Notes'}).click();
    await expect(notes).toHaveValue('keep me');
    await page.setViewportSize({width: 390, height: 844});
    await expect(editor).toHaveText('// mine');
    await expect(button(page, 'Run')).toHaveCount(1);
  });

  test('no-starter phone page has only Problem', async ({page}) => {
    await page.goto('learn/dsa/problems/koko-eating-bananas/');
    await expect(page.getByRole('heading', {level: 2, name: 'Approach and solution'})).toBeVisible();
    await expect(page.getByRole('tablist', {name: /Problem/})).toHaveCount(0);
    await expect(page.getByRole('region', {name: 'Starter code'})).toContainText('No starter code yet');
    await expect(button(page, 'Run')).toHaveCount(0);
    for (const name of ['Solved', "Couldn't solve"]) await expect(button(page, name)).toBeInViewport({ratio: 1});
    await button(page, 'Solved').click();
    await expect(page.getByText('Solved — re-solve tomorrow')).toBeInViewport();
    expect(await axeViolations(page)).toEqual([]);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test.describe(scheme, () => {
      test.use({colorScheme: scheme});
      test('the phone layout passes axe on all three tabs', async ({page}) => {
        await mockRun(page);
        await page.goto(URL);
        await expect(button(page, 'Run')).toBeEnabled();
        expect(await axeViolations(page)).toEqual([]);
        await views(page).getByRole('tab', {name: 'Code'}).click();
        await expect(page.getByRole('textbox', {name: 'Code editor'})).toBeVisible();
        expect(await axeViolations(page)).toEqual([]);
        await button(page, 'Run').click();
        await expect(page.getByTestId('run-summary')).toBeVisible();
        expect(await axeViolations(page)).toEqual([]);
      });
    });
  }
});

test.describe('1024x768 hidden mode', () => {
  test.use({viewport: {width: 1024, height: 768}});
  test('Check moves focus to the verdict once the guess is in', async ({page}) => {
    await page.goto('practice/');
    await hidePatterns(page);
    await page.goto(URL);
    await page.getByLabel('Which pattern fits?').selectOption({label: 'Two Pointers'});
    await button(page, 'Check').press('Enter');
    await expect(page.getByText("Not quite — it's Arrays & Hashing")).toBeFocused();
  });

  test('the pattern guess uses the header controls', async ({page}) => {
    await page.goto('practice/');
    await hidePatterns(page);
    await page.goto(URL);
    const height = (el: Locator) => el.evaluate((e) => Math.round(e.getBoundingClientRect().height));
    const solved = await height(button(page, 'Solved'));
    expect(await height(page.getByLabel('Which pattern fits?'))).toBe(solved);
    expect(await height(button(page, 'Check'))).toBe(solved);
  });

  test('Run, the result summary and Solved fit with the guess row in the header', async ({page}) => {
    await mockRun(page);
    await page.goto('practice/');
    await hidePatterns(page);
    await page.goto(URL);
    await expect(page.getByLabel('Which pattern fits?')).toBeVisible();
    await button(page, 'Run').click();
    await expect(page.getByTestId('run-summary')).toContainText('2 of 2 pass');
    for (const el of [button(page, 'Run'), page.getByTestId('run-summary'), button(page, 'Solved')]) await expect(el).toBeInViewport({ratio: 1});
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});
