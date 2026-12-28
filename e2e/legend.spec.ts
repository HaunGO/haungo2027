import { expect, test } from '@playwright/test';

test('007 shows the legend title, looping valley and still crystals', async ({ page }) => {
  await page.goto('/007');
  await expect(page.getByRole('img', { name: 'The Legend of HaunGo.net' })).toBeVisible();
  const video = page.locator('video');
  await expect(video).toHaveCount(1);
  await expect(video).toHaveJSProperty('muted', true);
  await expect(video).toHaveJSProperty('loop', true);
  await expect(video).toHaveJSProperty('autoplay', true);
  await expect(page.locator('img[data-crystal]')).toHaveCount(3);
  await expect(page.getByRole('button', { name: /tile|crystal/i })).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'A closed treasure chest' })).toHaveCount(0);
});
