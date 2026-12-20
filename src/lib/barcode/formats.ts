import type { BarcodeSize, QuietZone, Symbology } from './types';

export interface Range {
  min: number;
  max: number;
}

export interface SizePreset extends BarcodeSize {
  id: string;
  label: string;
  description: string;
}

export interface FormatDefinition {
  id: Symbology;
  name: string;
  /** What people typically use the format for. */
  purpose: string;
  /** What the data field accepts, shown next to it. */
  accepts: string;
  example: string;
  inputMode: 'text' | 'numeric';
  /** Linear formats have bars. Matrix formats have a grid of squares. */
  kind: 'linear' | 'matrix';
  /** Upper limit on input length, in bytes for QR. A Striotype limit except for EAN and UPC. */
  maxLength: number;
  /** Minimum clear space around the symbol, in modules. See docs/barcode-rules.md. */
  quietZone: QuietZone;
  moduleWidthMm: Range;
  barHeightMm: Range;
  /**
   * Set when size is expressed as a magnification of a nominal symbol. Bar height then scales
   * with module width so the symbol keeps its proportions.
   */
  nominal: BarcodeSize | null;
  presets: readonly SizePreset[];
  defaultSize: BarcodeSize;
}

/** GS1 nominal (100%) size for EAN-13 and UPC-A. */
const RETAIL_NOMINAL: BarcodeSize = { moduleWidthMm: 0.33, barHeightMm: 22.85 };

const RETAIL = {
  kind: 'linear',
  inputMode: 'numeric',
  moduleWidthMm: { min: 0.264, max: 0.66 },
  barHeightMm: { min: 8, max: 46 },
  nominal: RETAIL_NOMINAL,
  defaultSize: RETAIL_NOMINAL,
  presets: [
    retailPreset('minimum', 80, 'The smallest standard retail size'),
    retailPreset('nominal', 100, 'The nominal retail size'),
    retailPreset('large', 150, 'Larger packs'),
    retailPreset('maximum', 200, 'The largest standard retail size'),
  ],
} as const satisfies Partial<FormatDefinition>;

const GENERAL = {
  kind: 'linear',
  inputMode: 'text',
  quietZone: { left: 10, right: 10, top: 0, bottom: 0 },
  moduleWidthMm: { min: 0.15, max: 1 },
  barHeightMm: { min: 5, max: 60 },
  nominal: null,
  defaultSize: { moduleWidthMm: 0.33, barHeightMm: 15 },
  presets: [
    {
      id: 'small',
      label: 'Small',
      description: 'Asset tags and small parts',
      moduleWidthMm: 0.25,
      barHeightMm: 10,
    },
    {
      id: 'standard',
      label: 'Standard',
      description: 'Everyday labels',
      moduleWidthMm: 0.33,
      barHeightMm: 15,
    },
    {
      id: 'large',
      label: 'Large',
      description: 'Shelves, cartons and longer scan distances',
      moduleWidthMm: 0.5,
      barHeightMm: 25,
    },
  ],
} as const satisfies Partial<FormatDefinition>;

export const FORMATS: Readonly<Record<Symbology, FormatDefinition>> = {
  code128: {
    ...GENERAL,
    id: 'code128',
    name: 'Code 128',
    purpose: 'Stock, assets, shipping',
    accepts: 'Letters, numbers and keyboard symbols, up to 80 characters',
    example: 'ITEM-001',
    maxLength: 80,
  },
  code39: {
    ...GENERAL,
    id: 'code39',
    name: 'Code 39',
    purpose: 'Industrial, ID labels',
    accepts: 'Capital letters, numbers, spaces and - . $ / + %, up to 40 characters',
    example: 'PART-42',
    maxLength: 40,
  },
  ean13: {
    ...RETAIL,
    id: 'ean13',
    name: 'EAN-13',
    purpose: 'Retail, worldwide',
    accepts: '12 digits, or 13 including the check digit',
    example: '5901234123457',
    maxLength: 13,
    quietZone: { left: 11, right: 7, top: 0, bottom: 0 },
  },
  upca: {
    ...RETAIL,
    id: 'upca',
    name: 'UPC-A',
    purpose: 'Retail, North America',
    accepts: '11 digits, or 12 including the check digit',
    example: '036000291452',
    maxLength: 12,
    quietZone: { left: 9, right: 9, top: 0, bottom: 0 },
  },
  qrcode: {
    id: 'qrcode',
    kind: 'matrix',
    name: 'QR Code',
    purpose: 'Links and phone scans',
    accepts: 'A web address or any text, up to 1,000 characters',
    example: 'https://example.com',
    inputMode: 'text',
    maxLength: 1000,
    quietZone: { left: 4, right: 4, top: 4, bottom: 4 },
    moduleWidthMm: { min: 0.2, max: 3 },
    barHeightMm: { min: 0, max: 0 },
    nominal: null,
    defaultSize: { moduleWidthMm: 0.5, barHeightMm: 0 },
    presets: [
      {
        id: 'small',
        label: 'Small',
        description: 'Read up close',
        moduleWidthMm: 0.375,
        barHeightMm: 0,
      },
      {
        id: 'standard',
        label: 'Standard',
        description: 'Everyday labels',
        moduleWidthMm: 0.5,
        barHeightMm: 0,
      },
      {
        id: 'large',
        label: 'Large',
        description: 'Posters and cartons',
        moduleWidthMm: 1,
        barHeightMm: 0,
      },
    ],
  },
};

export const SYMBOLOGIES = [
  'code128',
  'code39',
  'ean13',
  'upca',
  'qrcode',
] as const satisfies Symbology[];

/** Extra padding is added on every side, in modules. */
export const EXTRA_PADDING: Range = { min: 0, max: 20 };

export function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, { min, max }: Range): number {
  return Math.min(max, Math.max(min, value));
}

function retailPreset(id: string, percent: number, description: string): SizePreset {
  return {
    id,
    label: `${String(percent)}%`,
    description,
    moduleWidthMm: roundTo((RETAIL_NOMINAL.moduleWidthMm * percent) / 100, 4),
    barHeightMm: roundTo((RETAIL_NOMINAL.barHeightMm * percent) / 100, 2),
  };
}
