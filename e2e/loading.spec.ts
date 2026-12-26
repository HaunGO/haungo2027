import { expect, test } from '@playwright/test';
import { expectPreloaderGone, readPreloaderRecord, recordPreloader } from './helpers';

const SLOW_MS = 1200;
const MELT_CHUNK = '**/assets/*001*.js';

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test.beforeEach(async ({ page }) => {
  await recordPreloader(page);
});

test('a fast load never shows the preloader', async ({ page }) => {
  await page.goto('/001');
  await expect(page.getByRole('img', { name: 'HaunGo.net' })).toBeVisible();
  await page.waitForTimeout(600);

  const record = await readPreloaderRecord(page);
  expect(record.maxOpacity).toBe(0);
  expect(record.states).toEqual(['boot', 'idle']);
});

test('a slow first load shows the preloader, then fades it out over the world', async ({
  page,
}) => {
  await page.route(MELT_CHUNK, async (route) => {
    await delay(SLOW_MS);
    await route.continue();
  });
  await page.goto('/001');
  await expect(page.getByRole('img', { name: 'HaunGo.net' })).toBeVisible();
  await expectPreloaderGone(page);

  const record = await readPreloaderRecord(page);
  expect(record.maxOpacity).toBeGreaterThan(0.9);
  expect(record.states).toEqual(['boot', 'idle']);
});

test('a slow navigation keeps the current page until the next world is ready', async ({ page }) => {
  await page.goto('/archive');
  await expect(page.getByRole('heading', { level: 1, name: 'Archive' })).toBeVisible();
  await page.route(MELT_CHUNK, async (route) => {
    await delay(SLOW_MS);
    await route.continue();
  });

  await page.getByRole('link', { name: '001 Melt' }).click();
  await expect(page.locator('#hg-preloader')).toHaveAttribute('data-state', 'visible');
  await expect(page).toHaveURL(/\/archive$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Archive' })).toBeVisible();

  await expect(page.getByRole('img', { name: 'HaunGo.net' })).toBeVisible();
  await expect(page).toHaveURL(/\/001$/);
  await expectPreloaderGone(page);
  expect((await readPreloaderRecord(page)).states).toEqual(['boot', 'idle', 'visible', 'idle']);
});

test('a failed chunk reloads once, then offers a retry that recovers', async ({ page }) => {
  let loads = 0;
  page.on('load', () => {
    loads += 1;
  });
  await page.route(MELT_CHUNK, (route) => route.abort());

  await page.goto('/001');

  await expect(page.getByRole('heading', { name: 'This experiment didn’t arrive' })).toBeVisible();
  await expect.poll(() => loads).toBe(2);
  await expectPreloaderGone(page);
  await expect(page.getByRole('link', { name: 'Browse the archive' })).toBeVisible();

  await page.unroute(MELT_CHUNK);
  await page.getByRole('button', { name: 'Retry' }).click();

  await expect(page.getByRole('img', { name: 'HaunGo.net' })).toBeVisible();
});
