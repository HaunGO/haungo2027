import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { expectPreloaderGone, intersects, type Box } from './helpers';

const LEGACY_PAGE = readFileSync(join(import.meta.dirname, 'fixtures/legacy-origin.html'), 'utf8');

test('no page scrolls sideways', async ({ page }) => {
  for (const path of ['/001', '/001/info', '/archive', '/about', '/styleguide', '/nope']) {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeAttached();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('the rail never covers the Goo lockup, in either orientation', async ({ page }) => {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('No viewport');
  await page.goto('/001');
  const lockup = page.getByRole('img', { name: 'HaunGo.net' });

  for (const size of [viewport, { width: viewport.height, height: viewport.width }]) {
    await page.setViewportSize(size);
    await expect(lockup).toBeVisible();
    const art = await lockup.boundingBox();
    if (!art) throw new Error('No lockup box');
    const groups = await page
      .locator('.hg-rail-group')
      .evaluateAll((nodes) =>
        nodes.map((node): Box => node.getBoundingClientRect().toJSON() as Box),
      );
    expect(groups.length).toBeGreaterThan(0);
    for (const group of groups) {
      expect(intersects(art, group), `${String(size.width)}×${String(size.height)}`).toBe(false);
    }
  }
});

test('a rail with every control fits a 320px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/styleguide');
  const frames = page.locator('.hg-specimen-frame');
  await expect(frames.first()).toBeVisible();

  const overflow = await frames.evaluateAll((nodes) =>
    nodes.flatMap((frame) => {
      const edge = frame.getBoundingClientRect().right;
      return [...frame.querySelectorAll('.hg-rail-group')].map(
        (group) => group.getBoundingClientRect().right - edge,
      );
    }),
  );
  expect(overflow.length).toBeGreaterThan(0);
  for (const pixels of overflow) expect(pixels).toBeLessThanOrEqual(0);
});

test('the dock keeps its five controls on one row, each big enough for a thumb', async ({
  page,
}) => {
  for (const size of [
    { width: 320, height: 568 },
    { width: 390, height: 760 },
    { width: 760, height: 360 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/002');
    const buttons = page.locator('[data-rail] .hg-dock-button');
    await expect(buttons).toHaveCount(5);
    const boxes = await buttons.evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().toJSON() as Box),
    );
    expect(new Set(boxes.map((box) => Math.round(box.y))).size).toBe(1);
    for (const box of boxes) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    }
  }
});

test('Origin lockup uses the exported SVG viewBox and ten draggable glyphs', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/origin');
  const lockup = page.getByRole('img', { name: 'HaunGo.net' });
  await expect(lockup).toBeVisible();
  await expect(lockup).toHaveAttribute('data-settled', 'true');
  await expectPreloaderGone(page);

  const svg = lockup.locator('svg');
  await expect(svg).toHaveAttribute('viewBox', '0 0 435 183');
  await expect(lockup.locator('.origin-letter')).toHaveCount(10);
  await expect(lockup.locator('#origin-outline-path')).toBeAttached();

  // Georgia HTML fixture kept for manual visual reference; path lockup is authoritative.
  await page.setContent(LEGACY_PAGE);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('img', { name: 'HaunGo.net' })).toBeVisible();
});

test('Origin letters stay in their SVG groups on press, and a click does not snap', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/origin');
  const lockup = page.getByRole('img', { name: 'HaunGo.net' });
  await expect(lockup).toHaveAttribute('data-settled', 'true');

  const h = lockup.locator('[data-letter="H"]');
  const before = await h.evaluate((node) => ({
    parent: node.parentElement?.id,
    transform: getComputedStyle(node).transform,
  }));
  await h.click({ position: { x: 48, y: 72 }, force: true });
  const after = await h.evaluate((node) => ({
    parent: node.parentElement?.id,
    transform: getComputedStyle(node).transform,
  }));

  expect(after.parent).toBe('origin-word');
  expect(after.parent).toBe(before.parent);
  expect(after.transform).toBe(before.transform);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('removes shell motion', async ({ page }) => {
    await page.goto('/001/info');
    const dialog = page.getByRole('dialog', { name: 'Goo' });
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((node) => getComputedStyle(node).animationName)).toBe('none');
    const letter = page.locator('.hg-preloader__letters span').first();
    expect(await letter.evaluate((node) => getComputedStyle(node).animationName)).toBe('none');

    await page.goto('/styleguide');
    const dot = page.locator('.hg-motion-dot');
    expect(await dot.evaluate((node) => getComputedStyle(node).transitionProperty)).toBe('none');
    await expect(page.getByText('Reduced motion is on')).toBeVisible();
  });
});
