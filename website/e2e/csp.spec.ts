import {test, expect, type Page} from '@playwright/test';

const PAGES = ['', 'learn/system-design/caching/', 'learn/system-design/apis-services/apis/', 'learn/dsa/problems/two-sum/',
  'learn/system-design/sql-vs-nosql/', 'today/', 'practice/', 'progress/', 'quiz/'];

async function watch(page: Page) {
  await page.addInitScript(() => {
    (window as any).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as any).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
}
const violations = (page: Page) => page.evaluate(() => (window as any).__csp as string[]);

for (const url of PAGES) {
  test(`CSP present and not violated: /${url}`, async ({page}) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && /Content Security Policy/i.test(m.text()) && errors.push(m.text()));
    await watch(page);
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('head > meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', /connect-src 'self' https:\/\/wandbox\.org;/);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('a mocked run on a problem page violates nothing', async ({page}) => {
  await watch(page);
  await page.route('https://wandbox.org/api/compile.json', (route) => {
    const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS'};
    if (route.request().method() === 'OPTIONS') return route.fulfill({status: 204, headers: cors});
    return route.fulfill({status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({program_output: 'ok\n', status: '0'})});
  });
  await page.goto('learn/dsa/problems/two-sum/');
  await page.getByTestId('problem-workspace').scrollIntoViewIfNeeded();
  await expect(page.getByRole('textbox', {name: 'Code editor'})).toBeVisible();
  await page.getByRole('button', {name: 'Run', exact: true}).click();
  await expect(page.getByText('ok', {exact: true}).first()).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('the policy is enforced: an injected inline script is blocked and reported', async ({page}) => {
  await watch(page);
  await page.goto('');
  await page.evaluate(() => {
    const s = document.createElement('script');
    s.textContent = 'window.__ran = true';
    document.head.append(s);
  });
  expect(await page.evaluate(() => (window as any).__ran)).toBeUndefined();
  expect(await violations(page)).toEqual([expect.stringContaining('script-src')]);
});
