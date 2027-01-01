import { expect, test } from '@playwright/test';

test.describe('entry and history', () => {
  test('replaces / with the entry piece, so Back skips it', async ({ page }) => {
    await page.goto('/gallery');
    await page.goto('/');
    await expect(page).toHaveURL(/\/009$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();

    await page.goBack();

    await expect(page).toHaveURL(/\/gallery$/);
  });

  test('pushes history when / is visited from inside the site', async ({ page }) => {
    await page.goto('/gallery');
    await page.getByRole('link', { name: 'HaunGo.net home', exact: true }).click();
    await expect(page).toHaveURL(/\/009$/);

    await page.goBack();

    await expect(page.getByRole('heading', { level: 1, name: 'Gallery' })).toBeVisible();
  });

  test('returns to the entry piece on refresh', async ({ page }) => {
    await page.goto('/001');
    await expect(page.getByRole('heading', { level: 1, name: '001 Goo' })).toBeAttached();
    await page.reload();
    await expect(page).toHaveURL(/\/009$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  });

  test('redirects the legacy /nye-27 slug to /009', async ({ page }) => {
    await page.goto('/nye-27');
    await expect(page).toHaveURL(/\/009$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  });

  test('keeps the entry piece when that piece itself is refreshed', async ({ page }) => {
    await page.goto('/009');
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    await page.reload();
    await expect(page).toHaveURL(/\/009$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  });
});

test.describe('deep links', () => {
  for (const [path, heading, title] of [
    ['/gallery', 'Gallery', 'Gallery · HaunGo.net'],
    ['/archive', 'Archive', 'Archive · HaunGo.net'],
    ['/lab', 'Lab', 'Lab · HaunGo.net'],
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
  test('the live header keeps Archive, Lab and the local nav off the public view', async ({
    page,
  }) => {
    await page.goto('/gallery');
    const site = page.getByRole('navigation', { name: 'Site' });
    await expect(site.getByRole('link', { name: 'Wut?' })).toBeVisible();
    await expect(site.getByRole('link', { name: 'Gallery' })).toHaveCount(0);
    await expect(site.getByRole('link', { name: 'Archive' })).toHaveCount(0);
    await expect(site.getByRole('link', { name: 'Lab' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Local' })).toHaveCount(0);
  });

  test('the Gallery links each published piece and the styleguide', async ({ page }) => {
    await page.goto('/gallery');
    await expect(page.getByRole('link', { name: '007 The Legend of HaunGo.net' })).toBeVisible();
    await expect(page.getByRole('link', { name: '009 2O27 — The Sky Clock' })).toBeVisible();
    await page.getByRole('link', { name: '001 Goo' }).click();
    await expect(page.getByRole('heading', { level: 1, name: '001 Goo' })).toBeAttached();
    await expect(page).toHaveURL(/\/001$/);

    await page.goto('/gallery');
    await page.getByRole('link', { name: 'styleguide' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Styleguide' })).toBeVisible();
  });

  test('the Archive lists every piece and opens the selected card', async ({ page }) => {
    await page.goto('/archive');
    await expect(page.getByRole('link', { name: '007 The Legend of HaunGo.net' })).toBeVisible();
    await expect(page.getByRole('link', { name: '009 2O27 — The Sky Clock' })).toBeVisible();
    await page.getByRole('link', { name: '008 NASA' }).click();
    await expect(page.getByRole('heading', { level: 1, name: '008 NASA' })).toBeAttached();
    await expect(page).toHaveURL(/\/008$/);
  });

  test('the Lab page lists unfinished pieces', async ({ page }) => {
    await page.goto('/lab');
    await expect(page.getByRole('heading', { level: 1, name: 'Lab' })).toBeVisible();
    await expect(page.getByText('Nothing is in the lab yet.')).toBeVisible();
    await expect(page.getByRole('link', { name: '009 2O27 — The Sky Clock' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: '007 The Legend of HaunGo.net' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: '008 NASA' })).toHaveCount(0);
  });

  test('clicking a Gallery still opens that card’s piece', async ({ page }) => {
    await page.goto('/gallery');
    const cards = page.locator('.hg-card');
    const count = await cards.count();
    expect(count).toBeGreaterThan(1);

    for (let index = 0; index < count; index += 1) {
      await page.goto('/gallery');
      const card = cards.nth(index);
      await card.scrollIntoViewIfNeeded();
      const href = await card.getByRole('link').getAttribute('href');
      const box = await card.boundingBox();
      if (!href || !box) throw new Error(`Gallery card ${String(index)} is missing a link or box`);
      await page.mouse.click(box.x + box.width / 2, box.y + 24);
      await expect(page).toHaveURL(new RegExp(`${href}$`));
    }
  });

  test('About links discreetly to brandonhaun.com', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByRole('link', { name: 'brandonhaun.com' })).toHaveAttribute(
      'href',
      'https://brandonhaun.com/',
    );
  });
});
