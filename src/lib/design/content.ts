import { findMissingCharacter, isFontLoaded } from '../barcode/fonts';
import type { Range } from '../barcode/formats';
import { renderBarcode } from '../barcode/render';
import type { Result } from '../barcode/types';
import { describe, isValidHexColour } from '../barcode/validate';
import { layOutText, normaliseText, usesSimpleScripts } from './text';
import type { Artwork, Content, ImageContent, ShapeContent, TextContent } from './types';

export const PAGE_SIZE: Range = { min: 5, max: 300 };
export const ELEMENT_SIZE: Range = { min: 0.1, max: 300 };
export const FONT_SIZE: Range = { min: 4, max: 200 };
export const STROKE_WIDTH: Range = { min: 0.1, max: 20 };
export const MAX_TEXT_LENGTH = 1000;
export const MAX_ELEMENTS = 100;

const IMAGE_SOURCE = /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

const cache = new WeakMap<Content, Result<Artwork, string>>();

/** Draws one element's content, or explains why it can't. */
export function renderContent(content: Content): Result<Artwork, string> {
  let result = cache.get(content);
  if (!result) {
    result = draw(content);
    cache.set(content, result);
  }
  return result;
}

function draw(content: Content): Result<Artwork, string> {
  switch (content.kind) {
    case 'barcode': {
      const result = renderBarcode(content.document);
      if (!result.ok) return fail(result.error.message);
      const barcode = result.value;
      return {
        ok: true,
        value: {
          width: barcode.widthMm,
          height: barcode.heightMm,
          markup: `<g transform="scale(${String(barcode.document.size.moduleWidthMm)})">${barcode.markup}</g>`,
          barcode,
        },
      };
    }
    case 'text':
      return drawText(content);
    case 'shape':
      return drawShape(content);
    case 'image':
      return drawImage(content);
  }
}

function drawText(content: TextContent): Result<Artwork, string> {
  const { font, fontSize, width, colour } = content;
  if (!within(fontSize, FONT_SIZE)) {
    return fail(
      `Text size must be between ${String(FONT_SIZE.min)} and ${String(FONT_SIZE.max)} pt.`,
    );
  }
  if (!within(width, ELEMENT_SIZE)) return fail('This text box is too wide or too narrow.');
  if (!isValidHexColour(colour))
    return fail('Enter the colour as six hex digits, such as #1b2430.');
  const text = normaliseText(content.text);
  if (text.length > MAX_TEXT_LENGTH) {
    return fail(`Keep each text box to ${String(MAX_TEXT_LENGTH)} characters.`);
  }
  if (!usesSimpleScripts(text)) {
    return fail("Striotype can't set this script yet. Add it as an image instead.");
  }
  if (!isFontLoaded(font)) return fail('This font is no longer available. Choose another one.');
  const missing = findMissingCharacter(font, text.replaceAll('\n', ''));
  if (missing !== undefined) {
    return fail(`This font has no ${describe(missing)}. Choose another font.`);
  }
  return { ok: true, value: { ...layOutText({ ...content, text }), barcode: null } };
}

function drawShape(content: ShapeContent): Result<Artwork, string> {
  const { shape, width, height, fill, stroke, strokeWidth, radius } = content;
  if (!within(width, ELEMENT_SIZE) || !within(height, ELEMENT_SIZE)) {
    return fail('This shape is too large or too small.');
  }
  for (const colour of [fill, stroke]) {
    if (colour !== null && !isValidHexColour(colour)) {
      return fail('Enter the colour as six hex digits, such as #1b2430.');
    }
  }
  if (stroke && !within(strokeWidth, STROKE_WIDTH))
    return fail('This outline is too thick or thin.');

  // The outline sits inside the edge, so the shape measures exactly what it says.
  const line = stroke && shape !== 'line' ? Math.min(strokeWidth, width / 2, height / 2) : 0;
  const paint = [
    `fill="${fill ?? 'none'}"`,
    ...(stroke && line > 0 ? [`stroke="${stroke}" stroke-width="${String(line)}"`] : []),
  ].join(' ');
  const inner = { width: width - line, height: height - line };
  const corner = Math.max(0, Math.min(radius, width / 2, height / 2) - line / 2);
  const markup =
    shape === 'ellipse'
      ? `<ellipse ${paint} cx="${String(width / 2)}" cy="${String(height / 2)}" rx="${String(inner.width / 2)}" ry="${String(inner.height / 2)}"/>`
      : `<rect ${paint} x="${String(line / 2)}" y="${String(line / 2)}" width="${String(inner.width)}" height="${String(inner.height)}"${shape === 'rectangle' && corner > 0 ? ` rx="${String(corner)}"` : ''}/>`;
  return { ok: true, value: { width, height, markup, barcode: null } };
}

function drawImage({ source, width, ratio }: ImageContent): Result<Artwork, string> {
  const height = width * ratio;
  if (!within(width, ELEMENT_SIZE) || !within(height, ELEMENT_SIZE)) {
    return fail('This image is too large or too small.');
  }
  // The strict pattern also keeps anything but base64 out of the markup.
  if (!IMAGE_SOURCE.test(source)) return fail("This image can't be used.");
  return {
    ok: true,
    value: {
      width,
      height,
      markup: `<image href="${source}" width="${String(width)}" height="${String(height)}" preserveAspectRatio="none"/>`,
      barcode: null,
    },
  };
}

export function within(value: number, { min, max }: Range): boolean {
  return Number.isFinite(value) && value >= min - 1e-6 && value <= max + 1e-6;
}

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}
