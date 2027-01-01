import { expect, test } from '@playwright/test';
import { expectFocusRing, pressTab } from './helpers';

test('reaches the dock, the info view and the Gallery by keyboard, with visible focus', async ({
  page,
  browserName,
}) => {
  await page.goto('/000');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  const rail = page.getByRole('navigation', { name: 'Controls' });
  const caption = rail.getByRole('link', { name: '000 Start, info' });
  await expect(caption).toBeVisible();

  const home = page.getByRole('link', { name: 'HaunGo.net home' });

  await pressTab(page, browserName);
  await expect(skip).toBeFocused();
  await expectFocusRing(skip);

  await pressTab(page, browserName);
  await expect(home).toBeFocused();
  await expectFocusRing(home);

  const site = page.getByRole('navigation', { name: 'Site' });
  await pressTab(page, browserName);
  await expect(site.getByRole('link', { name: 'Wut?' })).toBeFocused();
  await expectFocusRing(site.getByRole('link', { name: 'Wut?' }));

  await pressTab(page, browserName);
  await expect(caption).toBeFocused();
  await expectFocusRing(caption);

  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Start' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/000$/);
  await expect(caption).toBeFocused();

  await expect(rail.getByRole('button', { name: 'Previous' })).toBeDisabled();

  await pressTab(page, browserName);
  await expect(rail.getByRole('button', { name: 'Replay' })).toBeFocused();
  await expectFocusRing(rail.getByRole('button', { name: 'Replay' }));

  const random = rail.getByRole('button', { name: 'Random' });
  await pressTab(page, browserName);
  await expect(random).toBeFocused();
  await expectFocusRing(random);

  const next = rail.getByRole('link', { name: 'Next: 001 Goo' });
  await pressTab(page, browserName);
  await expect(next).toBeFocused();
  await expectFocusRing(next);

  const archive = rail.getByRole('link', { name: 'Gallery' });
  await pressTab(page, browserName);
  await expect(archive).toBeFocused();
  await expectFocusRing(archive);

  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Gallery' })).toBeFocused();
});

test('moves through a page in order with a visible ring on every stop', async ({
  page,
  browserName,
}) => {
  await page.goto('/gallery');
  await expect(page.getByRole('heading', { level: 1, name: 'Gallery' })).toBeVisible();
  const expected = [
    'Skip to content',
    'HaunGo.net home',
    'Wut?',
    'Random',
    '000 Start',
    '001 Goo',
    '002 Golden',
    '003 Pixel',
    '004 Spark',
    '005 Rocking Red',
    '006 Gilded Wordmark',
    '007 The Legend of HaunGo.net',
    '008 NASA',
    '009 2O27 — The Sky Clock',
    'Styleguide',
  ];

  for (const name of expected) {
    await pressTab(page, browserName);
    const focused = page.locator(':focus');
    await expect(focused).toHaveAccessibleName(name);
    await expectFocusRing(focused);
  }
});
