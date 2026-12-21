import { num } from '../barcode/render';
import type { RenderedBarcode, Result } from '../barcode/types';
import { isValidHexColour } from '../barcode/validate';
import { MAX_ELEMENTS, PAGE_SIZE, renderContent, within } from './content';
import type {
  Artwork,
  Box,
  Design,
  DesignAdvisory,
  DesignElement,
  DesignProblem,
  Rotation,
  Size,
} from './types';

/** Edges may meet or overlap by this much without counting as covered, in millimetres. */
const TOLERANCE = 0.05;

export interface RenderedDesign extends Size {
  design: Design;
  /** A complete, standalone SVG document sized in millimetres. */
  svg: string;
  barcodes: readonly RenderedBarcode[];
  advisories: readonly DesignAdvisory[];
}

/** The size something takes up on the page once rotated. */
export function rotatedSize({ width, height }: Size, rotation: Rotation): Size {
  return rotation % 180 === 0 ? { width, height } : { width: height, height: width };
}

/** Where an element sits on the page, or `null` while its content can't be drawn. */
export function elementBox({ x, y, rotation, content }: DesignElement): Box | null {
  const artwork = renderContent(content);
  return artwork.ok ? { x, y, ...rotatedSize(artwork.value, rotation) } : null;
}

/** Draws a whole design. This is the only source of previews, downloads and prints. */
export function renderDesign(design: Design): Result<RenderedDesign, DesignProblem[]> {
  const problems = findProblems(design);
  if (problems.length > 0) return { ok: false, error: problems };
  return {
    ok: true,
    value: {
      design,
      width: design.width,
      height: design.height,
      svg: composeSvg(design),
      barcodes: design.elements.flatMap(({ content }) => {
        const artwork = renderContent(content);
        return artwork.ok && artwork.value.barcode ? [artwork.value.barcode] : [];
      }),
      advisories: adviseDesign(design),
    },
  };
}

export function findProblems(design: Design): DesignProblem[] {
  const problems = design.elements.flatMap(({ id, content }) => {
    const artwork = renderContent(content);
    return artwork.ok ? [] : [{ elementId: id, message: artwork.error }];
  });
  const page = (message: string) => problems.push({ elementId: '', message });
  if (!within(design.width, PAGE_SIZE) || !within(design.height, PAGE_SIZE)) {
    page(
      `The page must be between ${String(PAGE_SIZE.min)} and ${String(PAGE_SIZE.max)} mm each way.`,
    );
  }
  if (!isValidHexColour(design.background)) page('Enter the page colour as six hex digits.');
  if (design.elements.length === 0) page('Add something to the page first.');
  if (design.elements.length > MAX_ELEMENTS) {
    page(`A design can hold up to ${String(MAX_ELEMENTS)} items.`);
  }
  return problems;
}

export interface PixelGrid {
  pixelsPerMm: number;
  width: number;
  height: number;
}

/**
 * Builds the SVG. With a pixel grid, the document is sized in pixels and each barcode is moved to
 * the nearest whole pixel, so that its bars start and end on pixel edges.
 */
export function composeSvg(design: Design, grid?: PixelGrid): string {
  const body = design.elements.map(({ content, x, y, rotation }) => {
    const artwork = renderContent(content);
    if (!artwork.ok) return '';
    const snap = (value: number) =>
      grid && artwork.value.barcode
        ? Math.round(value * grid.pixelsPerMm) / grid.pixelsPerMm
        : value;
    return place(artwork.value, snap(x), snap(y), rotation);
  });
  const size = grid
    ? { width: String(grid.width), height: String(grid.height) }
    : { width: `${num(design.width)}mm`, height: `${num(design.height)}mm` };
  // An exact scale matters more than a tidy number here.
  const view = grid
    ? [grid.width / grid.pixelsPerMm, grid.height / grid.pixelsPerMm].map(String)
    : [num(design.width), num(design.height)];
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${view.join(' ')}">`,
    `<path fill="${design.background}" d="M0 0h${view[0] ?? '0'}v${view[1] ?? '0'}H0z"/>`,
    ...body,
    '</svg>\n',
  ].join('\n');
}

/**
 * A design's artwork without its outer SVG element, in millimetres, for placing on a sheet of
 * labels. Call it only for a design that `renderDesign` accepts.
 */
export function designBody(design: Design): string {
  return [
    `<path fill="${design.background}" d="M0 0h${num(design.width)}v${num(design.height)}H0z"/>`,
    ...design.elements.map(({ content, x, y, rotation }) => {
      const artwork = renderContent(content);
      return artwork.ok ? place(artwork.value, x, y, rotation) : '';
    }),
  ].join('\n');
}

/** One element's artwork as a standalone SVG, for the canvas. */
export function elementSvg(artwork: Artwork, rotation: Rotation): string {
  const { width, height } = rotatedSize(artwork, rotation);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}mm" height="${num(height)}mm" viewBox="0 0 ${String(width)} ${String(height)}">${place(artwork, 0, 0, rotation)}</svg>`;
}

function place({ width, height, markup }: Artwork, x: number, y: number, rotation: Rotation) {
  const turned = {
    0: [x, y],
    90: [x + height, y],
    180: [x + width, y + height],
    270: [x, y + width],
  }[rotation];
  const turn = rotation === 0 ? '' : ` rotate(${String(rotation)})`;
  return `<g transform="translate(${turned.map(String).join(' ')})${turn}">${markup}</g>`;
}

/** The area around everything on the page. */
export function contentBounds(elements: readonly DesignElement[]): Box | null {
  const boxes = elements.map(elementBox).filter((box) => box !== null);
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
}

/** Advice about the barcodes themselves, and about what has been placed around them. */
export function adviseDesign({ elements, width, height }: Design): DesignAdvisory[] {
  return elements.flatMap((element, index) => {
    const artwork = renderContent(element.content);
    const box = elementBox(element);
    if (!artwork.ok || !artwork.value.barcode || !box) return [];
    const elementId = element.id;
    const { advisories, document } = artwork.value.barcode;
    const found: DesignAdvisory[] = advisories.map((advisory) => ({ ...advisory, elementId }));

    if (
      box.x < -TOLERANCE ||
      box.y < -TOLERANCE ||
      box.x + box.width > width + TOLERANCE ||
      box.y + box.height > height + TOLERANCE
    ) {
      found.push({
        elementId,
        id: 'off-page',
        severity: 'serious',
        message: 'Part of this barcode, or the clear space around it, is off the page.',
      });
    }
    // Anything in front can hide bars. Behind a transparent barcode, anything shows through.
    const others = elements.filter(
      (_, position) => position > index || (position < index && document.appearance.transparent),
    );
    if (others.some((other) => inkBoxes(other).some((ink) => overlaps(ink, box)))) {
      found.push({
        elementId,
        id: 'covered',
        severity: 'serious',
        message: 'Something overlaps this barcode or the clear space around it. Move them apart.',
      });
    }
    return found;
  });
}

/** The parts of an element that hold ink. A frame is four thin strips, not a solid block. */
function inkBoxes(element: DesignElement): Box[] {
  const box = elementBox(element);
  if (!box) return [];
  const { content } = element;
  if (content.kind !== 'shape' || content.shape !== 'rectangle' || content.fill !== null) {
    return [box];
  }
  const line = content.strokeWidth;
  const { x, y, width, height } = box;
  return [
    { x, y, width, height: line },
    { x, y: y + height - line, width, height: line },
    { x, y, width: line, height },
    { x: x + width - line, y, width: line, height },
  ];
}

function overlaps(a: Box, b: Box): boolean {
  return (
    a.x + a.width > b.x + TOLERANCE &&
    b.x + b.width > a.x + TOLERANCE &&
    a.y + a.height > b.y + TOLERANCE &&
    b.y + b.height > a.y + TOLERANCE
  );
}
