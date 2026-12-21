import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { decodePng } from '../support/decode';
import { Resvg } from '@resvg/resvg-js';

const PX_PER_MM = 96 / 25.4;

const data = (page: Page) => page.getByRole('textbox', { name: 'Barcode data' });
const format = (page: Page) => page.getByRole('combobox', { name: 'Format' });
const canvas = (page: Page) => page.getByRole('region', { name: 'Canvas' });
const item = (page: Page, name: string | RegExp) =>
  canvas(page).getByRole('button', { name, ...(typeof name === 'string' && { exact: true }) });
const items = (page: Page) => canvas(page).locator('.item');
const menu = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tool = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Studio tools' }).getByRole('button', { name });
const sheet = (page: Page) => page.locator('.print-sheet img');

async function openMenu(page: Page, name: string) {
  if ((await menu(page, name).getAttribute('aria-expanded')) !== 'true') {
    await menu(page, name).click();
  }
}

async function save(page: Page, button: Locator) {
  const event = page.waitForEvent('download');
  await button.click();
  const file = await event;
  return { name: file.suggestedFilename(), content: await readFile(await file.path()) };
}

async function download(page: Page, type: 'SVG' | 'PNG') {
  await openMenu(page, 'Download');
  return save(page, page.getByRole('button', { name: `Download ${type}` }));
}

async function openTemplate(page: Page, name: RegExp) {
  await tool(page, 'Templates').click();
  await page.getByRole('region', { name: 'Templates' }).getByRole('button', { name }).click();
}

async function drag(page: Page, target: Locator, dx: number, dy: number) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error('Nothing to drag.');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  await page.mouse.up();
}

const decodeSvg = (svg: Buffer) =>
  decodePng(
    new Resvg(svg.toString(), {
      fitTo: { mode: 'width', value: 1200 },
      font: { loadSystemFonts: false },
    })
      .render()
      .asPng(),
  );

const digits = (text = '') => (/^\d{12}$/.test(text) ? `0${text}` : text);

const problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems.length = 0;
  // Includes Content Security Policy violations, which browsers report as console errors.
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  // The real dialog would wait for a person.
  await page.addInitScript(() => {
    window.print = () => {
      document.documentElement.dataset.printed = 'true';
    };
  });
  await page.goto('/studio');
  await expect(item(page, 'Code 128: ITEM-001').locator('img')).toBeVisible();
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test('opens with a working barcode, ready to change', async ({ page }) => {
  await expect(data(page)).toHaveValue('ITEM-001');
  await expect(menu(page, 'Download')).toBeEnabled();
  await data(page).fill('BOX-7');
  await expect(item(page, 'Code 128: BOX-7')).toBeVisible();
});

for (const { id, input, encoded, file } of [
  { id: 'code128', input: 'Box 7/b', encoded: 'Box 7/b', file: 'code128-Box-7-b' },
  { id: 'code39', input: 'SHELF 12', encoded: 'SHELF 12', file: 'code39-SHELF-12' },
  { id: 'ean13', input: '400638133393', encoded: '4006381333931', file: 'ean13-4006381333931' },
  { id: 'upca', input: '12345678901', encoded: '123456789012', file: 'upca-123456789012' },
  {
    id: 'qrcode',
    input: 'https://example.com/é?a=1',
    encoded: 'https://example.com/é?a=1',
    file: 'qrcode-https-example.com-a-1',
  },
]) {
  test(`exports readable SVG and PNG files: ${id}`, async ({ page }) => {
    await format(page).selectOption(id);
    await data(page).fill(input);

    const svg = await download(page, 'SVG');
    expect(svg.name).toBe(`${file}.svg`);
    await expect(page.getByText(`Download started: ${file}.svg`)).toBeVisible();
    const png = await download(page, 'PNG');
    expect(png.name).toBe(`${file}.png`);

    const [fromSvg] = await decodeSvg(svg.content);
    const [fromPng] = await decodePng(png.content);
    expect(digits(fromSvg?.text)).toBe(digits(encoded));
    expect(digits(fromPng?.text)).toBe(digits(encoded));

    const size = [png.content.readUInt32BE(16), png.content.readUInt32BE(20)].map(String);
    await expect(page.getByText(`${size.join(' × ')} pixels`)).toBeVisible();
    expect(png.content.includes('pHYs')).toBe(true);
  });
}

test('gives every bar of a PNG a whole number of pixels', async ({ page }) => {
  await openTemplate(page, /^Shipping label/);
  await openMenu(page, 'Download');
  await page.getByLabel('PNG resolution').selectOption('300');
  const { content } = await download(page, 'PNG');

  // Reads one row of pixels through the Code 128 barcode.
  const row = await page.evaluate(
    async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const surface = document.createElement('canvas');
      surface.width = image.naturalWidth;
      surface.height = 1;
      const context = surface.getContext('2d');
      context?.drawImage(image, 0, -Math.round(image.naturalHeight * 0.8));
      return [...(context?.getImageData(0, 0, surface.width, 1).data ?? [])].filter(
        (_, index) => index % 4 === 0,
      );
    },
    `data:image/png;base64,${content.toString('base64')}`,
  );

  expect([...new Set(row)].toSorted((a, b) => a - b)).toEqual([0, 255]);
  const runs: number[] = [];
  row.forEach((value, index) => {
    if (value !== row[index - 1]) runs.push(0);
    runs[runs.length - 1] = (runs.at(-1) ?? 0) + 1;
  });
  // The first and last runs are the margins.
  const bars = runs.slice(1, -1);
  const module = Math.min(...bars);
  expect(module).toBe(6);
  expect(bars.filter((run) => run % module !== 0)).toEqual([]);
});

test('makes a complete shipping label', async ({ page }) => {
  await openTemplate(page, /^Shipping label/);
  await expect(page.getByRole('textbox', { name: 'Design name' })).toHaveValue('Shipping label');

  await item(page, /^Text: Recipient name/).click();
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Zoë Łukasz');
  await expect(item(page, 'Text: Zoë Łukasz')).toBeVisible();
  await item(page, /^Code 128/).click();
  await data(page).fill('PARCEL-77');
  await item(page, /^QR Code/).click();
  await data(page).fill('https://example.com/77');

  const svg = await download(page, 'SVG');
  expect(svg.name).toBe('Shipping-label.svg');
  expect(svg.content.toString()).toContain('width="100mm" height="150mm"');
  const codes = (await decodeSvg(svg.content)).map(({ text }) => text);
  expect(codes.toSorted()).toEqual(['PARCEL-77', 'https://example.com/77']);
});

test('adds every kind of item', async ({ page }) => {
  await openTemplate(page, /^Address label/);
  const before = await items(page).count();
  for (const name of ['Heading', 'Rectangle', 'Ellipse', 'Line', /^EAN-13/, /^QR Code/]) {
    await tool(page, 'Add').click();
    await page
      .getByRole('region', { name: 'Add' })
      .getByRole('button', { name, exact: typeof name === 'string' })
      .click();
  }
  await expect(items(page)).toHaveCount(before + 6);
  await expect(canvas(page).locator('.item[aria-pressed=true]')).toHaveAccessibleName(/^QR Code/);
  await expect(page.getByText(/Something overlaps this barcode/).first()).toBeVisible();
});

test('adds a picture, and includes it in both downloads', async ({ page }) => {
  await openTemplate(page, /^Address label/);
  await tool(page, 'Add').click();
  const red = new Resvg(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><path fill="#f00" d="M0 0h40v20H0z"/></svg>',
  )
    .render()
    .asPng();
  const picker = page.getByLabel('Image');
  await picker.setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('x'),
  });
  await expect(page.getByText('Choose a PNG, JPEG, WebP or GIF picture.')).toBeVisible();
  await picker.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: red });
  await expect(item(page, 'Image: logo.png')).toBeVisible();

  const isRed = (source: string) =>
    page.evaluate(async (address) => {
      const image = new Image();
      image.src = address;
      await image.decode();
      const surface = document.createElement('canvas');
      [surface.width, surface.height] = [100, 50];
      const context = surface.getContext('2d');
      context?.drawImage(image, 0, 0, 100, 50);
      return [...(context?.getImageData(50, 25, 1, 1).data ?? [])];
    }, source);

  const png = await download(page, 'PNG');
  expect(await isRed(`data:image/png;base64,${png.content.toString('base64')}`)).toEqual([
    255, 0, 0, 255,
  ]);
  expect((await download(page, 'SVG')).content.toString()).toContain('data:image/png;base64,');
});

test('moves items by dragging, and undoes the whole drag at once', async ({ page }) => {
  await openTemplate(page, /^Address label/);
  const target = item(page, /^Text: 2 Delivery/);
  // Positions on the page, which stay put when the window scrolls.
  const position = () =>
    target.evaluate((node) => {
      const { left, top } = node.getBoundingClientRect();
      const page = node.closest('.artboard')?.getBoundingClientRect();
      return { x: left - (page?.left ?? 0), y: top - (page?.top ?? 0) };
    });
  const before = await position();
  await drag(page, target, 37, 23);
  const after = await position();
  // Snapping may move it a few pixels further.
  expect(Math.abs(after.x - before.x - 37)).toBeLessThan(8);
  expect(Math.abs(after.y - before.y - 23)).toBeLessThan(8);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(position).toEqual(before);
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect.poll(position).toEqual(after);
});

test('resizes a barcode without stretching it', async ({ page }) => {
  const label = page.locator('.dimension-width');
  const before = Number.parseFloat((await label.textContent())?.replace(/[^\d.]/g, '') ?? '');
  await drag(page, page.locator('.handle[data-edge=corner]'), 60, 30);
  const after = Number.parseFloat((await label.textContent())?.replace(/[^\d.]/g, '') ?? '');
  expect(after).toBeGreaterThan(before);

  const narrowest = page.getByRole('textbox', { name: 'Narrowest bar' });
  const module = Number(await narrowest.inputValue());
  expect(module).toBeGreaterThan(0.33);
  // 143 modules, whatever the size.
  expect(after).toBeCloseTo(module * 143, 0);
  expect((await decodeSvg((await download(page, 'SVG')).content))[0]?.text).toBe('ITEM-001');
});

test('works from the keyboard alone', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari only tabs to buttons when the user opts in.');
  await openTemplate(page, /^Address label/);
  await page.getByRole('group', { name: 'Page' }).focus();
  await page.keyboard.press('Tab');
  await expect(item(page, /^Text: Recipient/)).toHaveAttribute('aria-pressed', 'true');
  await expect(item(page, /^Text: Recipient/)).toBeFocused();

  const left = page.getByRole('textbox', { name: 'From left' });
  await expect(left).toHaveValue('5');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Alt+ArrowUp');
  await expect(left).toHaveValue('16');
  await expect(page.getByRole('textbox', { name: 'From top' })).toHaveValue('4.9');

  const count = await items(page).count();
  await page.keyboard.press('ControlOrMeta+d');
  await expect(items(page)).toHaveCount(count + 1);
  await page.keyboard.press('Delete');
  await expect(items(page)).toHaveCount(count);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(items(page)).toHaveCount(count + 1);

  await menu(page, 'Download').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Download SVG' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu(page, 'Download')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Download SVG' })).toHaveCount(0);
});

test('leaves deleting and arrow keys alone while typing', async ({ page }) => {
  await data(page).fill('ABC');
  await data(page).press('Backspace');
  await data(page).press('ArrowLeft');
  await data(page).press('Delete');
  await expect(data(page)).toHaveValue('A');
  await expect(items(page)).toHaveCount(1);
});

test('lists layers, and changes their order', async ({ page }) => {
  await openTemplate(page, /^Fragile label/);
  await tool(page, 'Layers').click();
  const layers = page.getByRole('region', { name: 'Layers' });
  const names = layers.locator('.layer-name');
  await expect(names.first()).toHaveText(/Handle with care/);
  await layers.getByRole('button', { name: /^Send backward: Text: Handle/ }).click();
  await expect(names.first()).toHaveText('Text: Fragile');
  await layers.getByRole('button', { name: 'Delete: Text: Fragile' }).click();
  await expect(item(page, 'Text: Fragile')).toHaveCount(0);
});

test('saves a design file and opens it again', async ({ page }) => {
  await openTemplate(page, /^Product label/);
  await item(page, /^Text: Product name/).click();
  await page.getByRole('textbox', { name: 'Text', exact: true }).fill('Rooibos tea');
  const original = await download(page, 'SVG');
  await openMenu(page, 'File');
  const file = await save(page, page.getByRole('button', { name: 'Save design file' }));
  expect(file.name).toBe('Product-label.striotype');

  await openTemplate(page, /^Single barcode/);
  await openMenu(page, 'File');
  await page
    .getByLabel('Open design file')
    .setInputFiles({ name: file.name, mimeType: 'application/json', buffer: file.content });
  await expect(item(page, 'Text: Rooibos tea')).toBeVisible();
  expect((await download(page, 'SVG')).content.equals(original.content)).toBe(true);

  await openMenu(page, 'File');
  await page.getByLabel('Open design file').setInputFiles({
    name: 'x.striotype',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  });
  await expect(page.getByText("This isn't a Striotype design file.")).toBeVisible();
  await expect(item(page, 'Text: Rooibos tea')).toBeVisible();
});

test('blocks exports while anything is invalid, and leads to the problem', async ({ page }) => {
  await openTemplate(page, /^Product label/);
  await item(page, /^EAN-13/).click();
  await data(page).fill('5901234123450');
  await expect(data(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(menu(page, 'Download')).toBeDisabled();
  await expect(menu(page, 'Print')).toBeDisabled();
  await expect(sheet(page)).toHaveCount(0);

  await item(page, /^Text: Product name/).click();
  await page
    .locator('.toolbar')
    .getByRole('button', { name: /The check digit for 590123412345 is 7, not 0/ })
    .click();
  await page.getByRole('button', { name: 'Change last digit to 7' }).click();
  await expect(data(page)).toHaveValue('5901234123457');
  await expect(menu(page, 'Download')).toBeEnabled();
});

test('shows a calculated check digit', async ({ page }) => {
  await format(page).selectOption('upca');
  await data(page).fill('03600029145');
  await expect(
    page.getByText('Check digit 2 added. The barcode reads 036000291452.'),
  ).toBeVisible();
});

test('never treats data as markup', async ({ page }) => {
  const hostile = '"><img src=x onerror=alert(1)>';
  page.on('dialog', () => problems.push('A dialog opened.'));
  await data(page).fill(hostile);
  await expect(item(page, `Code 128: ${hostile}`)).toBeVisible();
  expect((await download(page, 'SVG')).content.toString()).not.toContain('onerror');
});

test('applies barcode settings to the artwork, then resets them', async ({ page }) => {
  const bars = page.getByRole('textbox', { name: 'Bars', exact: true });
  await page.getByTitle('Shelves, cartons').click();
  await bars.fill('#12306b');
  await page.locator('label').filter({ hasText: 'Readable text' }).click();
  await expect(page.getByText('Page width 71.5 mm')).toBeVisible();

  const styled = (await download(page, 'SVG')).content.toString();
  expect(styled).toContain('fill="#12306b"');
  expect(styled).toContain('width="71.5mm"');

  await page.getByRole('button', { name: 'Reset barcode settings' }).click();
  await expect(bars).toHaveValue('#000000');
  await expect(data(page)).toHaveValue('ITEM-001');
  await expect(page.getByText('Page width 47.2 mm')).toBeVisible();
});

test('warns about colours scanners cannot separate', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Bars', exact: true }).fill('#dc2626');
  await expect(page.getByText(/Most scanners use red light/)).toBeVisible();
  await expect(menu(page, 'Download')).toBeEnabled();
});

test('explains an out-of-range size next to the control', async ({ page }) => {
  const height = page.getByRole('textbox', { name: 'Bar height' });
  await height.fill('900');
  await expect(
    page
      .getByRole('region', { name: 'Settings' })
      .getByText('Bar height must be between 5 and 60 mm.'),
  ).toBeVisible();
  await expect(menu(page, 'Download')).toBeDisabled();
  await height.fill('12,5');
  await expect(menu(page, 'Download')).toBeEnabled();
});

test('changes the page, and refuses impossible sizes', async ({ page }) => {
  await openTemplate(page, /^Shipping label/);
  await tool(page, 'Templates').click();
  const settings = page.getByRole('region', { name: 'Settings' });
  if (!(await settings.isVisible())) await tool(page, 'Edit').click();
  await settings.getByRole('combobox', { name: 'Size' }).selectOption('A6');
  await expect(page.getByText('Page width 105.0 mm')).toBeVisible();
  const width = settings.getByRole('textbox', { name: 'Width' });
  await width.fill('9999');
  await expect(settings.getByText('Use 5 to 300.')).toBeVisible();
  await expect(page.getByText('Page width 105.0 mm')).toBeVisible();
});

test('zoom and measurements never change the export', async ({ page }) => {
  const before = await download(page, 'SVG');
  await page.locator('label').filter({ hasText: /^4×$/ }).click();
  await page.getByRole('checkbox', { name: 'Measurements' }).click();
  expect((await download(page, 'SVG')).content.equals(before.content)).toBe(true);
});

test('refuses a PNG too large for browsers', async ({ page }) => {
  await openTemplate(page, /^Shipping label/);
  await openMenu(page, 'Download');
  await page.getByLabel('PNG resolution').selectOption('1200');
  await expect(page.getByText(/too large for browsers/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Download SVG' })).toBeEnabled();
});

test('uses a font from a file', async ({ page }) => {
  const file = page.getByLabel('Use your own font');
  const font = page.getByRole('combobox', { name: 'Font' });
  await file.setInputFiles('tests/fixtures/digits-only.ttf');
  await expect(font.locator('option:checked')).toHaveText('digits-only');
  await expect(page.getByText('This font has no “I”.').first()).toBeVisible();
  await expect(menu(page, 'Download')).toBeDisabled();

  await data(page).fill('12345');
  expect((await download(page, 'SVG')).content.toString()).not.toContain('digits-only');

  await file.setInputFiles({
    name: 'photo.ttf',
    mimeType: 'font/ttf',
    buffer: Buffer.from('nope'),
  });
  await expect(page.getByText("This isn't a TTF or OTF font file.")).toBeVisible();
});

test.describe('printing', () => {
  // Enough detail for a decoder to read the page at its true size.
  test.use({ deviceScaleFactor: 3 });

  test('prints only the design, at its true size', async ({ page }) => {
    await openTemplate(page, /^Asset tag/);
    await expect(sheet(page)).toBeHidden();
    await openMenu(page, 'Print');
    await page.getByRole('button', { name: 'Open print dialog' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-printed', 'true');

    await page.emulateMedia({ media: 'print' });
    await expect(sheet(page)).toBeVisible();
    await expect(page.locator('main')).toBeHidden();
    await expect(page.locator('header')).toBeHidden();
    const box = await sheet(page).boundingBox();
    expect((box?.width ?? 0) / PX_PER_MM).toBeCloseTo(50, 1);
    expect((box?.height ?? 0) / PX_PER_MM).toBeCloseTo(25, 1);
    expect((await decodePng(await page.screenshot()))[0]?.text).toBe('ASSET-0001');
  });

  test('makes single pages of the right size', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium can print to a file.');
    const pages = async () => {
      const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
      const boxes = [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
      return boxes.map(([, width, height]) =>
        [width, height].map((points) => Math.round((Number(points) / 72) * 25.4)),
      );
    };
    await openTemplate(page, /^Shipping label/);
    await openMenu(page, 'Print');
    await page.locator('label').filter({ hasText: 'Label printer' }).click();
    expect(await pages()).toEqual([[100, 150]]);
    await page
      .locator('label')
      .filter({ hasText: /^Paper$/ })
      .click();
    expect(await pages()).toHaveLength(1);
  });

  test('refuses to shrink a design to fit paper', async ({ page }) => {
    await data(page).fill('x'.repeat(80));
    await openMenu(page, 'Print');
    await expect(page.getByText(/Too large to print on one sheet/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open print dialog' })).toBeDisabled();
    await page.locator('label').filter({ hasText: 'Label printer' }).click();
    await expect(page.getByRole('button', { name: 'Open print dialog' })).toBeEnabled();
  });
});

test.describe('batch printing', () => {
  test.use({ deviceScaleFactor: 2 });
  const dialog = (page: Page) => page.getByRole('dialog', { name: 'Batch print' });
  const pages = (page: Page) => page.locator('.batch-print img');

  async function openBatch(page: Page) {
    await openMenu(page, 'Print');
    await page.getByRole('button', { name: 'Batch print…' }).click();
    await expect(dialog(page)).toBeVisible();
  }

  test('prints copies of a design on A4 sheets, at true size', async ({ page }) => {
    await openTemplate(page, /^Asset tag/);
    await openBatch(page);
    await dialog(page).getByRole('textbox', { name: 'Number of copies' }).fill('50');
    // 50 × 25 mm labels: 3 across and 10 down inside 10 mm margins with 2 mm spacing.
    await expect(
      dialog(page).getByText('3 × 10 = 30 labels of 50 × 25 mm on each page.'),
    ).toBeVisible();
    await expect(dialog(page).getByText('50 labels on 2 pages')).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Print all' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-printed', 'true');
    await expect(pages(page)).toHaveCount(2);

    await page.emulateMedia({ media: 'print' });
    await expect(sheet(page)).toBeHidden();
    await expect(dialog(page)).toBeHidden();
    const box = await pages(page).first().boundingBox();
    expect((box?.width ?? 0) / PX_PER_MM).toBeCloseTo(210, 0);
    expect((box?.height ?? 0) / PX_PER_MM).toBeCloseTo(297, 0);
  });

  test('prints one label for each row of a CSV file, after checking every row', async ({
    page,
    context,
  }) => {
    const requests: string[] = [];
    context.on('request', (request) => {
      if (/^https?:/.test(request.url())) requests.push(request.url() + (request.postData() ?? ''));
    });
    await openBatch(page);
    await dialog(page).locator('label').filter({ hasText: 'Data from a table' }).click();
    await dialog(page)
      .getByLabel('Choose a CSV file')
      .setInputFiles({
        name: 'stock.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('\uFEFFBarcode;Qty\r\n007-PRIV;2\r\nBAD-é;1\r\n"=1+1";1\r\n'),
      });
    await expect(
      dialog(page).getByText('3 rows and 2 columns: Barcode (A), Qty (B).'),
    ).toBeVisible();
    await expect(dialog(page).getByRole('combobox', { name: 'Values separated by' })).toHaveValue(
      ';',
    );
    await expect(dialog(page).getByRole('combobox', { name: 'Code 128' })).toHaveValue('0');
    await expect(dialog(page).getByRole('combobox', { name: 'Quantity' })).toHaveValue('1');

    await dialog(page).getByRole('button', { name: 'Check 3 rows' }).click();
    await expect(dialog(page).getByText('2 of 3 rows can print, making 3 labels.')).toBeVisible();
    await expect(dialog(page).locator('.batch-list li')).toHaveText([/^Row 2 .*é/]);
    await expect(
      dialog(page).getByText('Fix the rows listed, or choose to leave them out.'),
    ).toBeVisible();
    await expect(dialog(page).getByRole('button', { name: 'Print all' })).toBeHidden();

    await dialog(page)
      .getByLabel(/Leave out the 1 row listed above/)
      .check();
    await expect(dialog(page).getByText('3 labels on 1 page')).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Print all' }).click();
    await expect(pages(page)).toHaveCount(1);

    // The printed page holds the rows' own values, exactly as written, in order.
    await page.emulateMedia({ media: 'print' });
    const read = await decodePng(await pages(page).first().screenshot());
    expect(read.map(({ text }) => text)).toEqual(['007-PRIV', '007-PRIV', '=1+1']);
    expect(requests.filter((request) => request.includes('007-PRIV'))).toEqual([]);
    expect(page.url()).not.toContain('007-PRIV');
  });

  test('refuses a label too large for A4 instead of shrinking it', async ({ page }) => {
    await openTemplate(page, /^Shipping label/);
    await openBatch(page);
    await dialog(page).getByRole('textbox', { name: 'Left margin' }).fill('100');
    await dialog(page).getByRole('textbox', { name: 'Right margin' }).fill('20');
    await expect(dialog(page).getByText(/doesn’t fit on A4 inside these margins/)).toBeVisible();
    await expect(dialog(page).getByRole('button', { name: 'Print all' })).toBeHidden();
    await dialog(page).locator('label').filter({ hasText: 'Label roll' }).click();
    await expect(dialog(page).getByText('24 labels on 24 pages')).toBeVisible();
  });
});

test('keeps everything on the device', async ({ page, context }) => {
  const secret = 'PRIVATE-7431';
  const requests: string[] = [];
  context.on('request', (request) => {
    if (/^https?:/.test(request.url())) requests.push(request.url() + (request.postData() ?? ''));
  });

  await data(page).fill(secret);
  await page.getByLabel('Use your own font').setInputFiles('tests/fixtures/tall-letter.ttf');
  await page.getByRole('combobox', { name: 'Font' }).selectOption('geist-mono');
  await download(page, 'SVG');
  await download(page, 'PNG');
  await openMenu(page, 'File');
  await save(page, page.getByRole('button', { name: 'Save design file' }));

  expect(requests).toEqual([]);
  expect(page.url()).not.toContain(secret);
  const stored = await page.evaluate(() =>
    JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]),
  );
  expect(stored + JSON.stringify(await context.cookies())).not.toContain(secret);

  // The page's own policy must stop any script from sending data out.
  const sent = await page.evaluate(() =>
    fetch('/favicon.svg').then(
      () => true,
      () => false,
    ),
  );
  expect(sent).toBe(false);
  problems.length = 0; // The blocked request above is reported as an error, as intended.
});

const states: Record<string, (page: Page) => Promise<void>> = {
  'the default barcode': () => Promise.resolve(),
  'invalid data': (page) => data(page).fill('é'),
  'the things to add': (page) => tool(page, 'Add').click(),
  'a label and its layers': async (page) => {
    await openTemplate(page, /^Shipping label/);
    await tool(page, 'Layers').click();
    await page.getByRole('region', { name: 'Layers' }).locator('.layer-name').first().click();
  },
  'the download menu': (page) => openMenu(page, 'Download'),
  'the print menu': (page) => openMenu(page, 'Print'),
  'the batch print dialog': async (page) => {
    await openMenu(page, 'Print');
    await page.getByRole('button', { name: 'Batch print…' }).click();
    await page.locator('label').filter({ hasText: 'Data from a table' }).click();
    await page.getByRole('button', { name: 'Paste data instead' }).click();
    await page.getByLabel(/^Paste rows/).fill('Barcode,Qty\nA-1,2\nB-é,1');
    await page.getByRole('button', { name: 'Check 2 rows' }).click();
    await expect(page.getByText('1 of 2 rows can print, making 2 labels.')).toBeVisible();
  },
  'text settings': async (page) => {
    await openTemplate(page, /^Product label/);
    await item(page, /^Text: Product name/).click();
  },
  'a warning': async (page) => {
    await page.getByRole('textbox', { name: 'Bars', exact: true }).fill('#dc2626');
    await expect(page.getByText(/Most scanners use red light/)).toBeVisible();
  },
};

for (const [name, arrange] of Object.entries(states)) {
  test(`has no detectable accessibility violations with ${name}`, async ({ page }) => {
    await arrange(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
  });
}

for (const width of [320, 375, 768, 1024, 1440]) {
  test(`fits a ${String(width)} px wide screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
    for (const input of ['ITEM-001', 'W'.repeat(80), 'é'.repeat(90)]) {
      await data(page).fill(input);
      expect(await overflow(), input).toBeLessThanOrEqual(0);
    }
    await data(page).fill('OK');
    for (const name of ['File', 'Print', 'Download']) {
      await openMenu(page, name);
      const box = await page.locator('.menu-panel').boundingBox();
      expect(box?.x, name).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0), name).toBeLessThanOrEqual(width);
      await page.keyboard.press('Escape');
    }
    for (const name of ['Templates', 'Add', 'Layers']) {
      await tool(page, name).click();
      expect(await overflow(), name).toBeLessThanOrEqual(0);
    }
  });
}

test('fits the studio to a desktop screen, with nothing to scroll below the footer', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Phones scroll the studio one panel at a time.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/studio');
  await expect(page.getByRole('textbox', { name: 'Barcode data' })).toBeVisible();
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height).toBe(900);
});
