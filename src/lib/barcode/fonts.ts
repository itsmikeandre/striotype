/**
 * Fonts for the human-readable text. Text is drawn by the encoder as outlines, so a font file is
 * never part of the artwork and never affects the bars. Added fonts live in memory only.
 */
import { drawingSVG, loadFont } from '@bwip-js/generic';
import geist from './font-data/geist';
import geistBold from './font-data/geist-bold';
import geistMono from './font-data/geist-mono';
import type { Result } from './types';

export interface TextFont {
  id: string;
  name: string;
}

export const DEFAULT_FONT = 'ocr-b';

export const BUILT_IN_FONTS = [
  { id: 'ocr-b', name: 'OCR-B (standard)' },
  { id: 'ocr-a', name: 'OCR-A' },
  { id: 'geist', name: 'Geist' },
  { id: 'geist-bold', name: 'Geist Bold' },
  { id: 'geist-mono', name: 'Geist Mono' },
] as const satisfies TextFont[];

const BUNDLED: Readonly<Record<string, string>> = {
  geist,
  'geist-bold': geistBold,
  'geist-mono': geistMono,
};

export const MAX_FONT_BYTES = 10_000_000;
const MAX_NAME_LENGTH = 40;

const DIGITS = Array.from('0123456789');

/** Whether each loaded font can draw a character, worked out as needed. */
const loaded = new Map<string, Map<string, boolean>>([
  // The encoder includes both OCR fonts.
  ['ocr-b', new Map()],
  ['ocr-a', new Map()],
]);

/** The encoder falls back to OCR-B without saying so, so check this before drawing. */
export function isFontLoaded(id: string): boolean {
  const bundled = Object.hasOwn(BUNDLED, id) ? BUNDLED[id] : undefined;
  if (bundled !== undefined && !loaded.has(id)) install(id, bundled);
  return loaded.has(id);
}

/** The first character of `text` the font has no shape for. The encoder would leave it out. */
export function findMissingCharacter(id: string, text: string): string | undefined {
  const known = isFontLoaded(id) ? loaded.get(id) : undefined;
  return Array.from(text).find((character) => {
    if (!known) return true;
    if (character === ' ') return false;
    let available = known.get(character);
    if (available === undefined) {
      // The encoder reads text in 16-bit units, so it can't draw anything longer.
      available = character.length === 1 && character > ' ' && hasOutline(id, character);
      known.set(character, available);
    }
    return !available;
  });
}

let added = 0;

/** Adds a TrueType or OpenType font from a file the user chose. */
export function addFont(fileName: string, data: Uint8Array): Result<TextFont, string> {
  if (data.length > MAX_FONT_BYTES) {
    return fail(
      `This font is larger than ${String(MAX_FONT_BYTES / 1e6)} MB. Choose a smaller one.`,
    );
  }
  const signature = String.fromCharCode(...data.slice(0, 4));
  if (signature === 'wOFF' || signature === 'wOF2') {
    return fail("Web fonts can't be used here. Choose the TTF or OTF version.");
  }
  if (signature === 'ttcf') {
    return fail('This file holds several fonts. Choose a TTF or OTF file with a single font.');
  }
  if (!['\0\u0001\0\0', 'true', 'OTTO'].includes(signature)) {
    return fail("This isn't a TTF or OTF font file.");
  }

  const id = `added-${String(++added)}`;
  try {
    install(id, data);
  } catch {
    return fail("This font can't be used. It may be damaged, or have no digits.");
  }
  const name = fileName.replace(/\.[^.]+$/, '').slice(0, MAX_NAME_LENGTH) || 'Your font';
  return { ok: true, value: { id, name } };
}

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

/**
 * Loads a font, scaled so its digits take no more room than those of OCR-B. Retail formats place
 * digits in fixed gaps between the bars, which were designed around that font.
 */
function install(id: string, data: string | Uint8Array): void {
  const probe = `${id}-probe`;
  loadFont(probe, data);
  if (!DIGITS.every((digit) => hasOutline(probe, digit))) {
    throw new Error('The font has no digits.');
  }

  const standard = digitSize('OCR-B');
  const size = digitSize(probe);
  const scale = Math.min(standard.height / size.height, standard.advance / size.advance);
  if (!Number.isFinite(scale) || scale <= 0) throw new Error('The font has no usable size.');

  loadFont(id, scale * 100, data);
  loaded.set(id, new Map());
}

/**
 * Cell size for measuring digits, in pixels. The encoder rasterises each glyph to measure it, so
 * larger cells are much slower.
 */
const CELL = 200;

function digitSize(font: string) {
  const drawing = drawingSVG();
  const sizes = DIGITS.map((digit) => {
    const one = drawing.measure(digit, font, CELL, CELL);
    const two = drawing.measure(digit + digit, font, CELL, CELL);
    return { height: one.ascent, advance: Math.max(two.width - one.width, one.width) };
  });
  return {
    height: Math.max(...sizes.map(({ height }) => height)),
    advance: Math.max(...sizes.map(({ advance }) => advance)),
  };
}

function hasOutline(font: string, character: string): boolean {
  const drawing = drawingSVG();
  drawing.setopts?.({
    bcid: 'code128',
    text: '',
    paddingleft: 0,
    paddingright: 0,
    paddingtop: 0,
    paddingbottom: 0,
  });
  drawing.init(16, 16);
  drawing.text(0, 16, character, '000000', { name: font, width: 16, height: 16, dx: 0 });
  return drawing.end().includes(' d="');
}
