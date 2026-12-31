import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const URL = 'learn/dsa/problems/two-sum/';
const API = 'https://wandbox.org/api/compile.json';
const CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS'};

/** Every test mocks the runner: CI never calls the real service. */
async function mockRun(page: Page, program_output: string, status = '0') {
  const bodies: string[] = [];
  await page.route(API, (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({status: 204, headers: CORS});
    bodies.push(req.postData() ?? '');
    return route.fulfill({status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({program_output, status})});
  });
  return bodies;
}
const editor = (page: Page) => page.getByRole('textbox', {name: 'Code editor'});
const run = (page: Page) => page.getByRole('button', {name: 'Run', exact: true});
async function open(page: Page) {
  await page.goto(URL);
  await page.getByTestId('problem-workspace').scrollIntoViewIfNeeded(); // the chunk loads when the slot nears the viewport
  await expect(editor(page)).toBeVisible();
}
async function typeDraft(page: Page, text: string) {
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(text);
}

test('runs the starter and checks examples', async ({page}) => {
  const bodies = await mockRun(page, '[0, 1]\n[1, 2]\n');
  await open(page);
  await expect(page.getByText("Code runs on wandbox.org — don't paste secrets.")).toBeVisible();
  await expect(editor(page)).toContainText('class Solution');
  expect(bodies).toHaveLength(0); // nothing is sent before an explicit Run
  await page.keyboard.press('Tab'); // focus is somewhere on the page; make sure the editor has it
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Enter');
  const out = page.getByTestId('output');
  await expect(out).toContainText('[0, 1]');
  await expect(out).toContainText('[1, 2]');
  await expect(page.getByText('Example 1 ✓')).toBeVisible();
  await expect(page.getByText('Example 2 ✓')).toBeVisible();
  await expect(page.getByTestId('run-meta')).toContainText(/\d+ ms/);
  expect(bodies).toHaveLength(1);
  expect(JSON.parse(bodies[0]).codes[0].code).toContain('class Solution');
});

test('a wrong answer shows expected and actual, not just colour', async ({page}) => {
  await mockRun(page, '[0, 1]\n[9, 9]\n');
  await open(page);
  await run(page).click();
  await expect(page.getByText('Example 1 ✓')).toBeVisible();
  const ex2 = page.getByText('Example 2 ✗');
  await expect(ex2).toBeVisible();
  await expect(page.getByTestId('examples')).toContainText('expected [1,2]');
  await expect(page.getByTestId('examples')).toContainText('got [9, 9]');
});

test.describe('runner failure', () => {
  test('keeps the draft and says why', async ({page}) => {
    await page.route(API, (route) => route.request().method() === 'OPTIONS'
      ? route.fulfill({status: 204, headers: CORS})
      : route.fulfill({status: 500, headers: CORS, body: 'boom'}));
    await open(page);
    await typeDraft(page, '// my draft');
    await run(page).click();
    await expect(page.getByRole('alert')).toContainText('returned an error');
    await expect(run(page)).toBeEnabled();
    await expect(editor(page)).toHaveText('// my draft');
  });

  test('offline disables Run', async ({page, context}) => {
    await open(page);
    await context.setOffline(true);
    await expect(run(page)).toBeDisabled();
    await expect(page.getByText('Run needs internet')).toBeVisible();
    await context.setOffline(false);
    await expect(run(page)).toBeEnabled();
  });

  test('a run that hangs stops after 30 s, and Stop cancels', async ({page}) => {
    await page.clock.install();
    await page.route(API, (route) => route.request().method() === 'OPTIONS' ? route.fulfill({status: 204, headers: CORS}) : new Promise(() => {}));
    await open(page);
    await run(page).click();
    await expect(page.getByRole('button', {name: 'Stop'})).toBeVisible();
    await expect(run(page)).toBeDisabled();
    // the wait is visible and announced, not just a greyed-out button
    await expect(page.getByTestId('output')).toContainText('Running on wandbox.org…');
    await expect(page.getByRole('status').filter({hasText: 'Running'})).toHaveCount(1);
    await page.clock.fastForward(31_000);
    await expect(page.getByRole('alert')).toContainText('longer than 30 seconds');
    await expect(run(page)).toBeEnabled();
    await run(page).click();
    await page.getByRole('button', {name: 'Stop'}).click();
    await expect(run(page)).toBeEnabled();
    await expect(page.getByRole('alert')).toHaveCount(0); // stopping is not an error
  });
});

test('drafts survive reload and re-solve starts blank', async ({page}) => {
  await page.clock.install({time: new Date()});
  await open(page);
  await typeDraft(page, '// my draft');
  await expect(page.getByText('Draft saved')).toBeVisible(); // autosave fires 1 s after typing stops
  await page.reload();
  await expect(editor(page)).toHaveText('// my draft');

  await page.getByRole('button', {name: 'Solved', exact: true}).click();
  await expect(page.getByText('Solved — re-solve tomorrow')).toBeVisible();
  await page.clock.fastForward('24:00:00');
  await page.reload();
  await expect(editor(page)).toContainText('class Solution'); // the starter, not the draft
  const prev = page.locator('details', {hasText: 'Your previous solution'});
  await expect(prev).not.toHaveAttribute('open', '');
  // a flex summary loses its disclosure triangle and reads as plain text
  expect(await prev.locator('summary').evaluate((s) => getComputedStyle(s).display)).toBe('list-item');
  await prev.getByText('Your previous solution').click();
  await expect(prev.locator('pre')).toHaveText('// my draft');
});

test("Couldn't solve schedules tomorrow", async ({page}) => {
  await open(page);
  await page.getByRole('button', {name: "Couldn't solve"}).click();
  await expect(page.getByText("Couldn't solve — re-solve tomorrow")).toBeVisible();
});

test('output is text and capped', async ({page}) => {
  let dialog = false;
  page.on('dialog', (d) => { dialog = true; void d.dismiss(); });
  await mockRun(page, `<img src=x onerror=alert(1)>\n${'x'.repeat(1_000_000)}`);
  await open(page);
  await run(page).click();
  await expect(page.getByTestId('output')).toContainText('<img src=x onerror=alert(1)>');
  await expect(page.getByText('(output truncated)')).toBeVisible();
  await expect(page.getByTestId('output').locator('img')).toHaveCount(0);
  expect(dialog).toBe(false);
});

test('keyboard only: Tab reaches the editor, Esc then Tab leaves it', async ({page}) => {
  await open(page);
  await run(page).focus();
  await page.keyboard.press('Tab');
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(editor(page)).not.toBeFocused();
});

for (const scheme of ['light', 'dark'] as const) {
  for (const [device, viewport] of Object.entries({phone: {width: 375, height: 812}, desktop: {width: 1280, height: 800}})) {
    test.describe(`${device} ${scheme}`, () => {
      test.use({viewport, colorScheme: scheme});
      test('workspace passes axe, fits the screen and has 44px targets', async ({page}) => {
        await mockRun(page, '[0, 1]\n[9, 9]\n');
        await open(page);
        await run(page).click();
        await expect(page.getByText('Example 2 ✗')).toBeVisible();
        const v = (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;
        expect(v.map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        // 44px below 997px or on touch; a desktop mouse gets the compact 36px row (the header's outcome buttons)
        for (const name of ['Run', 'Solved', "Couldn't solve"]) {
          const box = await page.getByRole('button', {name, exact: true}).boundingBox();
          expect(box!.height, name).toBeGreaterThanOrEqual(device === 'phone' ? 44 : 36);
        }
        const [ed, out] = await Promise.all([editor(page).boundingBox(), page.getByTestId('output').boundingBox()]);
        if (device === 'desktop') expect(out!.x).toBeGreaterThan(ed!.x + ed!.width - 2); // beside
        else expect(out!.y).toBeGreaterThan(ed!.y + ed!.height - 2); // stacked
      });
    });
  }
}

test.describe('fix round 1', () => {
  test('save messages still show after Solved', async ({page}) => {
    await open(page);
    await page.getByRole('button', {name: 'Solved', exact: true}).click();
    await expect(page.getByText('Solved — re-solve tomorrow')).toBeVisible();
    await typeDraft(page, '// again');
    await expect(page.getByText('Draft saved')).toBeVisible();
  });

  test('Solved before the autosave fires keeps the attempt and the starter', async ({page}) => {
    await open(page);
    await typeDraft(page, '// quick');
    await page.getByRole('button', {name: 'Solved', exact: true}).click();
    await expect(page.getByText('Solved — re-solve tomorrow')).toBeVisible();
    await page.waitForTimeout(1500);
    await page.reload();
    await expect(editor(page)).toContainText('class Solution');
    const prev = page.locator('details', {hasText: 'Your previous solution'});
    await prev.getByText('Your previous solution').click();
    await expect(prev.locator('pre')).toHaveText('// quick');
    await page.getByRole('button', {name: 'Solved', exact: true}).click();
    await expect(page.getByText('Solved — re-solve in 7 days')).toBeVisible(); // the first attempt's ladder step survived
  });

  test('switching language keeps each language\'s draft', async ({page}) => {
    await page.route('**/data/problems/two-sum.json', async (route) => {
      const j = await (await route.fetch()).json();
      j.starters.python = '# py starter';
      await route.fulfill({json: j});
    });
    await open(page); // two starters: Python is listed first, so it is the default
    await typeDraft(page, '# p');
    expect(await page.getByLabel('Language').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
    await page.getByLabel('Language').selectOption('java');
    await expect(editor(page)).toContainText('class Solution');
    await typeDraft(page, '// j');
    await page.getByLabel('Language').selectOption('python');
    await expect(editor(page)).toHaveText('# p');
    await page.getByLabel('Language').selectOption('java');
    await expect(editor(page)).toHaveText('// j');
    await page.reload(); // Java is now the reader's language
    await page.getByTestId('problem-workspace').scrollIntoViewIfNeeded();
    await expect(editor(page)).toHaveText('// j');
    await page.getByLabel('Language').selectOption('python');
    await expect(editor(page)).toHaveText('# p');
  });

  test('leaving within a second still saves the draft', async ({page}) => {
    await open(page);
    await typeDraft(page, '// leaving');
    await page.locator('.navbar__brand').click(); // client-side navigation unmounts the workspace
    await expect(page).not.toHaveURL(/two-sum/);
    await page.goBack();
    await page.getByTestId('problem-workspace').scrollIntoViewIfNeeded();
    await expect(editor(page)).toHaveText('// leaving');
  });

  test('a second tab typing does not wipe the first tab\'s attempt', async ({page, context}) => {
    await open(page);
    const b = await context.newPage();
    await open(b);
    await typeDraft(page, '// from A');
    await page.getByRole('button', {name: 'Solved', exact: true}).click();
    await expect(page.getByText('Solved — re-solve tomorrow')).toBeVisible();
    await typeDraft(b, '// from B');
    await expect(b.getByText('Draft saved')).toBeVisible();
    await page.reload();
    await expect(editor(page)).toHaveText('// from B');
    const prev = page.locator('details', {hasText: 'Your previous solution'});
    await prev.getByText('Your previous solution').click();
    await expect(prev.locator('pre')).toHaveText('// from A');
  });
});

const problemRecord = (page: Page, id: string) => page.evaluate((key) => new Promise<{attempts: {lang: string; outcome: string; code?: string}[]} | null>((resolve) => {
  const req = indexedDB.open('prep-handbook');
  req.onsuccess = () => {
    const g = req.result.transaction('problems').objectStore('problems').get(key);
    g.onsuccess = () => { req.result.close(); resolve(g.result ?? null); };
  };
}), id);

test.describe('final fixes', () => {
  test('a problem with no starter can be marked solved, without loading the editor', async ({page}) => {
    const scripts: string[] = [];
    page.on('response', async (r) => { if (r.url().endsWith('.js')) scripts.push(await r.text()); });
    await page.goto('learn/dsa/problems/koko-eating-bananas/');
    await page.getByTestId('problem-workspace').scrollIntoViewIfNeeded();
    await expect(page.getByText('No starter code yet')).toBeVisible();
    await page.getByRole('button', {name: 'Solved', exact: true}).click();
    await expect(page.getByText('Solved — re-solve tomorrow')).toBeVisible();
    await expect(page.getByText('Your previous solution')).toHaveCount(0);
    expect(scripts.some((s) => s.includes('cm-scroller')), 'CodeMirror loaded').toBe(false);
    await page.reload();
    await expect.poll(() => problemRecord(page, 'koko-eating-bananas')).toMatchObject({attempts: [{outcome: 'solved', lang: 'java'}]});
    expect((await problemRecord(page, 'koko-eating-bananas'))!.attempts[0].code).toBeUndefined();
    await page.goto('practice/');
    await expect(page.getByTestId('practice-list').getByRole('listitem').filter({hasText: 'Koko Eating Bananas'})).toContainText('Solved');
    // control: a page with a starter does load CodeMirror, so the check above can fail
    await open(page);
    expect(scripts.some((s) => s.includes('cm-scroller'))).toBe(true);
  });

  test('a double-click on Solved records one attempt, and an untouched starter is not kept as a solution', async ({page}) => {
    await open(page);
    await page.getByRole('button', {name: 'Solved', exact: true}).dblclick();
    await expect(page.getByText('Solved — re-solve tomorrow')).toBeVisible();
    await expect(page.getByRole('button', {name: 'Solved', exact: true})).toBeDisabled();
    await expect(page.getByRole('button', {name: "Couldn't solve"})).toBeDisabled();
    const rec = await problemRecord(page, 'two-sum');
    expect(rec!.attempts).toHaveLength(1);
    expect(rec!.attempts[0].code).toBeUndefined();
    await expect(page.getByText('Your previous solution')).toHaveCount(0);
    await typeDraft(page, '// again'); // typing starts a new attempt
    await expect(page.getByRole('button', {name: 'Solved', exact: true})).toBeEnabled();
  });
});
