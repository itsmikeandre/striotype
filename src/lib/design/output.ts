/** Plans for turning a design into pixels or pages, and the names of the files. */
import { MAX_PNG_PIXELS, MAX_PNG_SIDE } from '../barcode/png';
import type { Result } from '../barcode/types';
import type { PixelGrid, RenderedDesign } from './render';
import type { Size } from './types';

const MM_PER_INCH = 25.4;

/** Label printers commonly print at 203 or 300 dpi. */
export const RESOLUTIONS = [203, 300, 600, 1200] as const;
export type Resolution = (typeof RESOLUTIONS)[number];
export const DEFAULT_RESOLUTION: Resolution = 600;

/** How far the resolution may move from the one asked for, to fit the bars to whole pixels. */
const LEEWAY = 0.1;
/** Parts of a pixel that a bar may be out by and still land on the right edges. */
const EXACT = 0.02;

export interface PngPlan extends PixelGrid {
  dpi: number;
  /** Every bar in the design is a whole number of pixels wide. */
  exact: boolean;
}

/**
 * Picks the resolution, near the one asked for, that fits bars to whole pixels best. Without that
 * some bars come out a pixel wider than others.
 */
export function planPng(
  { width, height, barcodes }: Pick<RenderedDesign, 'width' | 'height' | 'barcodes'>,
  target: Resolution,
): Result<PngPlan, string> {
  const modules = [...new Set(barcodes.map(({ document }) => document.size.moduleWidthMm))];
  // Label printers at 203 dpi have exactly 8 dots per millimetre.
  const wanted = target === 203 ? 8 : target / MM_PER_INCH;

  let best = { pixelsPerMm: wanted, error: modules.length === 0 ? 0 : Infinity };
  for (const module of modules) {
    const nearest = Math.round(module * wanted);
    for (let pixels = Math.max(1, nearest - 3); pixels <= nearest + 3; pixels++) {
      const pixelsPerMm = pixels / module;
      const moved = Math.abs(pixelsPerMm / wanted - 1);
      // A single very narrow bar may need a bigger move to reach a whole pixel.
      if (moved > LEEWAY && !(modules.length === 1 && pixels === Math.max(1, nearest))) continue;
      const error = Math.max(
        ...modules.map((other) => {
          const size = other * pixelsPerMm;
          return size < 0.5 ? 1 : Math.abs(size - Math.round(size));
        }),
      );
      const closer = moved < Math.abs(best.pixelsPerMm / wanted - 1);
      if (error < best.error - 1e-6 || (error < best.error + 1e-6 && closer)) {
        best = { pixelsPerMm, error };
      }
    }
  }

  const { pixelsPerMm, error } = best;
  const plan = {
    pixelsPerMm,
    width: Math.max(1, Math.round(width * pixelsPerMm)),
    height: Math.max(1, Math.round(height * pixelsPerMm)),
    dpi: pixelsPerMm * MM_PER_INCH,
    exact: error <= EXACT,
  };
  if (
    Math.max(plan.width, plan.height) > MAX_PNG_SIDE ||
    plan.width * plan.height > MAX_PNG_PIXELS
  ) {
    return {
      ok: false,
      error: `A ${String(target)} dpi PNG of this design is too large for browsers to create. Choose a lower resolution, or download the SVG.`,
    };
  }
  return { ok: true, value: plan };
}

export type PrintTarget = 'sheet' | 'label';

export interface PrintPlan {
  /** Value for the CSS `size` of the printed page. */
  page: string;
  marginMm: number;
}

/** Space inside 10 mm margins that both A4 and US Letter have, in millimetres. */
const PRINTABLE = { short: 190, long: 257 };

/** Fits a design on paper at its true size. It is never scaled down to make it fit. */
export function planPrint({ width, height }: Size, target: PrintTarget): Result<PrintPlan, string> {
  if (target === 'label') {
    return { ok: true, value: { page: `${String(width)}mm ${String(height)}mm`, marginMm: 0 } };
  }
  if (width <= PRINTABLE.short && height <= PRINTABLE.long) {
    return { ok: true, value: { page: 'portrait', marginMm: 10 } };
  }
  if (width <= PRINTABLE.long && height <= PRINTABLE.short) {
    return { ok: true, value: { page: 'landscape', marginMm: 10 } };
  }
  return { ok: false, error: 'Too large to print on one sheet. Make the page smaller.' };
}

const MAX_NAME_LENGTH = 60;
/** Windows refuses these, with or without an extension. */
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

/**
 * A name that is safe on Windows, macOS and Linux. A design without a name is called after its
 * only barcode, if it has just one.
 */
export function designFilename(
  { design, barcodes }: Pick<RenderedDesign, 'design' | 'barcodes'>,
  extension: string,
): string {
  const [barcode] = barcodes;
  const only = design.elements.length === 1 ? barcode : undefined;
  const named = safe(design.name);
  let name = named || 'striotype-design';
  if (!named && only) {
    name = [only.document.symbology, safe(only.encodedValue)].filter(Boolean).join('-');
  }
  return `${RESERVED.test(name) ? `design-${name}` : name}.${extension}`;
}

function safe(text: string): string {
  return text
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .slice(0, MAX_NAME_LENGTH)
    .replace(/^[-.]+|[-.]+$/g, '');
}
