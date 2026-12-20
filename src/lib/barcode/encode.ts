import {
  code128,
  code39,
  drawingSVG,
  ean13,
  qrcode,
  upca,
  type DrawingContext,
  type RenderOptions,
} from '@bwip-js/generic';
import type { Bar, TextSize, ValidatedBarcode } from './types';

/**
 * Encoder units per module. Any even number keeps bar edges on whole units; a larger one gives
 * the glyph outlines more precision.
 */
const UNITS = 16;

/** The encoder draws each square of a matrix symbol two scale units wide. */
const MATRIX_UNITS = UNITS * 2;

/** The encoder takes heights in millimetres but works at 72 units per inch. */
const ENCODER_UNITS_PER_MM = 72 / 25.4;

/** Glyph cell size, in modules. */
const TEXT_SIZES: Readonly<Record<TextSize, number>> = { small: 8, standard: 10, large: 13 };

/** Geometry exactly as the encoder placed it, in modules, before any margin is added. */
export interface EncodedSymbol {
  bars: Bar[];
  /** The squares of a matrix symbol, as closed outlines. Empty for linear symbols. */
  outlines: { x: number; y: number }[][];
  /** Full extent, including human-readable text that overhangs the bars. */
  width: number;
  height: number;
  /** Outlined text as SVG path data in encoder units, and the factor converting it to modules. */
  text: { paths: string[]; scale: number };
}

/** Runs the encoder. Throws if it rejects the data. */
export function encodeSymbol({ document, encodedValue }: ValidatedBarcode): EncodedSymbol {
  const { moduleWidthMm, barHeightMm } = document.size;
  const options: RenderOptions = {
    bcid: document.symbology,
    text: document.data,
    scale: UNITS,
    height: barHeightMm / moduleWidthMm / ENCODER_UNITS_PER_MM,
    includetext: document.appearance.showText,
    textfont: document.appearance.font,
  };

  switch (document.symbology) {
    case 'code128':
      return code128({ ...options, textsize: TEXT_SIZES[document.textSize] }, capture());
    case 'code39':
      return code39(
        {
          ...options,
          textsize: TEXT_SIZES[document.textSize],
          includecheck: document.checkCharacter,
          includecheckintext: document.checkCharacter,
        },
        capture(),
      );
    case 'ean13':
      return ean13({ ...options, text: encodedValue }, capture());
    case 'upca':
      return upca({ ...options, text: encodedValue }, capture());
    case 'qrcode': {
      const matrix: RenderOptions & { eclevel: string } = {
        bcid: 'qrcode',
        text: document.data,
        scale: UNITS,
        eclevel: document.errorCorrection,
      };
      return qrcode(matrix, capture(MATRIX_UNITS));
    }
  }
}

/**
 * A drawing context that records bars as rectangles and squares as outlines. Text is delegated to the encoder's own SVG
 * context, which measures it and converts it to outlines.
 */
function capture(units = UNITS): DrawingContext<EncodedSymbol> {
  const lettering = drawingSVG();
  const bars: Bar[] = [];
  const outlines: EncodedSymbol['outlines'] = [];
  let width = 0;
  let height = 0;

  const unsupported = () => {
    throw new Error('The encoder drew something unexpected.');
  };

  return {
    setopts(options) {
      lettering.setopts?.(options);
    },
    scale: (x, y) => lettering.scale(x, y),
    measure: (...args) => lettering.measure(...args),
    init(w, h) {
      width = w / units;
      height = h / units;
      lettering.init(w, h);
    },
    line(x0, y0, x1, y1, lineWidth) {
      if (x0 !== x1) unsupported();
      const top = Math.min(y0, y1);
      // The encoder's end point is inclusive, so a line from 0 to 9 is 10 units tall.
      const bottom = Math.max(y0, y1) + 1;
      bars.push({
        x: (x0 - lineWidth / 2) / UNITS,
        y: top / UNITS,
        width: lineWidth / UNITS,
        height: (bottom - top) / UNITS,
      });
    },
    text(...args) {
      lettering.text(...args);
    },
    polygon(points) {
      outlines.push(points.map(([x, y]) => ({ x: x / units, y: y / units })));
    },
    hexagon: unsupported,
    ellipse: unsupported,
    fill: () => undefined,
    end() {
      const paths = [...lettering.end().matchAll(/ d="([^"]+)"/g)].map((match) => match[1] ?? '');
      return { bars, outlines, width, height, text: { paths, scale: 1 / UNITS } };
    },
  };
}
