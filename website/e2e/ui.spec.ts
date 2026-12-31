import {test, expect} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const css = (file: string) => fs.readFileSync(path.resolve(__dirname, '../src', file), 'utf8');

// No page uses Tabs yet, so the real stylesheet is applied to the markup Tabs renders.
// shortcut: hand-written markup, move onto a real page once one uses Tabs.
test('tab labels keep their width and the tab list scrolls on a narrow screen', async ({page}) => {
  await page.setViewportSize({width: 320, height: 640});
  const tabs = ['Problem', 'Hints · 1 of 3', 'Solution', 'My notes', 'Follow-ups']
    .map((label) => `<button type="button" role="tab">${label}</button>`).join('');
  await page.setContent(`<style>${css('css/tokens.css')}${css('components/ui/ui.module.css')}</style>
    <div role="tablist" class="tablist">${tabs}</div>`);
  const list = await page.getByRole('tablist').evaluate((el) => ({scroll: el.scrollWidth, client: el.clientWidth}));
  expect(list.scroll).toBeGreaterThan(list.client);
  const squashed = await page.getByRole('tab').evaluateAll((els) =>
    els.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent));
  expect(squashed).toEqual([]);
});
