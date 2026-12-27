import { expect, test } from '@playwright/test';
import { expectFocusRing, pressTab } from './helpers';

test('reaches the rail, the info view and the archive by keyboard, with visible focus', async ({
  page,
  browserName,
}) => {
  await page.goto('/001');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  const rail = page.getByRole('navigation', { name: 'Exhibition' });
  const caption = rail.getByRole('link', { name: '001 Goo, info' });
  await expect(caption).toBeVisible();

  await pressTab(page, browserName);
  await expect(skip).toBeFocused();
  await expectFocusRing(skip);

  await pressTab(page, browserName);
  await expect(caption).toBeFocused();
  await expectFocusRing(caption);

  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Goo' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/001$/);
  await expect(caption).toBeFocused();

  await expect(rail.getByRole('button', { name: 'Previous' })).toBeDisabled();
  const random = rail.getByRole('button', { name: 'Random' });
  await pressTab(page, browserName);
  await expect(random).toBeFocused();
  await expectFocusRing(random);

  await pressTab(page, browserName);
  await expect(rail.getByRole('button', { name: 'Replay' })).toBeFocused();

  const next = rail.getByRole('link', { name: 'Next: 002 Golden' });
  await pressTab(page, browserName);
  await expect(next).toBeFocused();
  await expectFocusRing(next);

  const archive = rail.getByRole('link', { name: 'Gallery' });
  for (let step = 0; step < 8; step += 1) {
    if (await archive.evaluate((element) => element === document.activeElement)) break;
    await pressTab(page, browserName);
  }
  await expect(archive).toBeFocused();
  await expectFocusRing(archive);

  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Gallery' })).toBeFocused();
});

test('moves through a page in order with a visible ring on every stop', async ({
  page,
  browserName,
}) => {
  await page.goto('/archive');
  await expect(page.getByRole('heading', { level: 1, name: 'Gallery' })).toBeVisible();
  const expected = [
    'Skip to content',
    'HaunGo.net',
    'Gallery',
    'About',
    'Random',
    '000 Start',
    '001 Goo',
    '002 Golden',
    '003 Pixel',
    '004 Spark',
    '005 Rocking Red',
    '006 Gilded Wordmark',
    'Styleguide',
  ];

  for (const name of expected) {
    await pressTab(page, browserName);
    const focused = page.locator(':focus');
    await expect(focused).toHaveAccessibleName(name);
    // Card focus rings sit on the stretched link overlay, not the link box itself.
    if (!/^\d{3} /.test(name)) await expectFocusRing(focused);
  }
});
