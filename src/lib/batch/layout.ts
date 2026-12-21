/**
 * Places labels on pages, in millimetres. Labels are never scaled, stretched or cut to fit: if a
 * label doesn't fit, the layout is refused with the reason.
 */
import { num } from '../barcode/render';
import type { Result } from '../barcode/types';
import type { Size } from '../design/types';

export const A4: Size = { width: 210, height: 297 };

/** Most office printers can't print this close to the edge of the paper. */
export const PRINTER_MARGIN_MM = 4;

/** Labels in one print job. Larger batches print in parts of whole pages. */
export const MAX_LABELS_PER_PRINT = 1_000;

export interface SheetSettings {
  marginTop: number;
  marginLeft: number;
  marginRight: number;
  marginBottom: number;
  /** Space between labels across and down. */
  gapX: number;
  gapY: number;
  /** Fewer columns or rows than fit, to match a label sheet. `null` for as many as fit. */
  columns: number | null;
  rows: number | null;
}

export const DEFAULT_SHEET: SheetSettings = {
  marginTop: 10,
  marginLeft: 10,
  marginRight: 10,
  marginBottom: 10,
  gapX: 2,
  gapY: 2,
  columns: null,
  rows: null,
};

export type PrintLayout = { kind: 'roll' } | ({ kind: 'sheet' } & SheetSettings);

export interface PagePlan {
  page: Size;
  columns: number;
  rows: number;
  perPage: number;
  /** Top left of each label slot on a page, in reading order. */
  slots: readonly { x: number; y: number }[];
  warnings: readonly string[];
}

const LIMIT = { margin: 100, gap: 50, grid: 50 };

export function planPages(label: Size, layout: PrintLayout): Result<PagePlan, string> {
  if (layout.kind === 'roll') {
    return {
      ok: true,
      value: {
        page: { width: label.width, height: label.height },
        columns: 1,
        rows: 1,
        perPage: 1,
        slots: [{ x: 0, y: 0 }],
        warnings: [],
      },
    };
  }

  const { marginTop, marginLeft, marginRight, marginBottom, gapX, gapY } = layout;
  const measures = [marginTop, marginLeft, marginRight, marginBottom];
  if (measures.some((value) => !Number.isFinite(value) || value < 0 || value > LIMIT.margin)) {
    return fail(`Margins must be between 0 and ${String(LIMIT.margin)} mm.`);
  }
  if ([gapX, gapY].some((value) => !Number.isFinite(value) || value < 0 || value > LIMIT.gap)) {
    return fail(`Spacing must be between 0 and ${String(LIMIT.gap)} mm.`);
  }
  for (const count of [layout.columns, layout.rows]) {
    if (count !== null && (!Number.isInteger(count) || count < 1 || count > LIMIT.grid)) {
      return fail(`Columns and rows must be whole numbers from 1 to ${String(LIMIT.grid)}.`);
    }
  }

  const page = A4;
  const across = page.width - marginLeft - marginRight;
  const down = page.height - marginTop - marginBottom;
  // A tiny allowance, so labels that fit exactly aren't lost to rounding.
  const fit = (space: number, size: number, gap: number) =>
    Math.floor((space + gap + 1e-6) / (size + gap));
  const fitColumns = fit(across, label.width, gapX);
  const fitRows = fit(down, label.height, gapY);

  if (fitColumns < 1 || fitRows < 1) {
    return fail(
      `A ${num(label.width)} × ${num(label.height)} mm label doesn’t fit on A4 inside these margins. Reduce the margins, or print on a label roll.`,
    );
  }
  if (layout.columns !== null && layout.columns > fitColumns) {
    return fail(
      `Only ${String(fitColumns)} column${fitColumns === 1 ? '' : 's'} of this label fit across A4 with these margins and spacing.`,
    );
  }
  if (layout.rows !== null && layout.rows > fitRows) {
    return fail(
      `Only ${String(fitRows)} row${fitRows === 1 ? '' : 's'} of this label fit down A4 with these margins and spacing.`,
    );
  }

  const columns = layout.columns ?? fitColumns;
  const rows = layout.rows ?? fitRows;
  const slots = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      slots.push({
        x: marginLeft + column * (label.width + gapX),
        y: marginTop + row * (label.height + gapY),
      });
    }
  }

  const warnings: string[] = [];
  if (Math.min(...measures) < PRINTER_MARGIN_MM) {
    warnings.push(
      `Most office printers can’t print within about ${String(PRINTER_MARGIN_MM)} mm of the edge, so labels near it may be cut off.`,
    );
  }
  return { ok: true, value: { page, columns, rows, perPage: columns * rows, slots, warnings } };
}

export interface PrintPart {
  /** First and last label in the part, counted from 0, and the pages they fill. */
  firstLabel: number;
  lastLabel: number;
  firstPage: number;
  pages: number;
}

/** Splits a batch into print jobs of whole pages, so no label is printed twice or missed. */
export function splitIntoParts(labels: number, perPage: number): PrintPart[] {
  const pagesPerPart = Math.max(1, Math.floor(MAX_LABELS_PER_PRINT / perPage));
  const totalPages = Math.ceil(labels / perPage);
  const parts: PrintPart[] = [];
  for (let firstPage = 0; firstPage < totalPages; firstPage += pagesPerPart) {
    const pages = Math.min(pagesPerPart, totalPages - firstPage);
    const firstLabel = firstPage * perPage;
    parts.push({
      firstLabel,
      lastLabel: Math.min(labels, firstLabel + pages * perPage) - 1,
      firstPage,
      pages,
    });
  }
  return parts;
}

/**
 * One page as SVG. Each label is the design's own artwork in a viewport the size of the label,
 * which clips anything placed beyond its edges exactly as a single print would.
 */
export function composePage(
  plan: Pick<PagePlan, 'page' | 'slots'>,
  label: Size,
  labels: readonly string[],
): string {
  const placed = labels.map((body, slot) => {
    const position = plan.slots[slot];
    if (!position) return '';
    return `<svg x="${num(position.x)}" y="${num(position.y)}" width="${num(label.width)}" height="${num(label.height)}" viewBox="0 0 ${num(label.width)} ${num(label.height)}">${body}</svg>`;
  });
  const { width, height } = plan.page;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}mm" height="${num(height)}mm" viewBox="0 0 ${num(width)} ${num(height)}">`,
    ...placed,
    '</svg>\n',
  ].join('\n');
}

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}
