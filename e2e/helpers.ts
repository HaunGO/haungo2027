import { expect, type Locator, type Page } from '@playwright/test';

export const ORIGIN_CHUNK = '**/assets/experiment-origin-*.js';

/** Safari moves focus to links only with Option held; other engines tab to them by default. */
export async function pressTab(page: Page, browserName: string): Promise<void> {
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
}

export async function expectFocusRing(locator: Locator): Promise<void> {
  const ring = await locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth, shadow: style.boxShadow };
  });
  expect(ring.style).toBe('solid');
  expect(ring.width).toBe('2px');
  expect(ring.shadow).not.toBe('none');
}

/** Resolves once the preloader is idle and fully transparent. */
export async function expectPreloaderGone(page: Page): Promise<void> {
  const preloader = page.locator('#hg-preloader');
  await expect(preloader).toHaveAttribute('data-state', 'idle');
  await expect.poll(() => preloader.evaluate((node) => getComputedStyle(node).opacity)).toBe('0');
}

export interface PreloaderRecord {
  maxOpacity: number;
  states: string[];
}

/** Samples the preloader every frame in each new document, from before the first paint. */
export async function recordPreloader(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const record = { maxOpacity: 0, states: [] as string[] };
    Object.assign(window, { hgPreloader: record });
    const sample = () => {
      const node = document.getElementById('hg-preloader');
      if (node) {
        const opacity = Number.parseFloat(getComputedStyle(node).opacity);
        record.maxOpacity = Math.max(record.maxOpacity, opacity);
        const state = node.dataset.state ?? '';
        if (record.states.at(-1) !== state) record.states.push(state);
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
}

export function readPreloaderRecord(page: Page): Promise<PreloaderRecord> {
  return page.evaluate(() => (window as unknown as { hgPreloader: PreloaderRecord }).hgPreloader);
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Share of pixels that differ noticeably between two same-sized PNG screenshots, compared in the page. */
export function differingPixels(page: Page, first: Buffer, second: Buffer): Promise<number> {
  return page.evaluate(
    async ([a, b]) => {
      async function pixels(base64: string) {
        const image = new Image();
        image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No 2D canvas context');
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height).data;
      }
      const [x, y] = await Promise.all([pixels(a), pixels(b)]);
      if (x.length !== y.length) return 1;
      let different = 0;
      for (let i = 0; i < x.length; i += 4) {
        let delta = 0;
        for (let channel = 0; channel < 3; channel += 1) {
          delta = Math.max(delta, Math.abs((x[i + channel] ?? 0) - (y[i + channel] ?? 0)));
        }
        if (delta > 24) different += 1;
      }
      return different / (x.length / 4);
    },
    [first.toString('base64'), second.toString('base64')] as const,
  );
}
