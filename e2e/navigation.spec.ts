import { expect, test } from '@playwright/test';

const publishedPiece = /\/00[0-6]$/;

test.describe('entry and history', () => {
  test('replaces / with a published piece, so Back skips it', async ({ page }) => {
    await page.goto('/archive');
    await page.goto('/');
    await expect(page).toHaveURL(publishedPiece);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();

    await page.goBack();

    await expect(page).toHaveURL(/\/archive$/);
  });

  test('pushes history when / is visited from inside the site', async ({ page }) => {
    await page.goto('/archive');
    await page.getByRole('link', { name: 'HaunGo.net' }).click();
    await expect(page).toHaveURL(publishedPiece);

    await page.goBack();

    await expect(page.getByRole('heading', { level: 1, name: 'Gallery' })).toBeVisible();
  });

  test('opens a different published piece on refresh', async ({ page }) => {
    await page.goto('/001');
    await expect(page.getByRole('heading', { level: 1, name: '001 Goo' })).toBeAttached();
    await page.reload();
    await expect(page).not.toHaveURL(/\/001$/);
    await expect(page).toHaveURL(/\/00[0-6]$/);
    await expect(page).not.toHaveURL(/\/001$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  });
});

test.describe('deep links', () => {
  for (const [path, heading, title] of [
    ['/archive', 'Gallery', 'Gallery · HaunGo.net'],
    ['/about', 'About', 'About · HaunGo.net'],
    ['/styleguide', 'Styleguide', 'Styleguide · HaunGo.net'],
  ] as const) {
    test(`opens ${path} directly`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await expect(page).toHaveTitle(title);
    });
  }

  test('opens the info view directly and closes it to the piece', async ({ page }) => {
    await page.goto('/001/info');
    const dialog = page.getByRole('dialog', { name: 'Goo' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Inspiration' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'HaunGo.net' })).toBeAttached();

    await dialog.getByRole('button', { name: 'Close' }).click();

    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/001$/);
  });

  test('closes the info view with Back after opening it from the rail', async ({ page }) => {
    await page.goto('/001');
    await page.getByRole('link', { name: '001 Goo, info' }).click();
    await expect(page.getByRole('dialog', { name: 'Goo' })).toBeVisible();
    await expect(page).toHaveURL(/\/001\/info$/);

    await page.goBack();

    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page).toHaveURL(/\/001$/);
  });

  for (const path of ['/nope', '/001/nope', '/archive/nope']) {
    test(`shows not found for ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: 'Nothing here' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Browse the Gallery' })).toBeVisible();
    });
  }
});

test.describe('site pages', () => {
  test('the Gallery links each piece and the styleguide', async ({ page }) => {
    await page.goto('/archive');
    await page.getByRole('link', { name: '001 Goo' }).click();
    await expect(page.getByRole('heading', { level: 1, name: '001 Goo' })).toBeAttached();
    await expect(page).toHaveURL(/\/001$/);

    await page.goto('/archive');
    await page.getByRole('link', { name: 'styleguide' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Styleguide' })).toBeVisible();
  });

  test('About links discreetly to brandonhaun.com', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByRole('link', { name: 'brandonhaun.com' })).toHaveAttribute(
      'href',
      'https://brandonhaun.com/',
    );
  });
});
