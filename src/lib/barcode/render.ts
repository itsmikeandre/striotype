import { advise } from './advise';
import { encodeSymbol, type EncodedSymbol } from './encode';
import { FORMATS } from './formats';
import type {
  Bar,
  BarcodeDocument,
  BarcodeLayout,
  RenderedBarcode,
  Result,
  ValidatedBarcode,
} from './types';
import { validateDocument } from './validate';

/** Margin above the bars and below the bars or text, in modules. */
const VERTICAL_MARGIN = 2;

interface PlacedSymbol {
  layout: BarcodeLayout;
  /** Where the encoder's own origin lands on the artboard. */
  origin: { x: number; y: number };
}

/** Validates a document and produces its artwork. The only way to obtain Striotype SVG. */
export function renderBarcode(document: BarcodeDocument): Result<RenderedBarcode> {
  const validated = validateDocument(document);
  if (!validated.ok) return validated;

  try {
    const symbol = encodeSymbol(validated.value);
    if (textTouchesBars(symbol)) {
      return {
        ok: false,
        error: {
          code: 'font-touches-bars',
          field: 'font',
          message:
            'Text in this font runs into the bars. Choose another font, or turn off readable text.',
        },
      };
    }
    return { ok: true, value: compose(validated.value, symbol) };
  } catch {
    // Encoder messages are written for PostScript developers and may quote the data.
    return {
      ok: false,
      error: {
        code: 'render-failed',
        field: 'output',
        message: "This barcode couldn't be drawn. Change the data or reset the settings.",
      },
    };
  }
}

/** Unusual fonts can draw far outside the space set aside for text, which would spoil the bars. */
function textTouchesBars({ bars, text }: EncodedSymbol): boolean {
  const shapes = text.paths.flatMap((path) => path.split('M').slice(1));
  return shapes.some((shape) => {
    const numbers = (shape.match(/-?[\d.]+/g) ?? []).map((value) => Number(value) * text.scale);
    const xs = numbers.filter((_, index) => index % 2 === 0);
    const ys = numbers.filter((_, index) => index % 2 === 1);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    return bars.some(
      (bar) =>
        left < bar.x + bar.width && right > bar.x && top < bar.y + bar.height && bottom > bar.y,
    );
  });
}

function compose(barcode: ValidatedBarcode, symbol: EncodedSymbol): RenderedBarcode {
  const { appearance, size } = barcode.document;
  const { layout, origin } = place(barcode, symbol);
  const widthMm = layout.width * size.moduleWidthMm;
  const heightMm = layout.height * size.moduleWidthMm;

  // Colours were checked against a strict pattern and every other value here is a number or
  // encoder output, so no user-supplied text reaches the markup.
  const body: string[] = [];
  if (!appearance.transparent) {
    body.push(
      `<path fill="${appearance.background}" d="M0 0h${num(layout.width)}v${num(layout.height)}H0z"/>`,
    );
  }
  body.push(
    `<path fill="${appearance.foreground}" shape-rendering="crispEdges" fill-rule="evenodd" d="${layout.path}"/>`,
  );
  if (symbol.text.paths.length > 0) {
    const transform = `translate(${num(origin.x)} ${num(origin.y)}) scale(${String(symbol.text.scale)})`;
    body.push(
      `<g fill="${appearance.foreground}" fill-rule="evenodd" transform="${transform}">${symbol.text.paths.map((d) => `<path d="${d}"/>`).join('')}</g>`,
    );
  }

  const markup = body.join('\n');
  return {
    ...barcode,
    markup,
    svg: [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${num(widthMm)}mm" height="${num(heightMm)}mm" viewBox="0 0 ${num(layout.width)} ${num(layout.height)}">`,
      markup,
      '</svg>\n',
    ].join('\n'),
    layout,
    widthMm,
    heightMm,
    advisories: advise(barcode, layout),
  };
}

/**
 * Places the encoder's geometry on an artboard. Bars are moved as one block and never resized.
 * The artboard is a whole number of modules each way, so any whole number of pixels per module
 * gives a raster with no partial pixels at the side of a bar.
 */
function place({ document }: ValidatedBarcode, symbol: EncodedSymbol): PlacedSymbol {
  const { quietZone } = FORMATS[document.symbology];
  const { extraPadding } = document.appearance;
  const corners = [
    ...symbol.bars.flatMap((bar) => [bar, { x: bar.x + bar.width, y: bar.y + bar.height }]),
    ...symbol.outlines.flat(),
  ];
  if (corners.length === 0) throw new Error('The encoder returned nothing to draw.');

  const barsLeft = Math.min(...corners.map(({ x }) => x));
  const barsRight = Math.max(...corners.map(({ x }) => x));
  const barsBottom = Math.max(...corners.map(({ y }) => y));

  // Text can be wider than the bars, so take whichever needs more room on each side.
  const left = Math.ceil(Math.max(quietZone.left, barsLeft)) + extraPadding;
  const right = Math.max(quietZone.right, symbol.width - barsRight) + extraPadding;
  const top = Math.max(VERTICAL_MARGIN, quietZone.top) + extraPadding;
  const bottom = Math.max(VERTICAL_MARGIN, quietZone.bottom) + extraPadding;

  const origin = { x: left - barsLeft, y: top };
  const barsWidth = barsRight - barsLeft;
  const bars = symbol.bars.map((bar): Bar => ({
    ...bar,
    x: bar.x + origin.x,
    y: bar.y + origin.y,
  }));

  return {
    origin,
    layout: {
      width: Math.ceil(left + barsWidth + right),
      height: Math.ceil(top + Math.max(symbol.height, barsBottom) + bottom),
      symbol: { x: left, y: top, width: barsWidth, height: barsBottom },
      quietZone,
      bars,
      path: [
        ...bars.map(barPath),
        ...symbol.outlines.map(
          (points) =>
            `M${points.map(({ x, y }) => `${num(x + origin.x)} ${num(y + origin.y)}`).join('L')}z`,
        ),
      ].join(''),
    },
  };
}

function barPath({ x, y, width, height }: Bar): string {
  return `M${num(x)} ${num(y)}h${num(width)}v${num(height)}h${num(-width)}z`;
}

/** Formats a number for SVG without floating-point noise. */
export function num(value: number): string {
  return String(Math.round(value * 1e4) / 1e4);
}
