import {test, expect} from '@playwright/test';

test('practice data is published as static JSON', async ({request}) => {
  const manifest = await (await request.get('data/manifest.json')).json();
  expect(manifest.contentVersion).toBeTruthy();
  expect(manifest.modules.find((m: {id: string}) => m.id === 'sd-flashcards')).toMatchObject({cards: 60, permalink: '/learn/system-design/flashcards/'});
  const mod = await request.get('data/modules/sd-flashcards.json');
  expect(mod.status()).toBe(200);
  const data = await mod.json();
  expect(data.cards).toHaveLength(60);
  expect(data.cards.every((c: {qHtml: string; aHtml: string}) => c.qHtml && c.aHtml)).toBe(true);
});
