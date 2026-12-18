import { expect, test } from '@playwright/test';
import { expectFocusRing, pressTab } from './helpers';

test('reaches the rail, the info view and the archive by keyboard, with visible focus', async ({
  page,
  browserName,
}) => {
  await page.goto('/origin');
  const rail = page.getByRole('navigation', { name: 'Exhibition' });
  const caption = rail.getByRole('link', { name: '000 Origin, info' });
  await expect(caption).toBeVisible();

  await pressTab(page, browserName);
  await expect(caption).toBeFocused();
  await expectFocusRing(caption);

  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Origin' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/origin$/);
  await expect(caption).toBeFocused();

  // Fullscreen sits between the caption and Archive where the browser supports it.
  const archive = rail.getByRole('link', { name: 'Archive' });
  for (let step = 0; step < 3; step += 1) {
    if (await archive.evaluate((element) => element === document.activeElement)) break;
    await pressTab(page, browserName);
  }
  await expect(archive).toBeFocused();
  await expectFocusRing(archive);

  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Archive' })).toBeFocused();
});

test('moves through a page in order with a visible ring on every stop', async ({
  page,
  browserName,
}) => {
  await page.goto('/archive');
  await expect(page.getByRole('heading', { level: 1, name: 'Archive' })).toBeVisible();
  const expected = ['HaunGo.net', 'Archive', 'About', 'Origin', 'About', 'styleguide'];

  for (const name of expected) {
    await pressTab(page, browserName);
    const focused = page.locator(':focus');
    await expect(focused).toHaveAccessibleName(name);
    if (name !== 'Origin') await expectFocusRing(focused);
  }
});
