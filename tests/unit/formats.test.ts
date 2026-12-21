/**
 * Every format in the registry, checked by an independent decoder. ZXing-C++ shares no code with
 * the encoder, so a match shows the bars, quiet zones and data are right, not just that bwip-js ran.
 */
import { describe, expect, it } from 'vitest';
import { createDocument } from '../../src/lib/barcode/defaults';
import { FORMATS, SYMBOLOGIES } from '../../src/lib/barcode/formats';
import { renderBarcode } from '../../src/lib/barcode/render';
import type { BarcodeDocument, RenderedBarcode, Symbology } from '../../src/lib/barcode/types';
import { decodePng, rasteriseSvg } from '../support/decode';

function render(document: BarcodeDocument): RenderedBarcode {
  const result = renderBarcode(document);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/** Data, what a scanner should report, its ZXing format and AIM identifier prefix. */
const CASES: readonly [Symbology, string, string, string, string][] = [
  ['ean13', '5901234123457', '5901234123457', 'EAN13', ']E0'],
  ['ean8', '9501234', '95012346', 'EAN8', ']E4'],
  ['upca', '036000291452', '0036000291452', 'EAN13', ']E0'],
  ['upce', '0123456', '0012345000065', 'UPCE', ']E0'],
  ['upce', '01234565', '0012345000065', 'UPCE', ']E0'],
  ['code128', 'ITEM-001', 'ITEM-001', 'Code128', ']C0'],
  ['code39', 'PART-42', 'PART-42', 'Code39', ']A'],
  ['code39-extended', 'Part-42a!', 'Part-42a!', 'Code39Ext', ']A4'],
  ['code93', 'BOX-9301', 'BOX-9301', 'Code93', ']G0'],
  ['code93', 'box 93 #a', 'box 93 #a', 'Code93', ']G0'],
  ['codabar', 'A40156B', 'A40156B', 'Codabar', ']F0'],
  ['codabar', 'C12-34$5:6/7.8+9D', 'C12-34$5:6/7.8+9D', 'Codabar', ']F0'],
  ['itf', '12345678', '12345678', 'ITF', ']I0'],
  ['itf', '0012', '0012', 'ITF', ']I0'],
  ['telepen', 'LIB-2041', 'LIB-2041', 'TelepenAlpha', ']B0'],
  [
    'gs1-128',
    '(01)09521234543213(17)261231(10)LOT42',
    '(01)09521234543213(17)261231(10)LOT42',
    'Code128',
    ']C1',
  ],
  ['gs1-128', '(00)095012345678901237', '(00)095012345678901237', 'Code128', ']C1'],
  ['gs1-128', '(10)AB-12/x(21)S1', '(10)AB-12/x(21)S1', 'Code128', ']C1'],
  ['itf14', '0952123454321', '09521234543213', 'ITF', ']I1'],
  ['itf14', '19521234543210', '19521234543210', 'ITF', ']I1'],
  [
    'gs1-datamatrix',
    '(01)09521234543213(17)261231(10)LOT42',
    '(01)09521234543213(17)261231(10)LOT42',
    'DataMatrix',
    ']d2',
  ],
  ['gs1-qr', '(01)09521234543213(10)LOT42', '(01)09521234543213(10)LOT42', 'QRCode', ']Q3'],
  [
    'gs1-digital-link-qr',
    'https://example.com/01/09521234543213/10/LOT42',
    'https://example.com/01/09521234543213/10/LOT42',
    'QRCode',
    ']Q1',
  ],
  [
    'gs1-digital-link-datamatrix',
    'https://example.com/01/09521234543213',
    'https://example.com/01/09521234543213',
    'DataMatrix',
    ']d1',
  ],
  ['qrcode', 'https://example.com', 'https://example.com', 'QRCode', ']Q1'],
  ['micro-qr', 'A12-345', 'A12-345', 'MicroQRCode', ']Q1'],
  ['micro-qr', '0123456789', '0123456789', 'MicroQRCode', ']Q1'],
  ['datamatrix', 'SN-2026-000417', 'SN-2026-000417', 'DataMatrix', ']d1'],
  ['datamatrix', 'Line one\nLine two', 'Line one\nLine two', 'DataMatrix', ']d1'],
  ['datamatrix-rectangular', 'SN-417', 'SN-417', 'DataMatrix', ']d1'],
  ['aztec', 'TICKET-0042', 'TICKET-0042', 'Aztec', ']z0'],
  ['pdf417', 'ORDER 2026-117 / 4 CARTONS', 'ORDER 2026-117 / 4 CARTONS', 'PDF417', ']L2'],
  ['micro-pdf417', 'BATCH 42', 'BATCH 42', 'MicroPDF417', ']L2'],
  ['databar-omni', '0952123454321', '(01)09521234543213', 'DataBarOmni', ']e0'],
  ['databar-stacked', '09521234543213', '(01)09521234543213', 'DataBarStk', ']e0'],
  ['databar-stacked-omni', '09521234543213', '(01)09521234543213', 'DataBarStk', ']e0'],
  ['databar-limited', '09521234543213', '(01)09521234543213', 'DataBarLtd', ']e0'],
  [
    'databar-expanded',
    '(01)09521234543213(3103)001250',
    '(01)09521234543213(3103)001250',
    'DataBarExp',
    ']e0',
  ],
  [
    'databar-expanded-stacked',
    '(01)09521234543213(15)260630(10)LOT42',
    '(01)09521234543213(15)260630(10)LOT42',
    'DataBarExpStk',
    ']e0',
  ],
  ['isbn', '978-0-306-40615-7', '9780306406157', 'EAN13', ']E0'],
  ['isbn', '978-0-306-40615', '9780306406157', 'EAN13', ']E0'],
  ['issn', '0317-8471', '9770317847001', 'EAN13', ']E0'],
  ['issn', '0317-8471 05', '9770317847056', 'EAN13', ']E0'],
  ['ismn', '979-0-2600-0043-8', '9790260000438', 'EAN13', ']E0'],
  ['ismn', '979-0-2600-0043', '9790260000438', 'EAN13', ']E0'],
];

describe('every format', () => {
  it('has a test case', () => {
    const tested = new Set(CASES.map(([symbology]) => symbology));
    expect(SYMBOLOGIES.filter((symbology) => !tested.has(symbology))).toEqual([]);
  });

  it.each(SYMBOLOGIES)('%s draws its own example', (symbology) => {
    expect(renderBarcode(createDocument(symbology)).ok).toBe(true);
  });

  it.each(CASES)(
    '%s %j reads back as %j',
    async (symbology, data, expected, format, identifier) => {
      const { svg } = render(createDocument(symbology, data));
      const results = await decodePng(rasteriseSvg(svg).png);
      expect(results).toHaveLength(1);
      expect(results[0]?.text).toBe(expected);
      expect(results[0]?.format).toBe(format);
      expect(results[0]?.identifier.startsWith(identifier)).toBe(true);
    },
  );

  it.each(SYMBOLOGIES)('%s keeps its geometry on whole modules', (symbology) => {
    const { layout } = render(createDocument(symbology));
    const whole = (value: number) => Math.abs(value - Math.round(value)) < 1e-6;
    expect(whole(layout.width) && whole(layout.height)).toBe(true);
    for (const bar of layout.bars) expect(whole(bar.width * 2)).toBe(true);
    const numbers = (layout.path.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    if (FORMATS[symbology].kind !== 'linear') expect(numbers.every(whole)).toBe(true);
  });
});
