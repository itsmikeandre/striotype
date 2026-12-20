/**
 * Photographs the studio for the homepage and README. Run `pnpm build` and `pnpm preview`, then
 * `pnpm capture`.
 */
import { chromium } from '@playwright/test';

const browser = await chromium.launch();

for (const { path, width, height, scale } of [
  { path: 'public/images/studio.png', width: 1280, height: 900, scale: 2 },
  { path: 'public/images/studio-small.png', width: 420, height: 1000, scale: 3 },
]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.goto('http://localhost:4321/studio#shipping-label', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: /^Code 128: ORDER/ }).click();
  // Leaves out the outline that appears under the pointer.
  await page.mouse.move(0, 0);

  const studio = await page.locator('.studio').boundingBox();
  const canvas = await page.locator('.canvas').boundingBox();
  if (!studio || !canvas) throw new Error('The studio is missing.');
  // The small picture stops below the canvas, without the settings.
  const bottom = width < 1024 ? canvas.y + canvas.height : studio.y + studio.height;
  await page.screenshot({ path, clip: { ...studio, height: bottom - studio.y } });
}

await browser.close();
