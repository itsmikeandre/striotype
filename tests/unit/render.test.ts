import { describe, expect, it } from 'vitest';
import { createDocument } from '../../src/lib/barcode/defaults';
import { FORMATS, SYMBOLOGIES } from '../../src/lib/barcode/formats';
import { renderBarcode } from '../../src/lib/barcode/render';
import type {
  BarcodeAppearance,
  BarcodeDocument,
  RenderedBarcode,
  Symbology,
} from '../../src/lib/barcode/types';
import { decodePng, rasteriseSvg } from '../support/decode';

function render(document: BarcodeDocument): RenderedBarcode {
  const result = renderBarcode(document);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function withAppearance(
  appearance: Partial<BarcodeAppearance>,
  document = createDocument('code128'),
): BarcodeDocument {
  return { ...document, appearance: { ...document.appearance, ...appearance } };
}

const advisoryIds = (document: BarcodeDocument) =>
  render(document).advisories.map(({ id, severity }) => `${id}:${severity}`);

/** How scanners report the examples of formats that read back in another form. */
const READ_AS: Partial<Record<Symbology, string>> = {
  upce: '0012345000065',
  isbn: '9780306406157',
  issn: '9770317847001',
  ismn: '9790260000438',
};

describe('independent decoding', () => {
  it.each<[Symbology, string, string]>([
    ['code128', 'ITEM-001', 'ITEM-001'],
    ['code128', '1234567890', '1234567890'],
    ['code128', 'a', 'a'],
    ['code128', ' !"#$%&\'()*+,-./0123:;<=>?@', ' !"#$%&\'()*+,-./0123:;<=>?@'],
    ['code128', 'AZ[\\]^_`az{|}~', 'AZ[\\]^_`az{|}~'],
    ['code128', '^065^FNC1', '^065^FNC1'],
    ['code128', '<svg onload="alert(1)">', '<svg onload="alert(1)">'],
    ['code39', 'PART-42', 'PART-42'],
    ['code39', 'A-. $/+%9', 'A-. $/+%9'],
    ['ean13', '5901234123457', '5901234123457'],
    ['ean13', '400638133393', '4006381333931'],
    ['ean13', '0012345678905', '0012345678905'],
    ['upca', '036000291452', '036000291452'],
    ['upca', '12345678901', '123456789012'],
    ['qrcode', 'https://example.com/a?b=c&d=é', 'https://example.com/a?b=c&d=é'],
    ['qrcode', '12345', '12345'],
    ['qrcode', 'Line one\nLine two', 'Line one\nLine two'],
    ['qrcode', 'Grüße, 日本 👋', 'Grüße, 日本 👋'],
    ['qrcode', '^065^FNC1 <svg onload="x">', '^065^FNC1 <svg onload="x">'],
  ])('%s %j reads back as %j', async (symbology, data, expected) => {
    const { svg, encodedValue } = render(createDocument(symbology, data));
    const results = await decodePng(rasteriseSvg(svg).png);
    expect(results).toHaveLength(1);
    expect(encodedValue).toBe(expected);

    // An EAN-13 starting with 0 and a UPC-A are the same symbol, so decoders may report either.
    const digits = (text: string) => (/^\d{12,13}$/.test(text) ? text.padStart(13, '0') : text);
    expect(digits(results[0]?.text ?? '')).toBe(digits(expected));
    if (symbology.startsWith('code')) expect(results[0]?.symbology).toBe(symbology);
  });

  it('reads a Code 39 symbol with its check character', async () => {
    const document = { ...createDocument('code39', 'CODE39'), checkCharacter: true };
    const { svg, encodedValue } = render(document);
    const [result] = await decodePng(rasteriseSvg(svg).png);
    expect(result?.text).toBe('CODE39W');
    expect(encodedValue).toBe('CODE39W');
  });

  it.each(SYMBOLOGIES)('%s reads at every preset, styled and without text', async (symbology) => {
    for (const { moduleWidthMm, barHeightMm } of FORMATS[symbology].presets) {
      const document = withAppearance(
        { foreground: '#12306b', background: '#fff7e0', showText: false, extraPadding: 3 },
        { ...createDocument(symbology), size: { moduleWidthMm, barHeightMm } },
      );
      const { svg, encodedValue } = render(document);
      const [result] = await decodePng(rasteriseSvg(svg, 3).png);
      const expected = READ_AS[symbology] ?? encodedValue;
      expect(result?.text.padStart(13, '0')).toBe(expected.padStart(13, '0'));
    }
  });

  it('reads the longest permitted data', async () => {
    const data = 'Ab1-'.repeat(20);
    const [result] = await decodePng(rasteriseSvg(render(createDocument('code128', data)).svg).png);
    expect(result?.text).toBe(data);
  });
});

describe('QR codes', () => {
  it.each(['L', 'M', 'Q', 'H'] as const)(
    'read at level %s with the most data allowed',
    async (level) => {
      const data = 'Striotype '.repeat(100);
      const document = {
        ...createDocument('qrcode', data),
        errorCorrection: level,
      } as BarcodeDocument;
      const [result] = await decodePng(rasteriseSvg(render(document).svg).png);
      expect(result?.text).toBe(data);
    },
  );

  it('survive damage that a lower level would not', async () => {
    const damaged = (errorCorrection: 'L' | 'H') => {
      const rendered = render({
        ...createDocument('qrcode'),
        errorCorrection,
      } as BarcodeDocument);
      const { x, y, width } = rendered.layout.symbol;
      const size = width * 0.36;
      const start = [x + width * 0.34, y + width * 0.34].map(String).join(' ');
      const patch = `<path fill="#fff" d="M${start}h${String(size)}v${String(size)}h-${String(size)}z"/>`;
      return decodePng(rasteriseSvg(rendered.svg.replace('</svg>', `${patch}</svg>`)).png);
    };
    expect((await damaged('H'))[0]?.text).toBe('https://example.com');
    expect(await damaged('L')).toEqual([]);
  });

  it('are square and made of whole squares', () => {
    const { layout, widthMm, heightMm } = render(createDocument('qrcode'));
    expect(widthMm).toBe(heightMm);
    expect(layout.path).toMatch(/^[MLz\d ]+$/);
  });
});

describe('geometry', () => {
  it('matches the GS1 nominal EAN-13 width of 37.29 mm', () => {
    const { widthMm, layout } = render(createDocument('ean13'));
    expect(layout.symbol.width).toBe(95);
    expect(widthMm).toBeCloseTo(37.29, 5);
  });

  it.each(SYMBOLOGIES)('%s keeps whole modules and full quiet zones', (symbology) => {
    for (const showText of [true, false]) {
      const { layout } = render(withAppearance({ showText }, createDocument(symbology)));
      const { quietZone, symbol, width, height, bars } = layout;
      const right = symbol.x + symbol.width;

      // ITF-14's bearer bars surround its bars, so they start the symbol instead.
      if (bars.length > 0 && symbology !== 'itf14') {
        expect(Math.min(...bars.map((bar) => bar.x))).toBe(symbol.x);
      }
      expect(symbol.x).toBeGreaterThanOrEqual(FORMATS[symbology].quietZone.left);
      expect(width - right).toBeGreaterThanOrEqual(FORMATS[symbology].quietZone.right);
      expect(symbol.y).toBeGreaterThanOrEqual(quietZone.top);
      expect(height - symbol.y - symbol.height).toBeGreaterThanOrEqual(quietZone.bottom);
      expect(quietZone).toEqual(FORMATS[symbology].quietZone);
      for (const value of [width, height, ...bars.flatMap((bar) => [bar.x, bar.width])]) {
        expect(Number.isInteger(value)).toBe(true);
      }
    }
  });

  it.each(SYMBOLOGIES)('%s bars never depend on appearance', (symbology) => {
    const pattern = (document: BarcodeDocument) => {
      const { bars, symbol } = render(document).layout;
      return [symbol.width, ...bars.map((bar) => [bar.x - symbol.x, bar.width])];
    };
    const plain = createDocument(symbology);
    const styled = withAppearance(
      { foreground: '#003300', transparent: true, showText: false, extraPadding: 20 },
      { ...plain, size: { moduleWidthMm: 0.5, barHeightMm: 30 } },
    );
    expect(pattern(styled)).toEqual(pattern(plain));
  });

  it('draws bars at the requested height', () => {
    for (const barHeightMm of [5, 12.5, 60]) {
      const document = createDocument('code128');
      const { layout } = render({ ...document, size: { moduleWidthMm: 0.4, barHeightMm } });
      // The encoder works in sixteenths of a module.
      expect(Math.abs((layout.bars[0]?.height ?? 0) * 0.4 - barHeightMm)).toBeLessThan(0.03);
    }
  });

  it('makes room for text that is wider than the bars', () => {
    const document = { ...createDocument('code128', '1234567890'.repeat(4)), textSize: 'large' };
    const { layout } = render(document as BarcodeDocument);
    expect(layout.symbol.x).toBeGreaterThan(layout.quietZone.left);
  });

  it('adds extra padding on every side', () => {
    const plain = render(createDocument('ean13')).layout;
    const padded = render(withAppearance({ extraPadding: 5 }, createDocument('ean13'))).layout;
    expect([padded.width - plain.width, padded.height - plain.height]).toEqual([10, 10]);
    expect(padded.symbol.x - plain.symbol.x).toBe(5);
  });
});

describe('ITF-14', () => {
  it('draws bearer bars around the bars, with 10-module quiet zones inside them', () => {
    const { layout } = render(createDocument('itf14'));
    const first = Math.min(...layout.bars.map((bar) => bar.x));
    const last = Math.max(...layout.bars.map((bar) => bar.x + bar.width));
    // Four-module bearer bars, as the encoder draws them, then the quiet zone.
    expect(first - layout.symbol.x).toBe(14);
    expect(layout.symbol.x + layout.symbol.width - last).toBeCloseTo(14, 0);
    // 14 digits in 7 pairs of 18 modules, with a 4-module start and 5-module stop pattern.
    expect(last - first).toBe(135);
  });
});

describe('SVG output', () => {
  it('states its size in millimetres and is self-contained', () => {
    const { svg, widthMm, heightMm, layout } = render(createDocument('code128'));
    expect(svg).toContain(`viewBox="0 0 ${String(layout.width)} ${String(layout.height)}"`);
    expect(svg).toContain(`width="${widthMm.toFixed(2)}mm" height="${heightMm.toFixed(2)}mm"`);
    expect(svg).not.toMatch(/<text|font|href|<style|<script|url\(/);
  });

  it('never contains the data as text', () => {
    const { svg } = render(createDocument('code128', '<script>x</script>"&'));
    expect(svg).not.toMatch(/script|&|]]>/);
  });

  it('leaves out a transparent background and hidden text', () => {
    const { svg } = render(withAppearance({ transparent: true, showText: false }));
    expect(svg.match(/<path/g)).toHaveLength(1);
    expect(svg).not.toContain('#ffffff');
  });

  it('is deterministic', () => {
    expect(render(createDocument('upca')).svg).toBe(render(createDocument('upca')).svg);
  });

  it('returns the validation issue for invalid data', () => {
    expect(renderBarcode(createDocument('ean13', '1'))).toMatchObject({
      ok: false,
      error: { code: 'wrong-length' },
    });
  });
});

describe('advisories', () => {
  it.each(SYMBOLOGIES)('%s defaults raise none', (symbology) => {
    expect(advisoryIds(createDocument(symbology))).toEqual([]);
  });

  it.each([
    ['#ffffff', '#000000', 'inverted:serious'],
    ['#dc2626', '#ffffff', 'low-contrast:serious'],
    ['#000000', '#1d4ed8', 'low-contrast:serious'],
    ['#9a9a9a', '#ffffff', 'low-contrast:caution'],
    ['#00ff00', '#ffffff', 'low-luminance:caution'],
  ])('%s on %s raises %s', (foreground, background, expected) => {
    expect(advisoryIds(withAppearance({ foreground, background }))).toEqual([expected]);
  });

  it.each(['#1b2430', '#1d4ed8', '#14532d'])('%s on white raises none', (foreground) => {
    expect(advisoryIds(withAppearance({ foreground }))).toEqual([]);
  });

  it('flags transparency, short bars, narrow modules and edge spaces', () => {
    expect(advisoryIds(withAppearance({ transparent: true }))).toEqual(['transparent:caution']);
    const base = createDocument('code128', 'A LONGER PIECE OF DATA ');
    expect(advisoryIds({ ...base, size: { moduleWidthMm: 0.18, barHeightMm: 5 } })).toEqual([
      'short-bars:caution',
      'small-module:caution',
      'edge-spaces:caution',
    ]);
    const retail = createDocument('ean13');
    expect(advisoryIds({ ...retail, size: { ...retail.size, barHeightMm: 15 } })).toEqual([
      'short-bars:caution',
    ]);
  });
});
