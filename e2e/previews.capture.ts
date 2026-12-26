import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, type Page } from '@playwright/test';

/** Writes each experiment's archive thumbnails. Run with `npm run previews`. */
const experimentsDir = join(import.meta.dirname, '../src/experiments');

const slugs = readdirSync(experimentsDir, { withFileTypes: true })
  .filter(
    (entry) =>
      entry.isDirectory() &&
      !entry.name.startsWith('_') &&
      entry.name !== 'origin' &&
      existsSync(join(experimentsDir, entry.name, 'meta.ts')),
  )
  .map((entry) => entry.name);

async function writeSmallPreview(page: Page, sourcePath: string, destPath: string): Promise<void> {
  const dataUrl = `data:image/jpeg;base64,${readFileSync(sourcePath).toString('base64')}`;
  await page.setViewportSize({ width: 640, height: 336 });
  await page.setContent(
    `<img src="${dataUrl}" width="640" height="336" alt="" style="display:block;width:640px;height:336px">`,
  );
  await page.locator('img').screenshot({
    path: destPath,
    type: 'jpeg',
    quality: 82,
  });
}

for (const slug of slugs) {
  test(`capture the ${slug} preview`, async ({ page }) => {
    const folder = join(experimentsDir, slug);
    const previewPath = join(folder, 'preview.jpg');
    const smallPath = join(folder, 'preview-sm.jpg');
    const authored = existsSync(join(folder, 'preview.authored'));

    if (!authored) {
      await page.setViewportSize({ width: 1200, height: 630 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/${slug}`);
      await page.locator('#hg-stage').waitFor();
      await page.addStyleTag({ content: '.hg-rail { display: none !important; }' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: previewPath,
        type: 'jpeg',
        quality: 82,
      });
    }

    if (!existsSync(previewPath)) {
      throw new Error(`${slug}: preview.jpg is missing`);
    }
    await writeSmallPreview(page, previewPath, smallPath);
  });
}
