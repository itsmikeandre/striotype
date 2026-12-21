/**
 * The format registry: every format Striotype can produce, what it accepts, how it is drawn and
 * how it may be sized. Validation, encoding, the studio and the formats page all read it, so a
 * format's rules live in one place.
 */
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

/** How the encoder draws a format, which decides how it can be sized. */
export type FormatKind =
  /** Bars whose height the user chooses. */
  | 'linear'
  /** Rows of bars whose heights the standard fixes in modules, such as PDF417. */
  | 'stacked'
  /** A grid of square modules. */
  | 'matrix';

/** What the data field accepts. Each rule is checked in `validate.ts`. */
export type DataRule =
  /** Printable ASCII, from space to tilde. */
  | { type: 'ascii' }
  | { type: 'code39' }
  /** Digits and - $ : / . +, between start and stop letters A to D. */
  | { type: 'codabar' }
  /** Digits in pairs. */
  | { type: 'even-digits' }
  /** A GTIN or other GS1 number of this many digits, the last being a check digit. */
  | { type: 'gtin'; length: number }
  | { type: 'upce' }
  /** A GTIN carried as AI (01). `indicator` lists the first digits the format allows. */
  | { type: 'gtin-ai'; indicator?: string }
  | { type: 'isbn' }
  | { type: 'issn' }
  | { type: 'ismn' }
  /** A GS1 element string with AIs in brackets, up to this many characters counting the AIs. */
  | { type: 'gs1'; maxCharacters: number }
  | { type: 'digital-link' }
  /** Free text. Without `unicode`, printable ASCII and line breaks only. */
  | { type: 'text'; unicode: boolean };

export type FormatGroup = 'retail' | 'inventory' | 'gs1' | 'matrix' | 'databar' | 'publishing';

/** Groups in the order the studio lists them, common business formats first. */
export const FORMAT_GROUPS: readonly { id: FormatGroup; label: string }[] = [
  { id: 'retail', label: 'Retail products' },
  { id: 'inventory', label: 'Stock, assets and industry' },
  { id: 'gs1', label: 'GS1 cartons, pallets and traceability' },
  { id: 'matrix', label: '2D codes' },
  { id: 'databar', label: 'GS1 DataBar' },
  { id: 'publishing', label: 'Books, serials and music' },
];

/** Encoders Striotype uses, by their bwip-js names. */
export type EncoderId =
  | 'code128'
  | 'code39'
  | 'code39ext'
  | 'code93ext'
  | 'rationalizedCodabar'
  | 'interleaved2of5'
  | 'itf14'
  | 'telepen'
  | 'ean13'
  | 'ean8'
  | 'upca'
  | 'upce'
  | 'isbn'
  | 'issn'
  | 'ismn'
  | 'gs1_128'
  | 'databaromni'
  | 'databarstacked'
  | 'databarstackedomni'
  | 'databarlimited'
  | 'databarexpanded'
  | 'databarexpandedstacked'
  | 'qrcode'
  | 'microqrcode'
  | 'datamatrix'
  | 'datamatrixrectangular'
  | 'azteccode'
  | 'pdf417'
  | 'micropdf417'
  | 'gs1datamatrix'
  | 'gs1qrcode'
  | 'gs1dlqrcode'
  | 'gs1dldatamatrix';

export interface FormatDefinition {
  id: Symbology;
  name: string;
  group: FormatGroup;
  /** The bwip-js encoder that draws it. */
  encoder: EncoderId;
  /** The standard that defines the symbology. */
  standard: string;
  /** Other names people search for. */
  aliases: readonly string[];
  /** What people typically use the format for. */
  purpose: string;
  /** What the data field accepts, shown next to it. */
  accepts: string;
  example: string;
  inputMode: 'text' | 'numeric';
  kind: FormatKind;
  /** Readable text: sized by the user, fixed by the standard, or none. */
  text: 'variable' | 'fixed' | 'none';
  data: DataRule;
  /** Upper limit on input length, in bytes for QR. A Striotype limit unless the standard sets one. */
  maxLength: number;
  /** Minimum clear space around the symbol, in modules. See docs/barcode-rules.md. */
  quietZone: QuietZone;
  moduleWidthMm: Range;
  barHeightMm: Range;
  /** The standard's minimum bar height, in modules. Zero where none applies. */
  minBarHeightModules: number;
  /**
   * Set when size is expressed as a magnification of a nominal symbol. Bar height then scales
   * with module width so the symbol keeps its proportions.
   */
  nominal: BarcodeSize | null;
  presets: readonly SizePreset[];
  defaultSize: BarcodeSize;
}

/** GS1 nominal (100%) X-dimension for EAN and UPC. */
const RETAIL_X = 0.33;

function retail(nominalHeight: number) {
  const nominal: BarcodeSize = { moduleWidthMm: RETAIL_X, barHeightMm: nominalHeight };
  return {
    kind: 'linear',
    text: 'fixed',
    inputMode: 'numeric',
    moduleWidthMm: { min: 0.264, max: 0.66 },
    barHeightMm: { min: 8, max: 46 },
    minBarHeightModules: 0,
    nominal,
    defaultSize: nominal,
    presets: [
      retailPreset(nominal, 'minimum', 80, 'The smallest standard retail size'),
      retailPreset(nominal, 'nominal', 100, 'The nominal retail size'),
      retailPreset(nominal, 'large', 150, 'Larger packs'),
      retailPreset(nominal, 'maximum', 200, 'The largest standard retail size'),
    ],
  } as const satisfies Partial<FormatDefinition>;
}

const GENERAL = {
  kind: 'linear',
  text: 'variable',
  inputMode: 'text',
  quietZone: { left: 10, right: 10, top: 0, bottom: 0 },
  moduleWidthMm: { min: 0.15, max: 1 },
  barHeightMm: { min: 5, max: 60 },
  minBarHeightModules: 0,
  nominal: null,
  defaultSize: { moduleWidthMm: 0.33, barHeightMm: 15 },
  presets: [
    preset('small', 'Small', 'Asset tags and small parts', 0.25, 10),
    preset('standard', 'Standard', 'Everyday labels', 0.33, 15),
    preset('large', 'Large', 'Shelves, cartons and longer scan distances', 0.5, 25),
  ],
} as const satisfies Partial<FormatDefinition>;

/** GS1 DataBar with bars of a chosen height: the standard sets a minimum height in modules. */
function databar(minModules: number, defaultModules = minModules) {
  const height = (x: number, modules = defaultModules) => Math.ceil(x * modules * 10 - 1e-6) / 10;
  return {
    kind: 'linear',
    text: 'variable',
    inputMode: 'numeric',
    quietZone: { left: 1, right: 1, top: 0, bottom: 0 },
    moduleWidthMm: { min: 0.2, max: 1 },
    barHeightMm: { min: height(0.2, minModules), max: 60 },
    minBarHeightModules: minModules,
    nominal: null,
    defaultSize: { moduleWidthMm: 0.33, barHeightMm: height(0.33) },
    presets: [
      preset('small', 'Small', 'Fresh produce and small items', 0.264, height(0.264)),
      preset('standard', 'Standard', 'Everyday product labels', 0.33, height(0.33)),
      preset('large', 'Large', 'Larger packs', 0.5, height(0.5)),
    ],
  } as const satisfies Partial<FormatDefinition>;
}

const STACKED = {
  kind: 'stacked',
  text: 'none',
  moduleWidthMm: { min: 0.19, max: 1 },
  barHeightMm: { min: 0, max: 0 },
  minBarHeightModules: 0,
  nominal: null,
  defaultSize: { moduleWidthMm: 0.33, barHeightMm: 0 },
  presets: [
    preset('small', 'Small', 'Small items, read up close', 0.25, 0),
    preset('standard', 'Standard', 'Everyday labels', 0.33, 0),
    preset('large', 'Large', 'Cartons and longer scan distances', 0.5, 0),
  ],
} as const satisfies Partial<FormatDefinition>;

const MATRIX = {
  kind: 'matrix',
  text: 'none',
  inputMode: 'text',
  moduleWidthMm: { min: 0.2, max: 3 },
  barHeightMm: { min: 0, max: 0 },
  minBarHeightModules: 0,
  nominal: null,
  defaultSize: { moduleWidthMm: 0.5, barHeightMm: 0 },
  presets: [
    preset('small', 'Small', 'Read up close', 0.375, 0),
    preset('standard', 'Standard', 'Everyday labels', 0.5, 0),
    preset('large', 'Large', 'Posters and cartons', 1, 0),
  ],
} as const satisfies Partial<FormatDefinition>;

const around = (modules: number): QuietZone => ({
  left: modules,
  right: modules,
  top: modules,
  bottom: modules,
});

const sides = (left: number, right: number): QuietZone => ({ left, right, top: 0, bottom: 0 });

/** A fictional GTIN with a valid check digit, using a GS1 prefix reserved for examples. */
const GTIN_EXAMPLE = '09521234543213';
const GS1_EXAMPLE = '(01)09521234543213(17)261231(10)LOT42';

export const FORMATS: Readonly<Record<Symbology, FormatDefinition>> = {
  ean13: {
    ...retail(22.85),
    id: 'ean13',
    name: 'EAN-13',
    group: 'retail',
    encoder: 'ean13',
    standard: 'ISO/IEC 15420, GS1 General Specifications',
    aliases: ['GTIN-13', 'JAN', 'retail barcode'],
    purpose: 'Retail products, worldwide',
    accepts: '12 digits, or 13 including the check digit',
    example: '5901234123457',
    data: { type: 'gtin', length: 13 },
    maxLength: 13,
    quietZone: sides(11, 7),
  },
  ean8: {
    ...retail(18.23),
    id: 'ean8',
    name: 'EAN-8',
    group: 'retail',
    encoder: 'ean8',
    standard: 'ISO/IEC 15420, GS1 General Specifications',
    aliases: ['GTIN-8'],
    purpose: 'Small retail packs',
    accepts: '7 digits, or 8 including the check digit',
    example: '95012346',
    data: { type: 'gtin', length: 8 },
    maxLength: 8,
    quietZone: sides(7, 7),
  },
  upca: {
    ...retail(22.85),
    id: 'upca',
    name: 'UPC-A',
    group: 'retail',
    encoder: 'upca',
    standard: 'ISO/IEC 15420, GS1 General Specifications',
    aliases: ['GTIN-12', 'UPC'],
    purpose: 'Retail products, North America',
    accepts: '11 digits, or 12 including the check digit',
    example: '036000291452',
    data: { type: 'gtin', length: 12 },
    maxLength: 12,
    quietZone: sides(9, 9),
  },
  upce: {
    ...retail(22.85),
    id: 'upce',
    name: 'UPC-E',
    group: 'retail',
    encoder: 'upce',
    standard: 'ISO/IEC 15420, GS1 General Specifications',
    aliases: ['zero-suppressed UPC'],
    purpose: 'Small packs, North America',
    accepts: '7 digits starting with 0 or 1, or 8 including the check digit',
    example: '01234565',
    data: { type: 'upce' },
    maxLength: 8,
    quietZone: sides(9, 7),
  },
  code128: {
    ...GENERAL,
    id: 'code128',
    name: 'Code 128',
    group: 'inventory',
    encoder: 'code128',
    standard: 'ISO/IEC 15417',
    aliases: ['Code 128 auto'],
    purpose: 'Stock, assets, shipping',
    accepts: 'Letters, numbers and keyboard symbols, up to 80 characters',
    example: 'ITEM-001',
    data: { type: 'ascii' },
    maxLength: 80,
  },
  code39: {
    ...GENERAL,
    id: 'code39',
    name: 'Code 39',
    group: 'inventory',
    encoder: 'code39',
    standard: 'ISO/IEC 16388',
    aliases: ['Code 3 of 9', 'USD-3'],
    purpose: 'Industrial, ID labels',
    accepts: 'Capital letters, numbers, spaces and - . $ / + %, up to 40 characters',
    example: 'PART-42',
    data: { type: 'code39' },
    maxLength: 40,
  },
  'code39-extended': {
    ...GENERAL,
    id: 'code39-extended',
    name: 'Code 39 Extended',
    group: 'inventory',
    encoder: 'code39ext',
    standard: 'ISO/IEC 16388, full ASCII',
    aliases: ['Code 39 full ASCII'],
    purpose: 'Code 39 with small letters and symbols',
    accepts: 'Letters, numbers and keyboard symbols, up to 30 characters',
    example: 'Part-42a',
    data: { type: 'ascii' },
    maxLength: 30,
  },
  code93: {
    ...GENERAL,
    id: 'code93',
    name: 'Code 93',
    group: 'inventory',
    encoder: 'code93ext',
    standard: 'ANSI/AIM BC5, full ASCII',
    aliases: ['USS-93', 'Code 93 Extended'],
    purpose: 'Compact industrial labels',
    accepts: 'Letters, numbers and keyboard symbols, up to 40 characters',
    example: 'BOX-9301',
    data: { type: 'ascii' },
    maxLength: 40,
  },
  codabar: {
    ...GENERAL,
    id: 'codabar',
    name: 'Codabar',
    group: 'inventory',
    encoder: 'rationalizedCodabar',
    standard: 'ANSI/AIM BC3',
    aliases: ['NW-7', 'Code 2 of 7', 'USD-4'],
    purpose: 'Libraries, blood banks, older systems',
    accepts: 'Digits and - $ : / . +, starting and ending with A, B, C or D',
    example: 'A40156B',
    data: { type: 'codabar' },
    maxLength: 40,
  },
  itf: {
    ...GENERAL,
    id: 'itf',
    name: 'Interleaved 2 of 5',
    group: 'inventory',
    encoder: 'interleaved2of5',
    standard: 'ISO/IEC 16390',
    aliases: ['ITF', 'I2of5'],
    purpose: 'Warehousing and cartons',
    accepts: 'An even number of digits, up to 40',
    example: '12345678',
    inputMode: 'numeric',
    data: { type: 'even-digits' },
    maxLength: 40,
  },
  telepen: {
    ...GENERAL,
    id: 'telepen',
    name: 'Telepen',
    group: 'inventory',
    encoder: 'telepen',
    standard: 'Telepen, published by SB Electronic Systems',
    aliases: ['Telepen Alpha'],
    purpose: 'Libraries and universities',
    accepts: 'Letters, numbers and keyboard symbols, up to 30 characters',
    example: 'LIB-2041',
    data: { type: 'ascii' },
    maxLength: 30,
  },
  'gs1-128': {
    ...GENERAL,
    id: 'gs1-128',
    name: 'GS1-128',
    group: 'gs1',
    encoder: 'gs1_128',
    standard: 'ISO/IEC 15417, GS1 General Specifications',
    aliases: ['UCC/EAN-128', 'EAN-14', 'SSCC-18', 'GTIN-14'],
    purpose: 'Carton and pallet labels, lot and expiry',
    accepts: 'Application Identifiers in brackets with their values, up to 48 characters',
    example: GS1_EXAMPLE,
    data: { type: 'gs1', maxCharacters: 48 },
    maxLength: 120,
    moduleWidthMm: { min: 0.25, max: 1.016 },
    defaultSize: { moduleWidthMm: 0.5, barHeightMm: 31.75 },
    presets: [
      preset('compact', 'Compact', 'Product and shelf labels', 0.33, 15),
      preset(
        'logistics',
        'Logistics',
        'Cartons and pallets, at the GS1 minimum height',
        0.5,
        31.75,
      ),
      preset('large', 'Large', 'Longer scan distances', 0.75, 31.75),
    ],
  },
  itf14: {
    ...GENERAL,
    id: 'itf14',
    name: 'ITF-14',
    group: 'gs1',
    encoder: 'itf14',
    standard: 'ISO/IEC 16390, GS1 General Specifications',
    aliases: ['GTIN-14', 'case code', 'SCC-14'],
    purpose: 'Outer cartons in distribution',
    accepts: '13 digits, or 14 including the check digit',
    example: GTIN_EXAMPLE,
    inputMode: 'numeric',
    data: { type: 'gtin', length: 14 },
    maxLength: 14,
    // The encoder's bearer bars enclose the 10-module quiet zones the standard requires.
    quietZone: sides(0, 0),
    moduleWidthMm: { min: 0.495, max: 1.016 },
    barHeightMm: { min: 12, max: 60 },
    defaultSize: { moduleWidthMm: 0.5, barHeightMm: 31.75 },
    presets: [
      preset('minimum', 'Minimum', 'The smallest GS1 size', 0.5, 31.75),
      preset('standard', 'Standard', 'Cartons in warehouses', 0.75, 31.75),
      preset('large', 'Large', 'Rough surfaces and long distances', 1, 31.75),
    ],
  },
  'gs1-datamatrix': {
    ...MATRIX,
    id: 'gs1-datamatrix',
    name: 'GS1 DataMatrix',
    group: 'gs1',
    encoder: 'gs1datamatrix',
    standard: 'ISO/IEC 16022, GS1 General Specifications',
    aliases: ['GS1 Data Matrix'],
    purpose: 'Traceability on small items and healthcare',
    accepts: 'Application Identifiers in brackets with their values',
    example: GS1_EXAMPLE,
    data: { type: 'gs1', maxCharacters: 300 },
    maxLength: 600,
    quietZone: around(1),
  },
  'gs1-qr': {
    ...MATRIX,
    id: 'gs1-qr',
    name: 'GS1 QR Code',
    group: 'gs1',
    encoder: 'gs1qrcode',
    standard: 'ISO/IEC 18004, GS1 General Specifications',
    aliases: [],
    purpose: 'GS1 element strings in a QR code',
    accepts: 'Application Identifiers in brackets with their values',
    example: '(01)09521234543213(10)LOT42',
    data: { type: 'gs1', maxCharacters: 300 },
    maxLength: 600,
    quietZone: around(4),
  },
  'gs1-digital-link-qr': {
    ...MATRIX,
    id: 'gs1-digital-link-qr',
    name: 'GS1 Digital Link QR',
    group: 'gs1',
    encoder: 'gs1dlqrcode',
    standard: 'GS1 Digital Link, ISO/IEC 18004',
    aliases: ['Digital Link'],
    purpose: 'A product web address that GS1 scanners can also read',
    accepts: 'A web address with /01/ and a 14-digit GTIN',
    example: 'https://example.com/01/09521234543213/10/LOT42',
    data: { type: 'digital-link' },
    maxLength: 500,
    quietZone: around(4),
  },
  'gs1-digital-link-datamatrix': {
    ...MATRIX,
    id: 'gs1-digital-link-datamatrix',
    name: 'GS1 Digital Link Data Matrix',
    group: 'gs1',
    encoder: 'gs1dldatamatrix',
    standard: 'GS1 Digital Link, ISO/IEC 16022',
    aliases: ['Digital Link'],
    purpose: 'A product web address in a Data Matrix',
    accepts: 'A web address with /01/ and a 14-digit GTIN',
    example: 'https://example.com/01/09521234543213',
    data: { type: 'digital-link' },
    maxLength: 500,
    quietZone: around(1),
  },
  qrcode: {
    ...MATRIX,
    id: 'qrcode',
    name: 'QR Code',
    group: 'matrix',
    encoder: 'qrcode',
    standard: 'ISO/IEC 18004',
    aliases: ['QR'],
    purpose: 'Links and phone scans',
    accepts: 'A web address or any text, up to 1,000 characters',
    example: 'https://example.com',
    data: { type: 'text', unicode: true },
    maxLength: 1000,
    quietZone: around(4),
  },
  'micro-qr': {
    ...MATRIX,
    id: 'micro-qr',
    name: 'Micro QR Code',
    group: 'matrix',
    encoder: 'microqrcode',
    standard: 'ISO/IEC 18004',
    aliases: ['Micro QR'],
    purpose: 'Very small parts with a short code',
    accepts: 'Up to 35 digits or about 15 letters and symbols',
    example: 'A12-345',
    data: { type: 'text', unicode: false },
    maxLength: 35,
    quietZone: around(2),
  },
  datamatrix: {
    ...MATRIX,
    id: 'datamatrix',
    name: 'Data Matrix',
    group: 'matrix',
    encoder: 'datamatrix',
    standard: 'ISO/IEC 16022, ECC 200',
    aliases: ['DataMatrix', 'ECC 200'],
    purpose: 'Small parts, electronics, documents',
    accepts: 'Letters, numbers and keyboard symbols, up to 1,000 characters',
    example: 'SN-2026-000417',
    data: { type: 'text', unicode: false },
    maxLength: 1000,
    quietZone: around(1),
  },
  'datamatrix-rectangular': {
    ...MATRIX,
    id: 'datamatrix-rectangular',
    name: 'Data Matrix, rectangular',
    group: 'matrix',
    encoder: 'datamatrixrectangular',
    standard: 'ISO/IEC 16022, ECC 200',
    aliases: ['DataMatrix rectangle'],
    purpose: 'Narrow spaces such as edges and tubes',
    accepts: 'Letters, numbers and keyboard symbols, up to 60 characters',
    example: 'SN-417',
    data: { type: 'text', unicode: false },
    maxLength: 60,
    quietZone: around(1),
  },
  aztec: {
    ...MATRIX,
    id: 'aztec',
    name: 'Aztec Code',
    group: 'matrix',
    encoder: 'azteccode',
    standard: 'ISO/IEC 24778',
    aliases: ['Aztec'],
    purpose: 'Tickets and boarding passes',
    accepts: 'Letters, numbers and keyboard symbols, up to 1,000 characters',
    example: 'TICKET-0042',
    data: { type: 'text', unicode: false },
    maxLength: 1000,
    // Aztec needs no quiet zone. Striotype keeps one module so it never touches an edge.
    quietZone: around(1),
  },
  pdf417: {
    ...STACKED,
    id: 'pdf417',
    name: 'PDF417',
    group: 'matrix',
    encoder: 'pdf417',
    standard: 'ISO/IEC 15438',
    aliases: ['Portable Data File'],
    purpose: 'Identity cards, transport and documents',
    accepts: 'Letters, numbers and keyboard symbols, up to 800 characters',
    example: 'ORDER 2026-117 / 4 CARTONS',
    inputMode: 'text',
    data: { type: 'text', unicode: false },
    maxLength: 800,
    quietZone: around(2),
  },
  'micro-pdf417': {
    ...STACKED,
    id: 'micro-pdf417',
    name: 'MicroPDF417',
    group: 'matrix',
    encoder: 'micropdf417',
    standard: 'ISO/IEC 24728',
    aliases: ['Micro PDF417'],
    purpose: 'Small labels that need more than a linear code',
    accepts: 'Letters, numbers and keyboard symbols, up to 150 characters',
    example: 'BATCH 42',
    inputMode: 'text',
    data: { type: 'text', unicode: false },
    maxLength: 150,
    quietZone: around(1),
  },
  'databar-omni': {
    ...databar(33),
    id: 'databar-omni',
    name: 'GS1 DataBar Omnidirectional',
    group: 'databar',
    encoder: 'databaromni',
    standard: 'ISO/IEC 24724, GS1 General Specifications',
    aliases: ['RSS-14', 'DataBar'],
    purpose: 'Fresh produce and small products at checkouts',
    accepts: 'A GTIN: 13 digits, or 14 including the check digit',
    example: GTIN_EXAMPLE,
    data: { type: 'gtin-ai' },
    maxLength: 14,
  },
  'databar-stacked': {
    ...STACKED,
    id: 'databar-stacked',
    name: 'GS1 DataBar Stacked',
    group: 'databar',
    encoder: 'databarstacked',
    standard: 'ISO/IEC 24724, GS1 General Specifications',
    aliases: ['RSS-14 Stacked'],
    purpose: 'Very small items, not for checkout scanners',
    accepts: 'A GTIN: 13 digits, or 14 including the check digit',
    example: GTIN_EXAMPLE,
    inputMode: 'numeric',
    data: { type: 'gtin-ai' },
    maxLength: 14,
    quietZone: around(1),
  },
  'databar-stacked-omni': {
    ...STACKED,
    id: 'databar-stacked-omni',
    name: 'GS1 DataBar Stacked Omnidirectional',
    group: 'databar',
    encoder: 'databarstackedomni',
    standard: 'ISO/IEC 24724, GS1 General Specifications',
    aliases: ['RSS-14 Stacked Omnidirectional'],
    purpose: 'Loose produce and narrow items at checkouts',
    accepts: 'A GTIN: 13 digits, or 14 including the check digit',
    example: GTIN_EXAMPLE,
    inputMode: 'numeric',
    data: { type: 'gtin-ai' },
    maxLength: 14,
    quietZone: around(1),
  },
  'databar-limited': {
    // Taller than the 10-module minimum by default, as short bars are hard to scan by hand.
    ...databar(10, 13),
    id: 'databar-limited',
    name: 'GS1 DataBar Limited',
    group: 'databar',
    encoder: 'databarlimited',
    standard: 'ISO/IEC 24724, GS1 General Specifications',
    aliases: ['RSS Limited'],
    purpose: 'Small healthcare and general items, not for checkouts',
    accepts: 'A GTIN starting with 0 or 1: 13 digits, or 14 including the check digit',
    example: GTIN_EXAMPLE,
    data: { type: 'gtin-ai', indicator: '01' },
    maxLength: 14,
  },
  'databar-expanded': {
    ...databar(34),
    // The encoder draws no readable text for DataBar Expanded.
    text: 'none',
    id: 'databar-expanded',
    name: 'GS1 DataBar Expanded',
    group: 'databar',
    encoder: 'databarexpanded',
    standard: 'ISO/IEC 24724, GS1 General Specifications',
    aliases: ['RSS Expanded'],
    purpose: 'Weight, price and expiry on fresh food',
    accepts: 'Application Identifiers in brackets with their values',
    example: '(01)09521234543213(3103)001250',
    inputMode: 'text',
    data: { type: 'gs1', maxCharacters: 74 },
    maxLength: 120,
  },
  'databar-expanded-stacked': {
    ...STACKED,
    id: 'databar-expanded-stacked',
    name: 'GS1 DataBar Expanded Stacked',
    group: 'databar',
    encoder: 'databarexpandedstacked',
    standard: 'ISO/IEC 24724, GS1 General Specifications',
    aliases: ['RSS Expanded Stacked'],
    purpose: 'GS1 data on narrow fresh food labels',
    accepts: 'Application Identifiers in brackets with their values',
    example: '(01)09521234543213(15)260630(10)LOT42',
    inputMode: 'text',
    data: { type: 'gs1', maxCharacters: 74 },
    maxLength: 120,
    quietZone: around(1),
  },
  isbn: {
    ...retail(22.85),
    id: 'isbn',
    name: 'ISBN',
    group: 'publishing',
    encoder: 'isbn',
    standard: 'ISO 2108, drawn as EAN-13',
    aliases: ['Bookland', 'ISBN-13'],
    purpose: 'Books',
    accepts: 'An ISBN-13 with its hyphens, as on the copyright page',
    example: '978-0-306-40615-7',
    inputMode: 'text',
    data: { type: 'isbn' },
    maxLength: 17,
    quietZone: sides(11, 7),
  },
  issn: {
    ...retail(22.85),
    id: 'issn',
    name: 'ISSN',
    group: 'publishing',
    encoder: 'issn',
    standard: 'ISO 3297, drawn as EAN-13',
    aliases: ['magazine barcode'],
    purpose: 'Magazines, journals and other serials',
    accepts: 'An ISSN such as 0317-8471, then optionally a space and a 2-digit variant',
    example: '0317-8471 00',
    inputMode: 'text',
    data: { type: 'issn' },
    maxLength: 12,
    quietZone: sides(11, 7),
  },
  ismn: {
    ...retail(22.85),
    id: 'ismn',
    name: 'ISMN',
    group: 'publishing',
    encoder: 'ismn',
    standard: 'ISO 10957, drawn as EAN-13',
    aliases: ['music barcode'],
    purpose: 'Printed music',
    accepts: 'An ISMN-13 with its hyphens, starting 979-0',
    example: '979-0-2600-0043-8',
    inputMode: 'text',
    data: { type: 'ismn' },
    maxLength: 17,
    quietZone: sides(11, 7),
  },
};

/** Every format, grouped and in the order the studio lists them. */
export const SYMBOLOGIES: readonly Symbology[] = FORMAT_GROUPS.flatMap(({ id }) =>
  Object.values(FORMATS)
    .filter((format) => format.group === id)
    .map((format) => format.id),
);

export function isSymbology(value: unknown): value is Symbology {
  return typeof value === 'string' && Object.hasOwn(FORMATS, value);
}

/** Matches a search against a format's name, other names and uses. Every word must match. */
export function matchesFormat(symbology: Symbology, search: string): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const { name, aliases, purpose } = FORMATS[symbology];
  const haystack = [name, ...aliases, purpose].join(' ').toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/** The lowest bar height allowed at this module width, in millimetres. */
export function minimumBarHeight(symbology: Symbology, moduleWidthMm: number): number {
  const { minBarHeightModules, barHeightMm } = FORMATS[symbology];
  return Math.max(
    barHeightMm.min,
    Math.ceil(minBarHeightModules * moduleWidthMm * 100 - 1e-6) / 100,
  );
}

/** Extra padding is added on every side, in modules. */
export const EXTRA_PADDING: Range = { min: 0, max: 20 };

export function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, { min, max }: Range): number {
  return Math.min(max, Math.max(min, value));
}

function retailPreset(
  nominal: BarcodeSize,
  id: string,
  percent: number,
  description: string,
): SizePreset {
  return {
    id,
    label: `${String(percent)}%`,
    description,
    moduleWidthMm: roundTo((nominal.moduleWidthMm * percent) / 100, 4),
    barHeightMm: roundTo((nominal.barHeightMm * percent) / 100, 2),
  };
}

function preset(
  id: string,
  label: string,
  description: string,
  moduleWidthMm: number,
  barHeightMm: number,
): SizePreset {
  return { id, label, description, moduleWidthMm, barHeightMm };
}
