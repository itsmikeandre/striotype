import { FORMATS } from './formats';
import type {
  BarcodeAdvisory,
  BarcodeAppearance,
  BarcodeLayout,
  HexColour,
  ValidatedBarcode,
} from './types';

/**
 * Screen-colour estimates, not print measurements. The bands loosely follow the symbol contrast
 * grades used in print verification (70% is the top grade; below 40% is poor).
 */
const GOOD_REFLECTANCE_DIFFERENCE = 0.7;
const POOR_REFLECTANCE_DIFFERENCE = 0.4;
const MIN_LUMINANCE_RATIO = 3;

/** Below this, many office printers and handheld scanners struggle. */
const SMALL_MODULE_MM = 0.19;

/** Phone cameras are less reliable below this. */
const SMALL_SQUARE_MM = 0.33;

/** Common guidance for hand-held scanning: bars at least 15% as tall as the symbol is wide. */
const MIN_HEIGHT_TO_WIDTH = 0.15;

export function advise(barcode: ValidatedBarcode, layout: BarcodeLayout): BarcodeAdvisory[] {
  const { document } = barcode;
  const advisories = [...adviseColours(document.appearance), ...adviseSize(barcode, layout)];

  if (document.data !== document.data.trim()) {
    advisories.push({
      id: 'edge-spaces',
      severity: 'caution',
      message: 'The data starts or ends with a space, and that space is part of the barcode.',
    });
  }
  return advisories;
}

function adviseSize({ document }: ValidatedBarcode, layout: BarcodeLayout): BarcodeAdvisory[] {
  const { moduleWidthMm, barHeightMm } = document.size;
  const { nominal, kind } = FORMATS[document.symbology];

  if (kind === 'stacked') {
    // Row heights are fixed in modules by the standard, so only the module width can be small.
    if (moduleWidthMm >= SMALL_MODULE_MM) return [];
    return [
      {
        id: 'small-module',
        severity: 'caution',
        message: 'Modules this narrow need a sharp printer and a high-resolution scanner.',
      },
    ];
  }

  if (kind === 'matrix') {
    if (moduleWidthMm >= SMALL_SQUARE_MM) return [];
    return [
      {
        id: 'small-module',
        severity: 'caution',
        message: 'Squares this small need a sharp printer, and some phones may not focus on them.',
      },
    ];
  }

  if (nominal) {
    const standardHeight = (nominal.barHeightMm / nominal.moduleWidthMm) * moduleWidthMm;
    if (barHeightMm >= standardHeight - 0.05) return [];
    return [
      {
        id: 'short-bars',
        severity: 'caution',
        message: `The standard bar height at this size is ${standardHeight.toFixed(1)} mm. Shorter bars are less reliable at checkouts.`,
      },
    ];
  }

  const advisories: BarcodeAdvisory[] = [];
  const recommended = layout.symbol.width * moduleWidthMm * MIN_HEIGHT_TO_WIDTH;
  if (barHeightMm < recommended) {
    advisories.push({
      id: 'short-bars',
      severity: 'caution',
      message: `Bars this short are hard to scan by hand at this width. Aim for at least ${(Math.ceil(recommended * 10) / 10).toFixed(1)} mm.`,
    });
  }
  if (moduleWidthMm < SMALL_MODULE_MM) {
    advisories.push({
      id: 'small-module',
      severity: 'caution',
      message: 'Bars this narrow need a high-resolution printer and a close-range scanner.',
    });
  }
  return advisories;
}

function adviseColours(appearance: BarcodeAppearance): BarcodeAdvisory[] {
  if (appearance.transparent) {
    return [
      {
        id: 'transparent',
        severity: 'caution',
        message:
          'With no background, contrast depends on where you place the artwork. Use a plain, light surface.',
      },
    ];
  }

  const bars = channels(appearance.foreground);
  const background = channels(appearance.background);

  if (luminance(bars) > luminance(background)) {
    return [
      {
        id: 'inverted',
        severity: 'serious',
        message: 'The bars are lighter than the background. Many scanners cannot read this.',
      },
    ];
  }

  // Most laser and LED scanners use red light, so only the red channel matters to them.
  const difference = background.red - bars.red;
  if (difference < POOR_REFLECTANCE_DIFFERENCE) {
    return [
      {
        id: 'low-contrast',
        severity: 'serious',
        message:
          'Most scanners use red light, and these colours look too alike under it. Choose black, blue or green bars, or a lighter background.',
      },
    ];
  }
  if (difference < GOOD_REFLECTANCE_DIFFERENCE) {
    return [
      {
        id: 'low-contrast',
        severity: 'caution',
        message:
          'Contrast is reduced under the red light most scanners use. Darker bars or a lighter background would help.',
      },
    ];
  }
  if (contrastRatio(bars, background) < MIN_LUMINANCE_RATIO) {
    return [
      {
        id: 'low-luminance',
        severity: 'caution',
        message:
          'These colours are close in brightness, so phone and camera scanners may struggle. Choose darker bars.',
      },
    ];
  }
  return [];
}

interface LinearRgb {
  red: number;
  green: number;
  blue: number;
}

function channels(hex: HexColour): LinearRgb {
  const linear = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return { red: linear(1), green: linear(3), blue: linear(5) };
}

function luminance({ red, green, blue }: LinearRgb): number {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(a: LinearRgb, b: LinearRgb): number {
  const first = luminance(a) + 0.05;
  const second = luminance(b) + 0.05;
  return Math.max(first, second) / Math.min(first, second);
}
