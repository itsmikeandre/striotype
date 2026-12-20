import {
  INK,
  LOGO_WIDTH,
  MARK_PATH,
  MARK_SIZE,
  SPECTRUM,
  SPECTRUM_LINE,
  WORDMARK_PATH,
  WORDMARK_POSITION,
} from '../src/lib/brand.ts';

const { x1, y1, x2, y2 } = SPECTRUM_LINE;
const gradient = `<linearGradient id="spectrum" gradientUnits="userSpaceOnUse" x1="${String(x1)}" y1="${String(y1)}" x2="${String(x2)}" y2="${String(y2)}">${SPECTRUM.map(({ offset, colour }) => `<stop offset="${String(offset)}" stop-color="${colour}"/>`).join('')}</linearGradient>`;

const mark = (fill: string) => `<path fill="${fill}" d="${MARK_PATH}"/>`;
const wordmark = (fill: string) =>
  `<path fill="${fill}" transform="translate(${String(WORDMARK_POSITION.x)} ${String(WORDMARK_POSITION.y)})" d="${WORDMARK_PATH}"/>`;

function svg(viewBox: string, body: string, title = '<title>Striotype</title>') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${title}${body}</svg>\n`;
}

const square = `0 0 ${String(MARK_SIZE)} ${String(MARK_SIZE)}`;
const horizontal = `0 0 ${String(LOGO_WIDTH)} ${String(MARK_SIZE)}`;
const spectrumMark = gradient + mark('url(#spectrum)');

/** Vector files, by path under `public/`. */
export const brandFiles: Record<string, string> = {
  'brand/striotype-logo.svg': svg(horizontal, spectrumMark + wordmark(INK)),
  'brand/striotype-logo-dark.svg': svg(horizontal, mark(INK) + wordmark(INK)),
  'brand/striotype-logo-light.svg': svg(horizontal, mark('#fff') + wordmark('#fff')),
  'brand/striotype-mark.svg': svg(square, spectrumMark),
  'brand/striotype-mark-dark.svg': svg(square, mark(INK)),
  'brand/striotype-mark-light.svg': svg(square, mark('#fff')),
  'favicon.svg': svg(square, spectrumMark),
};

// Operating systems crop and fill icons, so these need a background and a safe margin.
const icon = svg('-8 -8 32 32', `<path fill="#fff" d="M-8-8h32v32H-8z"/>${spectrumMark}`);
const social = svg(
  '-52.5 -44.25 200 104.5',
  `<path fill="#f8f9fc" d="M-52.5-44.25h200v104.5h-200z"/>${spectrumMark}${wordmark(INK)}`,
);

/** PNG files, for places that do not accept SVG. */
export const rasterFiles = [
  { path: 'apple-touch-icon.png', svg: icon, width: 180 },
  { path: 'icon-192.png', svg: icon, width: 192 },
  { path: 'icon-512.png', svg: icon, width: 512 },
  { path: 'social.png', svg: social, width: 1200 },
];
