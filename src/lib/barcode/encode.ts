import * as bwip from '@bwip-js/generic';
import type { DrawingContext, RenderOptions } from '@bwip-js/generic';
import { FORMATS, type EncoderId } from './formats';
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

type Encoder = (options: RenderOptions, drawing: DrawingContext<EncodedSymbol>) => EncodedSymbol;

/** Only the encoders in the registry are reachable, by name, so data never chooses one. */
const ENCODERS: Readonly<Record<EncoderId, Encoder>> = {
  code128: bwip.code128,
  code39: bwip.code39,
  code39ext: bwip.code39ext,
  code93ext: bwip.code93ext,
  rationalizedCodabar: bwip.rationalizedCodabar,
  interleaved2of5: bwip.interleaved2of5,
  itf14: bwip.itf14,
  telepen: bwip.telepen,
  ean13: bwip.ean13,
  ean8: bwip.ean8,
  upca: bwip.upca,
  upce: bwip.upce,
  isbn: bwip.isbn,
  issn: bwip.issn,
  ismn: bwip.ismn,
  gs1_128: bwip.gs1_128,
  databaromni: bwip.databaromni,
  databarstacked: bwip.databarstacked,
  databarstackedomni: bwip.databarstackedomni,
  databarlimited: bwip.databarlimited,
  databarexpanded: bwip.databarexpanded,
  databarexpandedstacked: bwip.databarexpandedstacked,
  qrcode: bwip.qrcode,
  microqrcode: bwip.microqrcode,
  datamatrix: bwip.datamatrix,
  datamatrixrectangular: bwip.datamatrixrectangular,
  azteccode: bwip.azteccode,
  pdf417: bwip.pdf417,
  micropdf417: bwip.micropdf417,
  gs1datamatrix: bwip.gs1datamatrix,
  gs1qrcode: bwip.gs1qrcode,
  gs1dlqrcode: bwip.gs1dlqrcode,
  gs1dldatamatrix: bwip.gs1dldatamatrix,
};

/** Geometry exactly as the encoder placed it, in modules, before any margin is added. */
export interface EncodedSymbol {
  /** Bars the encoder drew as lines. */
  bars: Bar[];
  /** Filled outlines: matrix squares, stacked rows and bearer bars. */
  outlines: { x: number; y: number }[][];
  /** Full extent, including human-readable text that overhangs the bars. */
  width: number;
  height: number;
  /** Outlined text as SVG path data in encoder units, and the factor converting it to modules. */
  text: { paths: string[]; scale: number };
}

/**
 * Runs the encoder with a fixed set of options for each format. Throws if it rejects the data.
 * The text passed is the validated value, so a check digit Striotype added is part of it.
 */
export function encodeSymbol({ document, encodedValue }: ValidatedBarcode): EncodedSymbol {
  const format = FORMATS[document.symbology];
  const { moduleWidthMm, barHeightMm } = document.size;
  const showText = format.text !== 'none' && document.appearance.showText;
  const options: RenderOptions & Record<string, unknown> = {
    bcid: format.encoder,
    text: encodedValue,
    scale: UNITS,
    includetext: showText,
    textfont: document.appearance.font,
  };

  if (format.kind === 'linear') {
    options.height = barHeightMm / moduleWidthMm / ENCODER_UNITS_PER_MM;
  }
  if ('textSize' in document) options.textsize = TEXT_SIZES[document.textSize];
  if ('errorCorrection' in document) options.eclevel = document.errorCorrection;

  switch (document.symbology) {
    case 'code39':
      // The check character is drawn by the encoder, so it gets the data without it.
      options.text = document.data;
      options.includecheck = document.checkCharacter;
      options.includecheckintext = document.checkCharacter;
      break;
    case 'code93':
      // Code 93's two check characters are part of the symbology, not an option.
      options.includecheck = true;
      break;
    case 'isbn':
      options.isbntextfont = document.appearance.font;
      break;
    case 'issn':
      options.issntextfont = document.appearance.font;
      break;
    case 'ismn':
      options.ismntextfont = document.appearance.font;
      break;
    default:
      break;
  }

  const units = format.kind === 'matrix' ? MATRIX_UNITS : UNITS;
  return ENCODERS[format.encoder](options, capture(units));
}

/**
 * A drawing context that records bars as rectangles and squares as outlines. Text is delegated to the encoder's own SVG
 * context, which measures it and converts it to outlines.
 */
function capture(units = UNITS): DrawingContext<EncodedSymbol> {
  const lettering = bwip.drawingSVG();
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
