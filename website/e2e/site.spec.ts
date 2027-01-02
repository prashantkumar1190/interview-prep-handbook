import {test, expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import {parse} from 'yaml';

// Pages that cover every UI piece: home, long prose, diagrams, code tabs, wide tables.
const PAGES = {
  home: '',
  prose: 'learn/system-design/caching/',
  diagrams: 'learn/system-design/apis-services/apis/',
  tabs: 'learn/dsa/problems/two-sum/',
  table: 'learn/system-design/sql-vs-nosql/',
};
const PHONE = {width: 375, height: 812};
const DESKTOP = {width: 1280, height: 800};

// Every content page with a ```mermaid block, found from the source so new diagrams are covered automatically.
function mermaidPages(dir = path.resolve(__dirname, '../../content')): string[] {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => {
    const file = path.join(dir, e.name);
    if (e.isDirectory()) return mermaidPages(file);
    if (!e.name.endsWith('.md')) return [];
    const src = fs.readFileSync(file, 'utf8');
    if (!src.includes('```mermaid')) return [];
    return [`learn${parse(src.match(/^---\n([\s\S]*?)\n---/)![1]).slug}/`];
  });
}

// Containers appear on hydration and Mermaid renders after, so wait for the page to go idle first.
async function diagramsSettled(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.docusaurus-mermaid-container')].every((c) => c.querySelector('svg')), null, {timeout: 15_000});
}

test.describe('diagrams', () => {
  for (const url of mermaidPages()) {
    test(`render with a text alternative: ${url}`, async ({page}) => {
      await page.goto(url);
      await diagramsSettled(page);
      await expect(page.locator('.docusaurus-mermaid-container svg').first()).toBeVisible();
      await expect(page.locator('.docusaurus-mermaid-container svg[aria-roledescription="error"]')).toHaveCount(0);
      await expect(page.locator('.docusaurus-mermaid-container svg:not(:has(> title))')).toHaveCount(0);
      // Mermaid 13 prints unsupported tags literally
      expect(await page.locator('.docusaurus-mermaid-container').allInnerTexts()).not.toContainEqual(expect.stringMatching(/<\/?\w+>/));
    });
  }
});

for (const scheme of ['light', 'dark'] as const) {
  for (const [device, viewport] of Object.entries({phone: PHONE, desktop: DESKTOP})) {
    test.describe(`${device} ${scheme}`, () => {
      test.use({viewport, colorScheme: scheme});
      for (const [name, url] of Object.entries(PAGES)) {
        test(`${name}: no WCAG 2.1 AA violations, no sideways scroll, no JS errors`, async ({page}) => {
          const errors: string[] = [];
          page.on('pageerror', (e) => errors.push(e.message));
          await page.goto(url);
          await diagramsSettled(page);
          await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
          const {violations} = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
          expect(errors).toEqual([]);
        });
      }
    });
  }
}

test.describe('type scale', () => {
  test.use({viewport: {width: 1440, height: 900}});
  test('headings step down evenly; body and navigation stay readable', async ({page}) => {
    await page.goto(PAGES.prose);
    const px = (sel: string) => page.locator(sel).first().evaluate((el) => Math.round(parseFloat(getComputedStyle(el).fontSize)));
    expect({
      h1: await px('.theme-doc-markdown h1'), h2: await px('.theme-doc-markdown h2'), h3: await px('.theme-doc-markdown h3'),
      body: await px('.theme-doc-markdown p'), toc: await px('.table-of-contents__link'),
      sidebar: await px('.theme-doc-sidebar-menu .menu__link'), breadcrumb: await px('.breadcrumbs__link'),
    }).toEqual({h1: 36, h2: 24, h3: 20, body: 17, toc: 14, sidebar: 16, breadcrumb: 14});
  });
});

test.describe('phone touch targets', () => {
  test.use({viewport: PHONE});
  test('navigation, tabs and breadcrumbs are at least 44px tall', async ({page}) => {
    await page.goto(PAGES.tabs);
    await page.locator('.navbar__toggle').click();
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.menu__link, .menu__caret, .breadcrumbs__link, .navbar__toggle, [role=tab]')]
        .filter((el) => el.offsetParent && el.getBoundingClientRect().height < 44)
        .map((el) => `${el.className.split(' ')[0]} "${el.textContent?.trim().slice(0, 30)}"`));
    expect(small).toEqual([]);
  });
});

test.describe('code tabs', () => {
  // tabs live in the problem page's Solution tab
  const solution = async (page: Page) => {
    await page.getByRole('tablist', {name: 'Problem'}).getByRole('tab', {name: 'Solution'}).click();
    return page.getByRole('tabpanel', {name: 'Solution'});
  };
  test('default to Python, remember the chosen language across reloads', async ({page}) => {
    await page.goto(PAGES.tabs);
    const selected = (await solution(page)).locator('[role=tab][aria-selected=true]').first();
    await expect(selected).toHaveText('Python');
    await (await solution(page)).locator('[role=tab]', {hasText: 'Java'}).first().click();
    await page.reload();
    await solution(page);
    await expect(selected).toHaveText('Java');
  });

  test('offer a contribute link when the preferred language is missing', async ({page}) => {
    await page.goto(PAGES.tabs);
    await (await solution(page)).locator('[role=tab]', {hasText: 'Java'}).first().click(); // creates the site-suffixed storage key
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith('docusaurus.tab.lang'))!;
      localStorage.setItem(key, 'go');
    });
    await page.reload();
    await expect((await solution(page)).getByText(/Not in Go yet/).first()).toBeVisible();
  });
});

test('reading pages use self-hosted IBM Plex and request nothing from other origins', async ({page, baseURL}) => {
  const origins = new Set<string>();
  page.on('request', (r) => r.url().startsWith('http') && origins.add(new URL(r.url()).origin));
  await page.goto(PAGES.prose);
  await page.waitForLoadState('networkidle');
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/^"IBM Plex Sans"/);
  expect(await page.evaluate(async () => (await document.fonts.load('400 17px "IBM Plex Sans"')).length)).toBeGreaterThan(0);
  expect([...origins]).toEqual([new URL(baseURL!).origin]);
});

test('search finds pages', async ({page}) => {
  await page.goto(PAGES.home);
  await page.getByRole('searchbox').or(page.locator('.navbar__search-input')).first().fill('consistent hashing');
  await expect(page.locator('[role=option], [class*=suggestion] a').first()).toBeVisible({timeout: 10_000});
});
