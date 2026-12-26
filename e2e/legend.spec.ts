import { expect, test } from '@playwright/test';

test.describe('007 The Legend of HaunGo.net', () => {
  test.use({ reducedMotion: 'reduce' });

  test('aligns the three tiles from the keyboard and reveals the chest', async ({ page }) => {
    await page.goto('/007');
    await expect(page.getByRole('img', { name: 'The Legend of HaunGo.net' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'A closed treasure chest' })).toHaveCount(0);

    for (const name of ['Top tile', 'Left tile', 'Right tile']) {
      const tile = page.getByRole('button', { name: new RegExp(`^${name}`) });
      await tile.focus();
      for (let step = 0; step < 14; step += 1) {
        const label = await tile.getAttribute('aria-label');
        if (label?.includes('aligned')) break;
        await page.keyboard.press('Enter');
      }
      await expect(tile).toHaveAttribute('aria-label', `${name}, aligned.`);
    }

    await expect(page.getByRole('img', { name: 'A closed treasure chest' })).toBeVisible();
    await expect(page.locator('[data-legend-status]')).toHaveText(
      'The three tiles are aligned. A treasure chest appears.',
    );

    await page.getByRole('button', { name: 'Replay' }).click();
    await expect(page.getByRole('img', { name: 'A closed treasure chest' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Top tile/ })).toHaveAttribute(
      'aria-label',
      'Top tile, still. Activate to start the puzzle.',
    );
  });
});
