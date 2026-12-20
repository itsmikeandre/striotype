/**
 * Independent verification: ZXing-C++ shares no code with the encoder Striotype uses.
 */
import { Resvg } from '@resvg/resvg-js';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import type { Symbology } from '../../src/lib/barcode/types';

const ZXING_FORMATS: Record<Symbology, string> = {
  code128: 'Code128',
  code39: 'Code39',
  ean13: 'EAN13',
  upca: 'UPCA',
  qrcode: 'QRCode',
};

let ready: Promise<unknown> | undefined;

function prepare() {
  ready ??= (async () => {
    const path = createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm');
    const wasm = await readFile(path);
    await prepareZXingModule({
      overrides: { wasmBinary: new Uint8Array(wasm).buffer },
      fireImmediately: true,
    });
  })();
  return ready;
}

/** Decodes a PNG, returning the format and text of every barcode found. */
export async function decodePng(png: Uint8Array): Promise<{ symbology: string; text: string }[]> {
  await prepare();
  const results = await readBarcodes(new Uint8Array(png), { tryInvert: false, tryRotate: false });
  return results.map(({ format, text }) => ({
    symbology:
      Object.entries(ZXING_FORMATS).find(([, name]) => name === format.replace('-', ''))?.[0] ??
      format,
    text,
  }));
}

/** Rasterises an SVG with resvg (not a browser) at a whole number of pixels per module. */
export function rasteriseSvg(svg: string, pixelsPerModule = 4) {
  const viewBox = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
  if (!viewBox) throw new Error('No whole-number viewBox.');
  const [width, height] = [Number(viewBox[1]), Number(viewBox[2])];
  const image = new Resvg(
    svg.replace(
      /width="[\d.]+mm" height="[\d.]+mm"/,
      `width="${String(width)}" height="${String(height)}"`,
    ),
    { fitTo: { mode: 'width', value: width * pixelsPerModule }, font: { loadSystemFonts: false } },
  ).render();
  return { png: image.asPng(), pixels: image.pixels, width: image.width, height: image.height };
}
