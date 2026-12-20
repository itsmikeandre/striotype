import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const REPOSITORY = 'https://github.com/itsmikeandre/striotype';

const PAGES = [
  { path: '/', heading: 'Barcodes, drawn to the millimetre' },
  { path: '/studio', heading: 'Barcode and label studio', nav: 'Studio' },
  { path: '/formats', heading: 'Choose a barcode format', nav: 'Formats' },
  { path: '/docs', heading: 'Documentation', nav: 'Docs' },
];

for (const { path, heading, nav } of PAGES) {
  test.describe(path, () => {
    test('loads cleanly and is accessible', async ({ page }) => {
      const problems: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text());
      });
      page.on('pageerror', (error) => problems.push(error.message));

      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(
        page.getByRole('navigation', { name: 'Main' }).locator('[aria-current]'),
      ).toHaveText(nav ? [nav] : []);

      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
      expect(problems).toEqual([]);
    });

    test('fits every screen width', async ({ page }) => {
      await page.goto(path);
      for (const width of [320, 375, 640, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${String(width)} px`).toBeLessThanOrEqual(0);
      }
    });

    test('has no broken links', async ({ page, request }) => {
      await page.goto(path);
      const links = await page
        .locator('a[href]')
        .evaluateAll((anchors) => [...new Set(anchors.map((a) => (a as HTMLAnchorElement).href))]);

      for (const link of links) {
        const url = new URL(link);
        if (url.origin !== new URL(page.url()).origin) {
          expect(url.protocol, link).toBe('https:');
          continue;
        }
        const response = await request.get(url.pathname);
        expect(response.status(), link).toBe(200);
        // The studio reads a format from its fragment. Elsewhere it has to match an element.
        if (url.hash && url.pathname !== '/studio') {
          expect(await response.text(), link).toContain(`id="${url.hash.slice(1)}"`);
        }
      }
      expect(links.some((link) => link.startsWith(REPOSITORY))).toBe(true);
    });
  });
}

test('the homepage leads to the studio', async ({ page }) => {
  await page.goto('/');
  const image = page.getByRole('img', { name: /^Picture of the studio/ });
  await expect(image).toBeVisible();
  expect(await image.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(
    0,
  );
  await page.getByRole('link', { name: 'Open the studio' }).click();
  await expect(page.getByRole('textbox', { name: 'Barcode data' })).toBeVisible();
});

test('animates the homepage only for people who allow motion', async ({ page }) => {
  const animations = () =>
    page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation).length);
  await page.goto('/');
  expect(await animations()).toBe(0);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload({ waitUntil: 'commit' });
  await expect.poll(animations).toBeGreaterThan(0);
  // Everything ends in place and visible.
  await expect.poll(animations).toBe(0);
  await expect(page.getByRole('img', { name: /^Picture of the studio/ })).toBeVisible();
});

test('the format guide opens the studio with that format', async ({ page }) => {
  await page.goto('/formats');
  await page.getByRole('link', { name: 'Open EAN-13 in the studio' }).click();
  await expect(page.getByRole('combobox', { name: 'Format' })).toHaveValue('ean13');
  await expect(page.getByRole('textbox', { name: 'Barcode data' })).toHaveValue('5901234123457');
});

test('ignores an unknown format in the address', async ({ page }) => {
  await page.goto('/studio#<b>nope');
  await expect(page.getByRole('combobox', { name: 'Format' })).toHaveValue('code128');
});

test('every page blocks data connections', async ({ request }) => {
  for (const { path } of PAGES) {
    expect(await (await request.get(path)).text(), path).toContain("connect-src 'none'");
  }
});

test('shows a useful page for a wrong address', async ({ page }) => {
  const response = await page.goto('/nothing-here');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Open the studio' })).toBeVisible();
});
