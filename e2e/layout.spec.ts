import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { differingPixels, expectPreloaderGone, intersects, type Box } from './helpers';

const LEGACY_PAGE = readFileSync(join(import.meta.dirname, 'fixtures/legacy-origin.html'), 'utf8');

test('no page scrolls sideways', async ({ page }) => {
  for (const path of ['/origin', '/origin/info', '/archive', '/about', '/styleguide', '/nope']) {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeAttached();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('the rail never covers the Origin lockup, in either orientation', async ({ page }) => {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('No viewport');
  await page.goto('/origin');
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

test('Origin lockup matches the legacy Georgia lockup, cropped to the mark', async ({ page }) => {
  await page.setContent(LEGACY_PAGE);
  await page.evaluate(() => document.fonts.ready);
  const legacyLockup = page.getByRole('img', { name: 'HaunGo.net' });
  await expect(legacyLockup).toBeVisible();
  const legacy = await legacyLockup.screenshot({ animations: 'disabled' });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/origin');
  const lockup = page.getByRole('img', { name: 'HaunGo.net' });
  await expect(lockup).toBeVisible();
  await expect(lockup).toHaveAttribute('data-settled', 'true');
  await expectPreloaderGone(page);
  const port = await lockup.screenshot({ animations: 'disabled' });

  const share = await differingPixels(page, legacy, port);
  test
    .info()
    .annotations.push({ type: 'differing pixels', description: `${String(share * 100)}%` });
  // Paths vs live Georgia text differ by rasterization/hinting, not by layout.
  expect(share).toBeLessThan(0.08);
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
    await page.goto('/origin/info');
    const dialog = page.getByRole('dialog', { name: 'Origin' });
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
