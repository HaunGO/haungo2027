import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from '@playwright/test';

/** Writes each experiment's 1200×630 archive thumbnail. Run with `npm run previews`. */
const experimentsDir = join(import.meta.dirname, '../src/experiments');

const slugs = readdirSync(experimentsDir, { withFileTypes: true })
  .filter(
    (entry) =>
      entry.isDirectory() &&
      !entry.name.startsWith('_') &&
      existsSync(join(experimentsDir, entry.name, 'meta.ts')),
  )
  .map((entry) => entry.name);

for (const slug of slugs) {
  test(`capture the ${slug} preview`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/${slug}`);
    await page.locator('#hg-stage').waitFor();
    await page.addStyleTag({ content: '.hg-rail { display: none !important; }' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: join(experimentsDir, slug, 'preview.jpg'),
      type: 'jpeg',
      quality: 82,
    });
  });
}
