/**
 * Reads and writes design files. A file may come from anyone, so every value is checked and
 * anything unexpected refuses the whole file. Nothing from it is ever used as markup.
 */
import { createDocument } from '../barcode/defaults';
import { DEFAULT_FONT, isFontLoaded } from '../barcode/fonts';
import { SYMBOLOGIES } from '../barcode/formats';
import type { BarcodeDocument, Result } from '../barcode/types';
import { isValidHexColour } from '../barcode/validate';
import { ELEMENT_SIZE, FONT_SIZE, MAX_ELEMENTS, MAX_TEXT_LENGTH, PAGE_SIZE } from './content';
import type { Content, Design, DesignElement } from './types';

export const FILE_EXTENSION = 'striotype';
/** The design file format's own version, separate from the app's. */
export const DESIGN_FILE_VERSION = 1;
export const MAX_FILE_BYTES = 30_000_000;
const FILE_TYPE = 'striotype-design';

export function writeDesign(design: Design): string {
  return JSON.stringify({ type: FILE_TYPE, ...design });
}

export interface OpenedDesign {
  design: Design;
  /** The design used a font from a file, which isn't saved with it. */
  fontReplaced: boolean;
}

export function readDesign(text: string): Result<OpenedDesign, string> {
  let source: unknown;
  try {
    source = JSON.parse(text);
  } catch {
    return { ok: false, error: "This isn't a Striotype design file." };
  }
  try {
    const file = fields(source);
    if (file.type !== FILE_TYPE) {
      return { ok: false, error: "This isn't a Striotype design file." };
    }
    if (file.version !== DESIGN_FILE_VERSION) {
      return { ok: false, error: 'This design was made with a newer version of Striotype.' };
    }
    if (!Array.isArray(file.elements) || file.elements.length > MAX_ELEMENTS) throw invalid();
    let fontReplaced = false;
    const font = (value: unknown) => {
      const id = string(value, 40);
      if (isFontLoaded(id)) return id;
      fontReplaced = true;
      return null;
    };
    const elements = file.elements.map((item: unknown, index): DesignElement => {
      const element = fields(item);
      return {
        // Fresh ids, so a file can't repeat one.
        id: `opened-${String(index + 1)}`,
        x: number(element.x, -1000, 1000),
        y: number(element.y, -1000, 1000),
        rotation: oneOf(element.rotation, [0, 90, 180, 270] as const),
        content: readContent(fields(element.content), font),
      };
    });
    const design: Design = {
      version: 1,
      name: string(file.name, 100),
      width: number(file.width, PAGE_SIZE.min, PAGE_SIZE.max),
      height: number(file.height, PAGE_SIZE.min, PAGE_SIZE.max),
      background: colour(file.background),
      autoSize: boolean(file.autoSize),
      elements,
    };
    return { ok: true, value: { design, fontReplaced } };
  } catch {
    return { ok: false, error: 'This design file is damaged, so it was not opened.' };
  }
}

type Fields = Record<string, unknown>;
type FontReader = (value: unknown) => string | null;

function readContent(content: Fields, font: FontReader): Content {
  const size = (value: unknown) => number(value, ELEMENT_SIZE.min, ELEMENT_SIZE.max);
  switch (content.kind) {
    case 'barcode':
      return { kind: 'barcode', document: readBarcode(fields(content.document), font) };
    case 'text':
      return {
        kind: 'text',
        text: string(content.text, MAX_TEXT_LENGTH),
        font: font(content.font) ?? 'geist',
        fontSize: number(content.fontSize, FONT_SIZE.min, FONT_SIZE.max),
        align: oneOf(content.align, ['left', 'centre', 'right'] as const),
        colour: colour(content.colour),
        width: size(content.width),
      };
    case 'shape':
      return {
        kind: 'shape',
        shape: oneOf(content.shape, ['rectangle', 'ellipse', 'line'] as const),
        width: size(content.width),
        height: size(content.height),
        fill: content.fill === null ? null : colour(content.fill),
        stroke: content.stroke === null ? null : colour(content.stroke),
        strokeWidth: number(content.strokeWidth, 0, 20),
        radius: number(content.radius, 0, 150),
      };
    case 'image':
      return {
        kind: 'image',
        name: string(content.name, 200),
        // The renderer checks that this is a PNG or JPEG data URL and nothing else.
        source: string(content.source, MAX_FILE_BYTES),
        ratio: number(content.ratio, 0.001, 1000),
        width: size(content.width),
      };
    default:
      throw invalid();
  }
}

/** Limits that depend on the format are left to the barcode's own validation, which explains them. */
function readBarcode(source: Fields, font: FontReader): BarcodeDocument {
  if (source.version !== 1) throw invalid();
  const size = fields(source.size);
  const appearance = fields(source.appearance);
  const document: BarcodeDocument = {
    ...createDocument(oneOf(source.symbology, SYMBOLOGIES), string(source.data, 4000)),
    size: {
      moduleWidthMm: number(size.moduleWidthMm, 0, 10),
      barHeightMm: number(size.barHeightMm, 0, 1000),
    },
    appearance: {
      foreground: colour(appearance.foreground),
      background: colour(appearance.background),
      transparent: boolean(appearance.transparent),
      showText: boolean(appearance.showText),
      font: font(appearance.font) ?? DEFAULT_FONT,
      extraPadding: number(appearance.extraPadding, 0, 100),
    },
  };
  if ('textSize' in document) {
    document.textSize = oneOf(source.textSize, ['small', 'standard', 'large'] as const);
  }
  if (document.symbology === 'code39') document.checkCharacter = boolean(source.checkCharacter);
  if ('errorCorrection' in document) {
    document.errorCorrection = oneOf(source.errorCorrection, ['L', 'M', 'Q', 'H'] as const);
  }
  return document;
}

const invalid = () => new Error('Invalid design file.');

function fields(value: unknown): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw invalid();
  return value as Fields;
}

function string(value: unknown, maxLength: number): string {
  if (typeof value !== 'string' || value.length > maxLength) throw invalid();
  return value;
}

function number(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !(value >= min && value <= max)) throw invalid();
  return value;
}

function boolean(value: unknown): boolean {
  if (typeof value !== 'boolean') throw invalid();
  return value;
}

function colour(value: unknown): string {
  if (typeof value !== 'string' || !isValidHexColour(value)) throw invalid();
  return value;
}

function oneOf<T>(value: unknown, options: readonly T[]): T {
  const match = options.find((option) => option === value);
  if (match === undefined) throw invalid();
  return match;
}
