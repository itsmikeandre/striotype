import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { createDocument } from '../../src/lib/barcode/defaults';
import { withPngResolution } from '../../src/lib/barcode/png';
import { renderBarcode } from '../../src/lib/barcode/render';
import type { BarcodeDocument } from '../../src/lib/barcode/types';
import { decodePng, rasteriseSvg } from '../support/decode';

function render(document: BarcodeDocument) {
  const result = renderBarcode(document);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('raster output', () => {
  it('rasterises with no blended pixels at bar edges', () => {
    const document = createDocument('code128');
    const hidden = { ...document, appearance: { ...document.appearance, showText: false } };
    const { pixels, width, height } = rasteriseSvg(render(hidden).svg, 4);
    const row = Math.floor(height / 2) * width * 4;
    const values = new Set<number>();
    for (let x = 0; x < width; x++) values.add(pixels[row + x * 4] ?? -1);
    expect([...values].sort((a, b) => a - b)).toEqual([0, 255]);
  });
});

describe('PNG resolution metadata', () => {
  it('inserts a valid pHYs chunk after the header', async () => {
    const original = rasteriseSvg(render(createDocument('code128')).svg).png;
    const tagged = withPngResolution(original, 600);
    const view = new DataView(tagged.buffer);
    expect(new TextDecoder().decode(tagged.subarray(37, 41))).toBe('pHYs');
    expect(view.getUint32(41)).toBe(23622);
    expect(view.getUint32(45)).toBe(23622);
    expect(tagged[49]).toBe(1);
    expect(view.getUint32(50)).toBe(crc32(tagged.subarray(37, 50)));
    expect((await decodePng(tagged))[0]?.text).toBe('ITEM-001');
  });

  it('refuses anything that is not a PNG', () => {
    expect(() => withPngResolution(new Uint8Array(100), 300)).toThrow('Not a PNG');
  });
});
