/** Barcode formats supported by this release. */
export type Symbology = 'code128' | 'code39' | 'ean13' | 'upca' | 'qrcode';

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

export interface Code128Document extends DocumentBase {
  symbology: 'code128';
  textSize: TextSize;
}

export interface Code39Document extends DocumentBase {
  symbology: 'code39';
  textSize: TextSize;
  /** Append the optional modulo 43 check character. */
  checkCharacter: boolean;
}

/** Text size is fixed by the symbol design, so there is no setting for it. */
export interface Ean13Document extends DocumentBase {
  symbology: 'ean13';
}

export interface UpcADocument extends DocumentBase {
  symbology: 'upca';
}

/** Has no readable text, so `showText` and `font` are ignored. */
export interface QrDocument extends DocumentBase {
  symbology: 'qrcode';
  errorCorrection: ErrorCorrection;
}

export type BarcodeDocument =
  Code128Document | Code39Document | Ean13Document | UpcADocument | QrDocument;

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
  /** Empty for QR codes. */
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
