/**
 * Formats with readable text that the user can size. Ids are permanent: saved designs and links
 * such as /studio#gs1-128 use them.
 */
export type TextSymbology =
  | 'code128'
  | 'code39-extended'
  | 'code93'
  | 'codabar'
  | 'itf'
  | 'itf14'
  | 'telepen'
  | 'gs1-128'
  | 'databar-omni'
  | 'databar-limited';

/** QR Code and the GS1 forms of it, which share its error correction levels. */
export type QrSymbology = 'qrcode' | 'gs1-qr' | 'gs1-digital-link-qr';

/** Formats with no settings beyond size and colour. Retail text is fixed by the standard. */
export type PlainSymbology =
  | 'ean13'
  | 'ean8'
  | 'upca'
  | 'upce'
  | 'isbn'
  | 'issn'
  | 'ismn'
  | 'databar-expanded'
  | 'databar-stacked'
  | 'databar-stacked-omni'
  | 'databar-expanded-stacked'
  | 'micro-qr'
  | 'datamatrix'
  | 'datamatrix-rectangular'
  | 'gs1-datamatrix'
  | 'gs1-digital-link-datamatrix'
  | 'aztec'
  | 'pdf417'
  | 'micro-pdf417';

/** Every format Striotype can produce. */
export type Symbology = 'code39' | TextSymbology | QrSymbology | PlainSymbology;

/** How much of a QR code can be damaged and still be read, from about 7% (L) to 30% (H). */
export type ErrorCorrection = 'L' | 'M' | 'Q' | 'H';

export type TextSize = 'small' | 'standard' | 'large';

/** A colour in `#rrggbb` form. Enforced by `validateDocument`. */
export type HexColour = string;

export interface BarcodeSize {
  /** Width of the narrowest bar, or of one QR square (the X-dimension), in millimetres. */
  moduleWidthMm: number;
  /** Height of the bars, excluding text and any guard-bar extension, in millimetres. QR ignores it. */
  barHeightMm: number;
}

export interface BarcodeAppearance {
  foreground: HexColour;
  background: HexColour;
  /** Leave the background out of the artwork. `background` is then ignored. */
  transparent: boolean;
  showText: boolean;
  /** Font for the text: a built-in id, or one returned by `addFont`. */
  font: string;
  /** Margin added around the required quiet zones, in whole modules. */
  extraPadding: number;
}

interface DocumentBase {
  /** Version of this model, so saved documents can be migrated later. */
  version: 1;
  data: string;
  size: BarcodeSize;
  appearance: BarcodeAppearance;
}

export interface TextDocument extends DocumentBase {
  symbology: TextSymbology;
  textSize: TextSize;
}

export interface Code39Document extends DocumentBase {
  symbology: 'code39';
  textSize: TextSize;
  /** Append the optional modulo 43 check character. */
  checkCharacter: boolean;
}

/** Has no readable text, so `showText` and `font` are ignored. */
export interface QrDocument extends DocumentBase {
  symbology: QrSymbology;
  errorCorrection: ErrorCorrection;
}

/** Text size, where there is text, is fixed by the symbol design, so there is no setting for it. */
export interface PlainDocument extends DocumentBase {
  symbology: PlainSymbology;
}

export type BarcodeDocument = TextDocument | Code39Document | QrDocument | PlainDocument;

export type IssueField =
  | 'data'
  | 'moduleWidth'
  | 'barHeight'
  | 'foreground'
  | 'background'
  | 'font'
  | 'padding'
  | 'output';

/** A problem that prevents a barcode from being produced. */
export interface BarcodeIssue {
  code:
    | 'empty'
    | 'unsupported-character'
    | 'wrong-length'
    | 'too-long'
    | 'wrong-check-digit'
    | 'out-of-range'
    | 'invalid-colour'
    | 'identical-colours'
    | 'font-unavailable'
    | 'font-missing-character'
    | 'font-touches-bars'
    | 'render-failed'
    | 'output-too-large'
    | 'export-failed';
  field: IssueField;
  message: string;
  /** A corrected value the user may choose to apply. Never applied automatically. */
  suggestion?: { label: string; data: string };
}

/** Advice about a barcode that can be produced but may scan poorly. */
export interface BarcodeAdvisory {
  id:
    | 'inverted'
    | 'low-contrast'
    | 'low-luminance'
    | 'transparent'
    | 'short-bars'
    | 'small-module'
    | 'edge-spaces'
    | 'covered'
    | 'off-page';
  severity: 'caution' | 'serious';
  message: string;
}

export type Result<T, E = BarcodeIssue> = { ok: true; value: T } | { ok: false; error: E };

export interface ValidatedBarcode {
  document: BarcodeDocument;
  /** Exactly what the symbol encodes, including any calculated check digit. */
  encodedValue: string;
  /** The check digit Striotype calculated, or `null` if it was supplied or does not apply. */
  addedCheckDigit: string | null;
}

/** A bar as placed by the encoder. Units are modules; the origin is the artwork's top left. */
export interface Bar {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface QuietZone {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Artwork geometry, in modules. `width` and `height` are always whole numbers. */
export interface BarcodeLayout {
  width: number;
  height: number;
  /** The bars or squares, from the first one's left edge to the last one's right edge. */
  symbol: { x: number; y: number; width: number; height: number };
  /** Required clear space around the symbol. Excludes extra padding. */
  quietZone: QuietZone;
  /** Bars drawn as lines by the encoder. Empty for matrix and stacked symbols, which use `path`. */
  bars: readonly Bar[];
  /** The whole symbol as SVG path data, to be filled with the even-odd rule. */
  path: string;
}

export interface RenderedBarcode extends ValidatedBarcode {
  /** A complete, standalone SVG document sized in millimetres. */
  svg: string;
  /** The contents of `svg`, for placing in a larger design. Units are modules. */
  markup: string;
  layout: BarcodeLayout;
  widthMm: number;
  heightMm: number;
  advisories: readonly BarcodeAdvisory[];
}
