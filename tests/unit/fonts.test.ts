import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { createDocument } from '../../src/lib/barcode/defaults';
import { addFont, BUILT_IN_FONTS, isFontLoaded, MAX_FONT_BYTES } from '../../src/lib/barcode/fonts';
import { FORMATS, SYMBOLOGIES } from '../../src/lib/barcode/formats';
import { renderBarcode } from '../../src/lib/barcode/render';
import type { Symbology } from '../../src/lib/barcode/types';
import { decodePng, rasteriseSvg } from '../support/decode';

function draw(symbology: Symbology, font: string, data = FORMATS[symbology].example) {
  const document = createDocument(symbology, data);
  return renderBarcode({ ...document, appearance: { ...document.appearance, font } });
}

async function addFixture(name: string): Promise<string> {
  const result = addFont(name, new Uint8Array(await readFile(`tests/fixtures/${name}`)));
  if (!result.ok) throw new Error(result.error);
  return result.value.id;
}

/** Formats that can show readable text. */
const WITH_TEXT = SYMBOLOGIES.filter((symbology) => FORMATS[symbology].text !== 'none');

/** Formats that scanners report in another form, such as UPC-E expanded to UPC-A. Their exact
 * readings are checked in formats.test.ts. */
const READ_DIFFERENTLY = new Set(['upce', 'isbn', 'issn', 'ismn']);

const problem = (result: ReturnType<typeof draw>) => (result.ok ? null : result.error.code);

describe('built-in fonts', () => {
  it.each(
    BUILT_IN_FONTS.flatMap(({ id }) => WITH_TEXT.map((symbology) => [id, symbology] as const)),
  )('%s draws %s without changing the bars, and it still reads', async (font, symbology) => {
    const standard = draw(symbology, 'ocr-b');
    const result = draw(symbology, font);
    if (!result.ok || !standard.ok) throw new Error('Not drawn.');

    const shape = ({ layout }: typeof result.value) =>
      layout.bars.map((bar) => [bar.x - layout.symbol.x, bar.width, bar.height]);
    expect(shape(result.value)).toEqual(shape(standard.value));
    if (font !== 'ocr-b') expect(result.value.svg).not.toBe(standard.value.svg);

    const [read] = await decodePng(rasteriseSvg(result.value.svg).png);
    if (READ_DIFFERENTLY.has(symbology)) expect(read?.text).toMatch(/^\d{13}$/);
    else expect(read?.text.replace(/^0(?=\d{12}$)/, '')).toBe(result.value.encodedValue);
  });

  it.each(BUILT_IN_FONTS.map(({ id }) => id))('%s has every printable character', (font) => {
    const all = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).join('');
    expect(problem(draw('code128', font, all.slice(0, 48)))).toBeNull();
    expect(problem(draw('code128', font, all.slice(48)))).toBeNull();
  });
});

describe('added fonts', () => {
  it('are used for the text and never named in the artwork', async () => {
    const font = await addFixture('digits-only.ttf');
    const result = draw('ean13', font);
    expect(result.ok && result.value.svg).not.toMatch(/digits-only|added-|font/);
  });

  it('are refused when a character is missing, instead of leaving it out', async () => {
    const font = await addFixture('digits-only.ttf');
    const result = draw('code128', font, '12A');
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'font-missing-character', field: 'font' },
    });
    expect(!result.ok && result.error.message).toContain('“A”');
  });

  it('are refused when text would touch the bars', async () => {
    const font = await addFixture('tall-letter.ttf');
    expect(problem(draw('code128', font, 'ABC'))).toBeNull();
    expect(problem(draw('code128', font, 'BIG'))).toBe('font-touches-bars');
  });

  it('do not matter while text is turned off', () => {
    const document = createDocument('code128');
    const appearance = { ...document.appearance, font: 'gone', showText: false };
    expect(renderBarcode({ ...document, appearance }).ok).toBe(true);
    expect(problem(draw('code128', 'gone'))).toBe('font-unavailable');
  });

  it.each([
    ['a web font', [0x77, 0x4f, 0x46, 0x32], /TTF or OTF version/],
    ['a collection', [0x74, 0x74, 0x63, 0x66], /several fonts/],
    ['another kind of file', [0x89, 0x50, 0x4e, 0x47], /isn't a TTF or OTF/],
    ['an empty file', [], /isn't a TTF or OTF/],
    ['a damaged font', [0, 1, 0, 0, 0, 9, 9, 9, 9], /can't be used/],
  ])('reject %s with a reason', (_, bytes, message) => {
    const result = addFont('font.ttf', new Uint8Array(bytes));
    expect(!result.ok && result.error).toMatch(message);
  });

  it('reject a file over the size limit', () => {
    const result = addFont('big.ttf', new Uint8Array(MAX_FONT_BYTES + 1));
    expect(!result.ok && result.error).toMatch(/larger than 10 MB/);
  });

  it('load quickly and take their name from the file', async () => {
    const data = new Uint8Array(await readFile('tests/fixtures/digits-only.ttf'));
    const result = addFont(`${'n'.repeat(60)}.ttf`, data);
    expect(result.ok && result.value.name).toBe('n'.repeat(40));
    expect(result.ok && isFontLoaded(result.value.id)).toBe(true);
  });
});
