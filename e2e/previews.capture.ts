import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, type Page } from '@playwright/test';

/** Writes each piece's collection thumbnails. Run with `npm run previews`. */
const piecesDir = join(import.meta.dirname, '../src/pieces');

const slugs = readdirSync(piecesDir, { withFileTypes: true })
  .filter(
    (entry) =>
      entry.isDirectory() &&
      !entry.name.startsWith('_') &&
      entry.name !== 'origin' &&
      existsSync(join(piecesDir, entry.name, 'meta.ts')),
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

async function stageBox(page: Page) {
  const box = await page.locator('#hg-stage').boundingBox();
  if (!box) throw new Error('The stage is missing');
  return box;
}

async function waitForSettled(page: Page, selector: string, timeout = 20_000): Promise<void> {
  await page.locator(selector).waitFor({ timeout });
}

/** Pose each piece so the still shows the interaction, not the shared rest wordmark. */
async function poseInteraction(page: Page, slug: string): Promise<void> {
  const box = await stageBox(page);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  switch (slug) {
    case '000': {
      await page.locator('[data-live="true"]').waitFor({ timeout: 20_000 });
      await page.mouse.move(box.x + 48, box.y + 48);
      await page.waitForTimeout(500);
      break;
    }
    case '001': {
      await page.locator('[data-live="true"]').waitFor({ timeout: 15_000 });
      await page.waitForTimeout(800);
      await page.mouse.move(cx - 40, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 140, cy + 36, { steps: 16 });
      await page.waitForTimeout(250);
      break;
    }
    case '002': {
      await waitForSettled(page, '[data-settled="true"]');
      await page.mouse.move(cx - 80, cy - 10);
      await page.waitForTimeout(400);
      break;
    }
    case '003': {
      await waitForSettled(page, '[data-settled="true"]');
      await page.mouse.move(cx - 30, cy - 8);
      await page.mouse.down();
      await page.mouse.up();
      await page.waitForTimeout(350);
      break;
    }
    case '004': {
      await page.locator('[data-formation="formed"]').waitFor({ timeout: 45_000 });
      await page.mouse.move(cx, cy);
      await page.waitForTimeout(400);
      break;
    }
    case '005': {
      await waitForSettled(page, '[data-settled="true"]', 25_000);
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 160, cy + 20, { steps: 12 });
      await page.waitForTimeout(200);
      break;
    }
    case '006': {
      await waitForSettled(page, '[data-settled="true"]', 20_000);
      await page.mouse.move(cx - 60, cy - 20);
      await page.waitForTimeout(400);
      break;
    }
    case '007': {
      await page.waitForTimeout(9500);
      await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.38);
      await page.waitForTimeout(500);
      break;
    }
    case 'nye-27': {
      await page.locator('[data-role="dial"]').waitFor();
      await page.waitForTimeout(400);
      break;
    }
    case '008': {
      await waitForSettled(page, '[data-settled="true"]');
      const star = page.locator('[data-star]').first();
      await star.waitFor();
      const starBox = await star.boundingBox();
      if (starBox) {
        await page.mouse.move(starBox.x + starBox.width / 2, starBox.y + starBox.height / 2);
      } else {
        await page.mouse.move(cx + 90, cy - 40);
      }
      await page.waitForTimeout(400);
      break;
    }
    default: {
      await page.waitForTimeout(600);
      await page.mouse.move(cx + 40, cy);
      await page.waitForTimeout(300);
    }
  }
}

for (const slug of slugs) {
  test(`capture the ${slug} preview`, async ({ page }) => {
    test.setTimeout(90_000);
    const folder = join(piecesDir, slug);
    const previewPath = join(folder, 'preview.jpg');
    const smallPath = join(folder, 'preview-sm.jpg');
    const authored = existsSync(join(folder, 'preview.authored'));

    if (!authored) {
      await page.setViewportSize({ width: 1200, height: 630 });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`/${slug}`);
      await page.locator('#hg-stage').waitFor();
      await page.addStyleTag({
        content: '.hg-rail, #hg-stage button { display: none !important; }',
      });
      await page.evaluate(() => document.fonts.ready);
      await poseInteraction(page, slug);
      await page.screenshot({
        path: previewPath,
        type: 'jpeg',
        quality: 82,
      });
      await page.mouse.up().catch(() => undefined);
    }

    if (!existsSync(previewPath)) {
      throw new Error(`${slug}: preview.jpg is missing`);
    }
    await writeSmallPreview(page, previewPath, smallPath);
  });
}
