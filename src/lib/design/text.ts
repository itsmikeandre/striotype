/** Lays out text as outlines, using the fonts and glyph shapes of the barcode encoder. */
import { drawingSVG } from '@bwip-js/generic';
import { num } from '../barcode/render';
import type { Size, TextContent } from './types';

/** Encoder units per em. Letter widths are whole units, so this sets their precision. */
const EM = 256;
const LINE_HEIGHT = 1.25;
/** Distance from the top of a line to its baseline, in ems. */
const BASELINE = 0.95;

export const MM_PER_POINT = 25.4 / 72;

/**
 * Scripts whose letters stand on their own from left to right. Others need joining or reordering
 * that this renderer doesn't do, and a wrong result could go unnoticed on a label.
 */
const SIMPLE_SCRIPTS =
  /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Common}]*$/u;

/** The text as it will be drawn: composed accents, plain line breaks and no tabs. */
export function normaliseText(text: string): string {
  return text
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '    ')
    .replace(/\u00a0/g, ' ');
}

export function usesSimpleScripts(text: string): boolean {
  return SIMPLE_SCRIPTS.test(text);
}

/** Draws text whose font is known to have every character. */
export function layOutText(content: TextContent): Size & { markup: string } {
  const { font, align, colour, width } = content;
  const em = content.fontSize * MM_PER_POINT;
  const scale = em / EM;
  const available = width / scale;
  const lines = normaliseText(content.text)
    .split('\n')
    .flatMap((line) => wrap(line, font, available));

  const paths = lines.map((line, index) => {
    const slack = available - measure(line, font);
    const x = align === 'left' ? 0 : align === 'right' ? slack : slack / 2;
    return outline(line, font, Math.round(x), Math.round((index * LINE_HEIGHT + BASELINE) * EM));
  });
  return {
    width,
    height: lines.length * LINE_HEIGHT * em,
    markup: `<g fill="${colour}" fill-rule="nonzero" transform="scale(${String(scale)})">${paths.join('')}</g>`,
  };
}

/** Breaks a line at spaces. A word wider than the box is broken between letters. */
function wrap(line: string, font: string, available: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of line.split(/(?<= )/)) {
    if (measure((current + word).trimEnd(), font) <= available) {
      current += word;
      continue;
    }
    if (current.trim() !== '') lines.push(current.trimEnd());
    current = '';
    for (const character of word) {
      if (current !== '' && measure((current + character).trimEnd(), font) > available) {
        lines.push(current);
        current = '';
      }
      current += character;
    }
  }
  lines.push(current.trimEnd());
  return lines;
}

const advances = new Map<string, number>();

function measure(text: string, font: string): number {
  let width = 0;
  for (const character of text) {
    const key = font + character;
    let advance = advances.get(key);
    if (advance === undefined) {
      // The last character counts only its visible part, so the difference is one full advance.
      const drawing = drawingSVG();
      const one = drawing.measure(character, font, EM, EM).width;
      advance = drawing.measure(character + character, font, EM, EM).width - one;
      advances.set(key, advance);
    }
    width += advance;
  }
  return width;
}

function outline(text: string, font: string, x: number, baseline: number): string {
  const drawing = drawingSVG();
  drawing.setopts?.({
    bcid: 'code128',
    text: '',
    paddingleft: 0,
    paddingright: 0,
    paddingtop: 0,
    paddingbottom: 0,
  });
  drawing.init(EM, EM);
  drawing.text(x, baseline, text, '000000', { name: font, width: EM, height: EM, dx: 0 });
  return [...drawing.end().matchAll(/ d="([^"]+)"/g)]
    .map(([, d = '']) => `<path d="${d.replace(/-?\d+\.\d+/g, (value) => num(Number(value)))}"/>`)
    .join('');
}
