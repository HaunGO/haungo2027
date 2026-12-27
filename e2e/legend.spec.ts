import { expect, test } from '@playwright/test';

test('007 shows the legend title, looping valley and still gold tiles', async ({ page }) => {
  await page.goto('/007');
  await expect(page.getByRole('img', { name: 'The Legend of HaunGo.net' })).toBeVisible();
  const video = page.locator('video');
  await expect(video).toHaveCount(1);
  await expect(video).toHaveJSProperty('muted', true);
  await expect(video).toHaveJSProperty('loop', true);
  await expect(video).toHaveJSProperty('autoplay', true);
  await expect(page.locator('img[src*="tile"]')).toHaveCount(3);
  await expect(page.getByRole('button', { name: /tile|crystal/i })).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'A closed treasure chest' })).toHaveCount(0);
});
