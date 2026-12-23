// Renders static/img/logo.svg to the PWA icons (run once after changing the logo, commit the PNGs):
//   node scripts/make-icons.mjs
import {readFileSync} from 'node:fs';
import {chromium} from '@playwright/test';

const svg = readFileSync(new URL('../static/img/logo.svg', import.meta.url), 'utf8');
const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const ICONS = [
  {file: 'icon-192.png', size: 192, pad: 0},
  {file: 'icon-512.png', size: 512, pad: 0},
  {file: 'icon-maskable-512.png', size: 512, pad: 0.2}, // maskable: keep the logo inside the 80% safe zone
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const {file, size, pad} of ICONS) {
  await page.setViewportSize({width: size, height: size});
  await page.setContent(`<body style="margin:0;display:grid;place-items:center;width:${size}px;height:${size}px;background:${pad ? '#0969da' : 'transparent'}">
    <img src="${src}" style="width:${size * (1 - 2 * pad)}px;height:${size * (1 - 2 * pad)}px"></body>`);
  await page.locator('img').evaluate((img) => img.decode());
  await page.screenshot({path: new URL(`../static/img/${file}`, import.meta.url).pathname, omitBackground: !pad});
  console.log(`static/img/${file}`);
}
await browser.close();
