import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const REPOSITORY = 'https://github.com/itsmikeandre/striotype';

const PAGES = [
  { path: '/', heading: 'Design it once. Print it exactly.' },
  { path: '/studio', heading: 'Barcode and label studio', nav: 'Studio' },
  { path: '/formats', heading: 'Barcode formats', nav: 'Formats' },
  { path: '/docs', heading: 'Documentation', nav: 'Docs' },
  { path: '/changelog', heading: 'Changelog' },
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
  // The 3D scene is decoration, hidden from assistive technology.
  await expect(page.locator('.hero-scene')).toHaveAttribute('aria-hidden', 'true');
  await page.getByRole('link', { name: 'Open the studio' }).first().click();
  await expect(page.getByRole('textbox', { name: 'Barcode data' })).toBeVisible();
});

test('animates the homepage only for people who allow motion', async ({ page }) => {
  const animations = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a instanceof CSSAnimation)
        .map((a) => a.animationName),
    );
  await page.goto('/');
  expect(await animations()).toEqual([]);
  // Pictures drawn by scrolling show complete straight away.
  for (const scrubbed of await page.locator('[data-scrub]').all()) {
    await expect(scrubbed).toHaveAttribute('style', /--p: 1/);
  }

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload({ waitUntil: 'commit' });
  await expect.poll(animations).toContain('settle');
  // The words arrive once and stay; only the strip of formats keeps drifting.
  await expect.poll(animations).toEqual(['strip']);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the format guide opens the studio with that format', async ({ page }) => {
  await page.goto('/formats');
  await page.getByRole('link', { name: /^EAN-13/ }).click();
  await expect(page).toHaveURL(/\/formats#ean13$/);
  const details = page.getByRole('dialog', { name: 'EAN-13' });
  await expect(details).toBeVisible();
  await details.getByRole('link', { name: 'Open EAN-13 in the studio' }).click();
  await expect(page.getByRole('combobox', { name: 'Format' })).toHaveValue('ean13');
  await expect(page.getByRole('textbox', { name: 'Barcode data' })).toHaveValue('5901234123457');
});

test('opens a format’s details from its address, and closes them', async ({ page }) => {
  await page.goto('/formats#itf14');
  const details = page.getByRole('dialog', { name: 'ITF-14' });
  await expect(details).toBeVisible();
  // Step to the next format: the panel changes, and there is still only one.
  await details.getByRole('navigation', { name: 'Other formats' }).getByRole('link').last().click();
  await expect(details).toBeHidden();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/formats$/);
});

test('ignores an unknown format in the address', async ({ page }) => {
  await page.goto('/studio#<b>nope');
  await expect(page.getByRole('combobox', { name: 'Format' })).toHaveValue('code128');
});

test('finds formats by name, use or standard', async ({ page }) => {
  await page.goto('/formats');
  const search = page.getByRole('searchbox', { name: 'Find a format' });
  await search.fill('isbn');
  await expect(page.locator('.format-card:visible')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'ISBN', exact: true })).toBeVisible();
  await search.fill('');
  await page.getByRole('button', { name: '2D codes' }).click();
  await expect(page.getByRole('heading', { name: 'QR Code', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'EAN-13', exact: true })).toBeHidden();
  await search.fill('nothing like this');
  await expect(page.getByText('No format matches that.')).toBeVisible();
});

test('describes the build without anything about its visitors', async ({ request }) => {
  const info = (await (await request.get('/version.json')).json()) as Record<string, unknown>;
  expect(Object.keys(info).sort()).toEqual([
    'commit',
    'designFileVersion',
    'name',
    'status',
    'version',
  ]);
  // A build of the tag that matches the version is a release; every other build is a preview.
  const tag = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : undefined;
  expect(info.status).toBe(tag === `v${String(info.version)}` ? 'release' : 'preview');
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

test('the docs menu lands each heading in full view, below the header', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'On phones the menu sits above the page instead of beside it.');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/docs');
  const links = page.locator('.docs-nav a[href^="#"]');
  for (const link of await links.all()) {
    const target = ((await link.getAttribute('href')) ?? '').slice(1);
    await link.click();
    const heading = page.locator(`[id="${target}"]`);
    await expect
      .poll(async () => {
        const header = await page.locator('.site-header').boundingBox();
        const box = await heading.boundingBox();
        return header && box
          ? box.y >= header.y + header.height && box.y + box.height <= 800
          : false;
      }, target)
      .toBe(true);
  }
});
