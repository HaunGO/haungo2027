import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { expectPreloaderGone } from './helpers';

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const path of ['/origin', '/origin/info', '/archive', '/about', '/styleguide', '/nope']) {
  test(`${path} has no WCAG 2.2 AA violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeAttached();
    await expectPreloaderGone(page);
    // Let entrances finish so contrast is measured on settled colors.
    await page.evaluate(() =>
      Promise.all(document.getAnimations().map((animation) => animation.finished)),
    );

    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze();

    expect(
      violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })),
    ).toEqual([]);
  });
}
