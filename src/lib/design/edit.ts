/** Pure operations behind the editor's handles and controls. */
import { createDocument } from '../barcode/defaults';
import { clamp, FORMATS, minimumBarHeight, roundTo, type Range } from '../barcode/formats';
import type { BarcodeDocument, BarcodeSize, Symbology } from '../barcode/types';
import { ELEMENT_SIZE, FONT_SIZE, PAGE_SIZE } from './content';
import { contentBounds } from './render';
import type { Artwork, Box, Content, Design, Size } from './types';

/** Switches format, keeping the user's data even if it needs correcting there. */
export function changeFormat(document: BarcodeDocument, symbology: Symbology): BarcodeDocument {
  if (document.symbology === symbology) return document;
  const untouched = document.data === FORMATS[document.symbology].example;
  const next = createDocument(symbology, untouched ? FORMATS[symbology].example : document.data);
  return { ...next, appearance: { ...document.appearance } };
}

export function resetSettings({ symbology, data }: BarcodeDocument): BarcodeDocument {
  return createDocument(symbology, data);
}

/** Scales module width and bar height together, keeping any height adjustment in proportion. */
export function magnify(symbology: Symbology, from: BarcodeSize, percent: number): BarcodeSize {
  const { nominal, moduleWidthMm: widths, barHeightMm: heights } = FORMATS[symbology];
  if (!nominal) return from;
  const moduleWidthMm = roundTo((nominal.moduleWidthMm * percent) / 100, 4);
  if (moduleWidthMm < widths.min || moduleWidthMm > widths.max) return { ...from, moduleWidthMm };
  const height = (from.barHeightMm * moduleWidthMm) / from.moduleWidthMm;
  return { moduleWidthMm, barHeightMm: clamp(roundTo(height, 2), heights) };
}

/** What can be dragged: the right edge, the bottom edge, or the corner, in the content's own axes. */
export type Handle = 'width' | 'height' | 'both';

export function handlesFor(content: Content): readonly Handle[] {
  switch (content.kind) {
    case 'barcode':
      return FORMATS[content.document.symbology].kind === 'linear' ? ['height', 'both'] : ['both'];
    case 'text':
      return ['width', 'both'];
    case 'shape':
      return content.shape === 'line' ? ['width'] : ['width', 'height', 'both'];
    case 'image':
      return ['both'];
  }
}

/**
 * Resizes content towards a target size. Barcodes change only through their bar width and height,
 * within the limits of the format, so they can't be stretched out of shape.
 */
export function resizeContent(
  content: Content,
  from: Artwork,
  handle: Handle,
  target: Size,
): Content {
  switch (content.kind) {
    case 'barcode': {
      if (!from.barcode) return content;
      const { document } = content;
      const format = FORMATS[document.symbology];
      const original = from.barcode.document.size;
      let size: BarcodeSize;
      if (handle === 'height') {
        const barHeightMm = clamp(
          roundTo(original.barHeightMm + target.height - from.height, 1),
          heightRange(document.symbology, original.moduleWidthMm),
        );
        size = { ...original, barHeightMm };
      } else {
        const scale = target.width / from.width;
        if (format.nominal) {
          const percent = (width: number) => (width / (format.nominal?.moduleWidthMm ?? 1)) * 100;
          size = magnify(
            document.symbology,
            original,
            clamp(Math.round(percent(original.moduleWidthMm) * scale), {
              min: Math.ceil(percent(format.moduleWidthMm.min) - 1e-6),
              max: Math.floor(percent(format.moduleWidthMm.max) + 1e-6),
            }),
          );
        } else {
          const moduleWidthMm = clamp(
            roundTo(original.moduleWidthMm * scale, 2),
            format.moduleWidthMm,
          );
          const height = (original.barHeightMm * moduleWidthMm) / original.moduleWidthMm;
          size = {
            moduleWidthMm,
            barHeightMm: clamp(roundTo(height, 1), heightRange(document.symbology, moduleWidthMm)),
          };
        }
      }
      return { ...content, document: { ...document, size } };
    }
    case 'text': {
      const width = clamp(roundTo(target.width, 1), { ...ELEMENT_SIZE, min: 2 });
      if (handle === 'width') return { ...content, width };
      const fontSize = clamp(roundTo((content.fontSize * width) / from.width, 1), FONT_SIZE);
      // Moves in step with the letters, so lines keep breaking in the same places.
      return { ...content, fontSize, width: (from.width * fontSize) / content.fontSize };
    }
    case 'shape': {
      const limits = { ...ELEMENT_SIZE, min: 1 };
      return {
        ...content,
        ...(handle !== 'height' && { width: clamp(roundTo(target.width, 1), limits) }),
        ...(handle !== 'width' && { height: clamp(roundTo(target.height, 1), limits) }),
      };
    }
    case 'image': {
      const most = Math.min(ELEMENT_SIZE.max, ELEMENT_SIZE.max / content.ratio);
      return { ...content, width: clamp(roundTo(target.width, 1), { min: 2, max: most }) };
    }
  }
}

/** Sizes the page to its content and moves the content to the corner. */
export function fitPage(design: Design): Design {
  const bounds = contentBounds(design.elements);
  if (!bounds) return design;
  return {
    ...design,
    width: clamp(bounds.width, PAGE_SIZE),
    height: clamp(bounds.height, PAGE_SIZE),
    elements:
      bounds.x === 0 && bounds.y === 0
        ? design.elements
        : design.elements.map((element) => ({
            ...element,
            x: tidy(element.x - bounds.x),
            y: tidy(element.y - bounds.y),
          })),
  };
}

/** Removes floating-point noise from a position. */
export function tidy(value: number): number {
  return roundTo(value, 4);
}

export interface Snap {
  x: number;
  y: number;
  /** Positions of the lines the element has caught on, for drawing guides. */
  guides: { vertical: number[]; horizontal: number[] };
}

/** Pulls a moving box towards the page's edges and centre, and those of other elements. */
export function snapBox(box: Box, page: Size, others: readonly Box[], distance: number): Snap {
  const axis = (start: number, length: number, limit: number, spans: [number, number][]) => {
    const lines = [0, limit / 2, limit, ...spans.flatMap(([a, b]) => [a, a + b / 2, a + b])];
    let best = { offset: 0, gap: distance, line: undefined as number | undefined };
    for (const line of lines) {
      for (const point of [start, start + length / 2, start + length]) {
        const gap = Math.abs(line - point);
        if (gap < best.gap) best = { offset: line - point, gap, line };
      }
    }
    return { position: tidy(start + best.offset), line: best.line };
  };
  const horizontal = axis(
    box.x,
    box.width,
    page.width,
    others.map(({ x, width }) => [x, width]),
  );
  const vertical = axis(
    box.y,
    box.height,
    page.height,
    others.map(({ y, height }) => [y, height]),
  );
  return {
    x: horizontal.position,
    y: vertical.position,
    guides: {
      vertical: horizontal.line === undefined ? [] : [horizontal.line],
      horizontal: vertical.line === undefined ? [] : [vertical.line],
    },
  };
}

/** Bar heights a format allows at a module width, rounded up to a tenth of a millimetre. */
function heightRange(symbology: Symbology, moduleWidthMm: number): Range {
  const { barHeightMm } = FORMATS[symbology];
  const lowest = Math.ceil(minimumBarHeight(symbology, moduleWidthMm) * 10) / 10;
  return { min: Math.min(barHeightMm.max, lowest), max: barHeightMm.max };
}
