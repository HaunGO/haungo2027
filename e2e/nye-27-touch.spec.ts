import { expect, test } from '@playwright/test';
import { intersects, type Box } from './helpers';

test.describe('009 touch', () => {
  test('starts from the cue and scrubs the Sun and Moon', async ({ page }) => {
    await page.goto('/009');
    await expect(page.getByRole('group', { name: /sky clock/i })).toBeVisible();

    await page.locator('[data-role="cue"]').tap();
    await expect(page.locator('[data-role="stage"]')).not.toHaveAttribute(
      'data-awaiting-start',
      'true',
    );

    const when = page.locator('[data-role="when"]');
    const beforeSun = (await when.textContent())?.trim();

    const dial = page.locator('[data-role="dial"]');
    const sun = page.locator('[data-role="sun"]');
    const dialBox = await dial.boundingBox();
    const sunBox = await sun.boundingBox();
    if (!dialBox || !sunBox) throw new Error('No dial boxes');

    await sun.dragTo(dial, {
      sourcePosition: { x: sunBox.width / 2, y: sunBox.height / 2 },
      targetPosition: { x: dialBox.width * 0.86, y: dialBox.height * 0.55 },
      force: true,
    });

    await expect.poll(async () => (await when.textContent())?.trim()).not.toBe(beforeSun);

    const beforeMoon = (await when.textContent())?.trim();
    const moon = page.locator('[data-role="moon"]');
    const moonBox = await moon.boundingBox();
    if (!moonBox) throw new Error('No moon box');

    await moon.dragTo(dial, {
      sourcePosition: { x: moonBox.width / 2, y: moonBox.height / 2 },
      targetPosition: { x: dialBox.width * 0.58, y: dialBox.height * 0.12 },
      force: true,
    });

    await expect.poll(async () => (await when.textContent())?.trim()).not.toBe(beforeMoon);
  });

  test('keeps the cue clear of the dock in landscape', async ({ page }) => {
    const size = page.viewportSize();
    if (!size) throw new Error('No viewport');
    await page.setViewportSize({
      width: Math.max(size.height, size.width),
      height: Math.min(size.height, size.width),
    });
    await page.goto('/009');
    await expect(page.locator('[data-role="cue"]')).toBeVisible();

    const boxes = await page.evaluate(() => {
      const cue = document.querySelector('[data-role="cue"]');
      const dock = document.querySelector('.hg-dock');
      const toBox = (node: Element | null): Box | null => {
        if (!node) return null;
        return node.getBoundingClientRect().toJSON() as Box;
      };
      return { cue: toBox(cue), dock: toBox(dock) };
    });

    if (!boxes.cue || !boxes.dock) throw new Error('Missing cue or dock box');
    expect(intersects(boxes.cue, boxes.dock)).toBe(false);
    expect(boxes.cue.y + boxes.cue.height).toBeLessThanOrEqual(boxes.dock.y - 6);
  });
});
