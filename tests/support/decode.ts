/**
 * Independent verification: ZXing-C++ shares no code with the encoder Striotype uses.
 */
import { Resvg } from '@resvg/resvg-js';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import type { Symbology } from '../../src/lib/barcode/types';

/** ZXing's name for each format it can tell apart. GS1 forms read as their base symbology. */
const ZXING_FORMATS: Partial<Record<Symbology, string>> = {
  code128: 'Code128',
  code39: 'Code39',
  'code39-extended': 'Code39Ext',
  code93: 'Code93',
  codabar: 'Codabar',
  itf: 'ITF',
  telepen: 'TelepenAlpha',
  ean13: 'EAN13',
  ean8: 'EAN8',
  upca: 'UPCA',
  upce: 'UPCE',
  'databar-omni': 'DataBarOmni',
  'databar-stacked': 'DataBarStk',
  'databar-limited': 'DataBarLtd',
  'databar-expanded': 'DataBarExp',
  'databar-expanded-stacked': 'DataBarExpStk',
  qrcode: 'QRCode',
  'micro-qr': 'MicroQRCode',
  datamatrix: 'DataMatrix',
  aztec: 'Aztec',
  pdf417: 'PDF417',
  'micro-pdf417': 'MicroPDF417',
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
export async function decodePng(
  png: Uint8Array,
): Promise<{ symbology: string; format: string; identifier: string; text: string }[]> {
  await prepare();
  const results = await readBarcodes(new Uint8Array(png), { tryInvert: false, tryRotate: false });
  return results.map(({ format, text, symbologyIdentifier }) => {
    const name = format.replace('-', '');
    return {
      symbology: Object.entries(ZXING_FORMATS).find(([, zxing]) => zxing === name)?.[0] ?? name,
      format: name,
      // The AIM symbology identifier, such as ]C1 for GS1-128, shows how the data was marked.
      identifier: symbologyIdentifier,
      text,
    };
  });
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
