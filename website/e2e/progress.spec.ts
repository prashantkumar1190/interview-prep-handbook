import {readFileSync, writeFileSync} from 'node:fs';
import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {seedProblems} from './seedProblems';

const sd = (page: Page) => page.getByRole('region', {name: 'System Design'});
const trackMeter = (page: Page) => sd(page).getByRole('meter').first();

async function gradeTwo(page: Page) {
  await page.goto('learn/system-design/flashcards/'); // the visit unlocks its cards
  await expect(page.getByTestId('module-header').getByRole('meter')).toBeVisible();
  await page.goto('today/');
  const progress = page.getByTestId('review-progress');
  await expect(progress).toHaveText('1 / 15');
  for (const next of ['2', '3']) {
    await expect(page.getByTestId('review-answer')).toBeHidden();
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', {name: /^Good, next in /})).toBeVisible();
    await page.keyboard.press('3');
    await expect(progress).toHaveText(new RegExp(`^${next} /`));
  }
}

test('mastery by track reflects graded cards', async ({page}) => {
  await page.goto('progress/');
  await expect(trackMeter(page)).toHaveAttribute('aria-valuetext', 'Not started, 0%');
  await expect(page.getByText(/^\d+ modules have no practice cards yet\.$/).first()).toBeVisible();
  await gradeTwo(page);
  await page.goto('progress/');
  await expect(trackMeter(page)).toHaveAttribute('aria-valuetext', /^Learning, \d+%$/);
  await expect(sd(page).getByRole('link', {name: 'System Design Flashcards'})).toBeVisible();
});

test('export, then import into a fresh browser restores progress', async ({page, browser}, info) => {
  await gradeTwo(page);
  await page.goto('progress/');
  const valuetext = await trackMeter(page).getAttribute('aria-valuetext');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: 'Export progress'}).click()]);
  expect(download.suggestedFilename()).toMatch(/^prep-handbook-progress-\d{4}-\d{2}-\d{2}\.json$/);
  const file = info.outputPath('export.json');
  await download.saveAs(file);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  expect(data.app).toBe('prep-handbook');
  expect(data.cards).toHaveLength(2);

  const fresh = await (await browser.newContext({baseURL: info.project.use.baseURL})).newPage();
  await fresh.goto('progress/');
  await expect(trackMeter(fresh)).toHaveAttribute('aria-valuetext', 'Not started, 0%');
  await fresh.getByLabel('Import a progress file').setInputFiles(file);
  // 2 cards + 2 review logs + 1 opened module
  await expect(fresh.getByRole('status')).toHaveText('Imported: 5 added, 0 updated.');
  await expect(trackMeter(fresh)).toHaveAttribute('aria-valuetext', valuetext!);
});

test('importing an invalid file shows an error and changes nothing', async ({page}, info) => {
  await page.goto('progress/');
  const bad = info.outputPath('bad.json');
  writeFileSync(bad, '{}');
  await page.getByLabel('Import a progress file').setInputFiles(bad);
  await expect(page.getByRole('status')).toHaveText(/^This is not a valid progress file/);
  await expect(trackMeter(page)).toHaveAttribute('aria-valuetext', 'Not started, 0%');
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(scheme, () => {
    test.use({colorScheme: scheme});
    test('progress page passes axe', async ({page}) => {
      await page.goto('progress/');
      await expect(trackMeter(page)).toBeVisible();
      const v = (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;
      expect(v.map((x) => `${x.id}: ${x.nodes[0]?.target.join(' ')}`)).toEqual([]);
    });
  });
}

test('each meter names what it measures, once', async ({page}) => {
  await page.goto('progress/');
  await expect(page.getByRole('meter', {name: 'System Design mastery'})).toBeVisible();
  await sd(page).getByText(/^Not started \(\d+\)$/).click();
  await expect(page.getByRole('meter', {name: 'System Design Flashcards mastery'})).toBeVisible();
  // the visible "Not started · 0%" repeats the meter's value, so screen readers skip it
  await expect(sd(page).getByText('Not started · 0%').first()).toHaveAttribute('aria-hidden', 'true');
});

test('export and import buttons line up', async ({page}) => {
  await page.goto('progress/');
  await expect(page.getByRole('button', {name: 'Export progress'})).toBeVisible();
  // compare where the label text sits, not just the boxes (a <label> styled as a button can top-align its text)
  const textTop = (name: string) => page.locator('main').evaluate((main, n) => {
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (walker.currentNode.textContent?.trim() === n) {
        const r = document.createRange(); r.selectNodeContents(walker.currentNode);
        return r.getBoundingClientRect().top;
      }
    }
    throw new Error(`text not found: ${n}`);
  }, name);
  expect(Math.abs((await textTop('Export progress')) - (await textTop('Import a progress file')))).toBeLessThan(1);
});

test('problems section: solved count, due, guess accuracy by pattern, and export', async ({page}, info) => {
  await page.goto('progress/');
  const section = page.getByRole('region', {name: 'Problems'});
  await expect(section).toContainText('0 of 140 solved · 0 due');
  await expect(section).not.toContainText('right'); // no guesses yet
  const g = (guess: string, correct: boolean) => ({ts: Date.now(), guess, correct});
  await seedProblems(page, [
    {id: 'two-sum', status: 'solved', ladderStep: 1, nextResolveAt: Date.now() - 1e3, patternGuesses: [g('arrays-hashing', true), g('stack', false)]},
    {id: 'contains-duplicate', status: 'mastered', ladderStep: 3, patternGuesses: [g('arrays-hashing', true)]},
    {id: 'valid-anagram', status: 'solved', ladderStep: 2, nextResolveAt: Date.now() + 5 * 864e5},
    {id: 'longest-consecutive-sequence', status: 'attempted', ladderStep: 0},
  ]);
  await page.reload();
  await expect(section).toContainText('3 of 140 solved · 1 due');
  await expect(section).toContainText('Arrays & Hashing: 2 of 3 right');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: 'Export progress'}).click()]);
  const file = info.outputPath('problems-export.json');
  await download.saveAs(file);
  expect(JSON.parse(readFileSync(file, 'utf8')).problems.map((p: {id: string}) => p.id).sort())
    .toEqual(['contains-duplicate', 'longest-consecutive-sequence', 'two-sum', 'valid-anagram']);
});

test('problems no longer in the handbook are not counted', async ({page}) => {
  await page.goto('progress/');
  const section = page.getByRole('region', {name: 'Problems'});
  await expect(section).toContainText('0 of 140 solved');
  await seedProblems(page, [
    {id: 'two-sum', status: 'solved', ladderStep: 1, nextResolveAt: Date.now() - 1e3},
    {id: 'removed-problem', status: 'solved', ladderStep: 1, nextResolveAt: Date.now() - 1e3},
  ]);
  await page.reload();
  await expect(section).toContainText('1 of 140 solved · 1 due');
});

test('progress leads with a summary', async ({page}) => {
  await page.goto('progress/');
  const summary = page.getByTestId('progress-summary');
  await expect(summary).toHaveText('Cards: 0 reviewed · 0 modules started · Problems: 0 of 140 solved · 0 due');
  await gradeTwo(page);
  await seedProblems(page, [
    {id: 'two-sum', status: 'solved', ladderStep: 1, nextResolveAt: Date.now() - 1e3},
    {id: 'contains-duplicate', status: 'mastered', ladderStep: 3},
    {id: 'removed-problem', status: 'solved', ladderStep: 1, nextResolveAt: Date.now() - 1e3},
  ]);
  await page.goto('progress/');
  await expect(summary).toHaveText('Cards: 2 reviewed · 1 module started · Problems: 2 of 140 solved · 1 due');
});

test('not-started modules are collapsed', async ({page}) => {
  await page.goto('progress/');
  const toggle = sd(page).getByText(/^Not started \(\d+\)$/);
  const link = sd(page).getByRole('link', {name: 'System Design Flashcards'});
  await expect(toggle).toBeVisible();
  await expect(link).toBeHidden();
  const before = Number(/\d+/.exec(await toggle.innerText())![0]);
  await toggle.click();
  await expect(link).toBeVisible();
  // opening a module moves it out of the disclosure
  await page.goto('learn/system-design/flashcards/');
  await expect(page.getByTestId('module-header').getByRole('meter')).toBeVisible();
  await page.goto('progress/');
  await expect(link).toBeVisible();
  await expect(toggle).toHaveText(`Not started (${before - 1})`);
});
