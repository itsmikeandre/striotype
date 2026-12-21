/**
 * Turns one design and a table into labels. Each row fills the mapped barcodes and text boxes of a
 * copy of the design; everything else stays exactly as designed. Rows are checked with the same
 * validation and rendering as a single design, and nothing is skipped, merged or reordered.
 */
import { FORMATS } from '../barcode/formats';
import { renderContent } from '../design/content';
import { adviseDesign, findProblems } from '../design/render';
import type { Design, DesignElement } from '../design/types';
import { count } from './count';
import type { Table } from './csv';

/** Measured limits that keep checking and printing responsive. See docs/batch-printing.md. */
export const BATCH_LIMITS = {
  /** Copies of one row, or of the whole design. */
  maxQuantity: 1_000,
  /** Labels in one batch, across all rows. */
  maxLabels: 10_000,
} as const;

export interface Field {
  elementId: string;
  label: string;
  kind: 'barcode' | 'text';
}

/** A column for each element that takes one. Elements left out keep their designed content. */
export interface Mapping {
  columns: Readonly<Record<string, number>>;
  /** The column holding the number of copies of each row, or none for one copy each. */
  quantity: number | null;
}

/** Barcodes and text boxes, which are the elements that can take values from a table. */
export function fieldsOf(design: Design): Field[] {
  const counts = new Map<string, number>();
  return design.elements.flatMap(({ id, content }) => {
    let base: string;
    if (content.kind === 'barcode') base = FORMATS[content.document.symbology].name;
    else if (content.kind === 'text') {
      const text = content.text.replace(/\s+/g, ' ').trim();
      base = `Text “${text.length > 24 ? `${text.slice(0, 23)}…` : text}”`;
    } else return [];
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    return [
      { elementId: id, label: count > 1 ? `${base} (${String(count)})` : base, kind: content.kind },
    ];
  });
}

/**
 * Suggests a mapping from column names: a column named like a field's current value or kind.
 * Only a suggestion, shown for the user to confirm.
 */
export function suggestMapping(design: Design, table: Table): Mapping {
  const headers = table.headers.map((header) => header.trim().toLowerCase());
  const find = (...names: string[]) => {
    const index = headers.findIndex((header) => names.includes(header));
    return index === -1 ? undefined : index;
  };
  const columns: Record<string, number> = {};
  const used = new Set<number>();
  for (const field of fieldsOf(design)) {
    const column =
      field.kind === 'barcode'
        ? find('barcode', 'code', 'data', 'gtin', 'ean', 'sku', 'sscc', 'value')
        : undefined;
    if (column !== undefined && !used.has(column)) {
      columns[field.elementId] = column;
      used.add(column);
    }
  }
  const quantity = find('quantity', 'qty', 'copies', 'count');
  return { columns, quantity: quantity !== undefined && !used.has(quantity) ? quantity : null };
}

/** A copy of the design holding one row's values. The original design is never changed. */
export function applyRow(design: Design, mapping: Mapping, row: readonly string[]): Design {
  return {
    ...design,
    elements: design.elements.map((element): DesignElement => {
      const column = mapping.columns[element.id];
      if (column === undefined) return element;
      const value = row[column] ?? '';
      const { content } = element;
      if (content.kind === 'barcode') {
        return {
          ...element,
          content: { ...content, document: { ...content.document, data: value } },
        };
      }
      if (content.kind === 'text') return { ...element, content: { ...content, text: value } };
      return element;
    }),
  };
}

export type QuantityResult = { ok: true; value: number } | { ok: false; error: string };

/** A whole number of copies from 1 to the limit. Spaces around it are allowed; nothing else. */
export function parseQuantity(cell: string): QuantityResult {
  const text = cell.trim();
  if (text === '') return { ok: false, error: 'The quantity is empty.' };
  if (!/^\d+$/.test(text)) {
    return { ok: false, error: `The quantity “${text.slice(0, 12)}” isn’t a whole number.` };
  }
  const value = Number(text);
  if (value < 1) return { ok: false, error: 'The quantity must be at least 1.' };
  if (value > BATCH_LIMITS.maxQuantity) {
    return {
      ok: false,
      error: `The quantity is over ${count(BATCH_LIMITS.maxQuantity)}. Split this row into several rows.`,
    };
  }
  return { ok: true, value };
}

export interface RowCheck {
  /** Position in the table, from 0. Shown to people as row `index + 1`. */
  index: number;
  quantity: number;
  /** Reasons the row can't be printed. Empty when it can. */
  problems: readonly string[];
  /** Serious advice, such as text now covering a barcode. It doesn't stop printing. */
  warnings: readonly string[];
  /** An earlier row with exactly the same mapped values, which may be intended or a mistake. */
  repeats: number | null;
}

/** Checks one row. `seen` remembers earlier rows' values to point out repeats. */
export function checkRow(
  design: Design,
  table: Table,
  mapping: Mapping,
  index: number,
  seen: Map<string, number>,
): RowCheck {
  const row = table.rows[index] ?? [];
  const problems: string[] = [];
  let quantity = 1;
  if (mapping.quantity !== null) {
    const parsed = parseQuantity(row[mapping.quantity] ?? '');
    if (parsed.ok) quantity = parsed.value;
    else {
      quantity = 0;
      problems.push(parsed.error);
    }
  }

  const filled = applyRow(design, mapping, row);
  const fields = fieldsOf(design);
  for (const element of filled.elements) {
    if (mapping.columns[element.id] === undefined) continue;
    const artwork = renderContent(element.content);
    if (!artwork.ok) {
      const label = fields.find((field) => field.elementId === element.id)?.label ?? 'An item';
      // Barcode messages usually name the format already.
      const name = label.replace(/ \(\d+\)$/, '');
      problems.push(artwork.error.includes(name) ? artwork.error : `${label}: ${artwork.error}`);
    }
  }

  const warnings: string[] = [];
  if (problems.length === 0) {
    for (const { id, severity, message } of adviseDesign(filled)) {
      // Each label is cut to its own size, so artwork beyond the edge would be clipped.
      if (id === 'off-page') {
        problems.push(
          'A barcode no longer fits on the label with this value. Make the label larger or the barcode smaller.',
        );
      } else if (severity === 'serious') warnings.push(message);
    }
  }

  const key = JSON.stringify(Object.values(mapping.columns).map((column) => row[column]));
  const repeats = seen.get(key) ?? null;
  if (repeats === null) seen.set(key, index);

  return {
    index,
    quantity,
    problems: [...new Set(problems)],
    warnings: [...new Set(warnings)],
    repeats,
  };
}

/** Problems with the design itself, which would stop every label. */
export function designProblems(design: Design, mapping: Mapping): string[] {
  // Mapped elements are checked row by row, so their designed placeholder values don't count.
  return findProblems(design)
    .filter(({ elementId }) => elementId === '' || mapping.columns[elementId] === undefined)
    .map(({ message }) => message);
}

export interface BatchSummary {
  rows: number;
  validRows: number;
  invalidRows: number;
  /** Labels that would print: valid rows only, each repeated by its quantity. */
  labels: number;
}

export function summarise(checks: readonly RowCheck[]): BatchSummary {
  const valid = checks.filter((check) => check.problems.length === 0);
  return {
    rows: checks.length,
    validRows: valid.length,
    invalidRows: checks.length - valid.length,
    labels: valid.reduce((sum, check) => sum + check.quantity, 0),
  };
}

/**
 * The row behind each label, in order: row 1's copies, then row 2's, and so on. Invalid rows are
 * left out only when `excludeInvalid` is set, which the user chooses after seeing them listed.
 */
export function labelRows(checks: readonly RowCheck[], excludeInvalid: boolean): number[] | null {
  const invalid = checks.some((check) => check.problems.length > 0);
  if (invalid && !excludeInvalid) return null;
  const rows: number[] = [];
  for (const check of checks) {
    if (check.problems.length > 0) continue;
    for (let copy = 0; copy < check.quantity; copy++) rows.push(check.index);
  }
  return rows;
}
