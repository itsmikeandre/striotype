/**
 * Reads CSV and pasted tables. Every cell stays a string exactly as written: leading zeros,
 * spaces and case are kept, and nothing is evaluated, so a cell starting with = is only text.
 */
import type { Result } from '../barcode/types';
import { count } from './count';

/** Measured to stay responsive on mid-range phones. See docs/batch-printing.md. */
export const CSV_LIMITS = {
  maxBytes: 5_000_000,
  maxRows: 10_000,
  maxColumns: 100,
  maxCellLength: 4_000,
} as const;

export const DELIMITERS = [
  { value: ',', label: 'Comma' },
  { value: ';', label: 'Semicolon' },
  { value: '\t', label: 'Tab' },
  { value: '|', label: 'Vertical bar' },
] as const;

export type Delimiter = (typeof DELIMITERS)[number]['value'];

export interface Table {
  headers: readonly string[];
  /** Data rows, each with exactly one cell per header. */
  rows: readonly (readonly string[])[];
  delimiter: Delimiter;
}

export interface Detected {
  delimiter: Delimiter;
  /** More than one delimiter gives a consistent table, so the user should confirm the choice. */
  ambiguous: boolean;
}

/** Splits text into records, respecting quotes. Stops early after `limit` records. */
function split(text: string, delimiter: Delimiter, limit = Infinity): Result<string[][], string> {
  const records: string[][] = [];
  let record: string[] = [];
  let cell = '';
  let quoted = false;
  let wasQuoted = false;
  let wasQuotedRecord = false;
  let line = 1;
  let index = 0;

  const endCell = () => {
    record.push(cell);
    cell = '';
    wasQuoted = false;
  };
  const endRecord = () => {
    endCell();
    // A line with nothing on it is a gap, not a record with one empty value.
    if (!(record.length === 1 && record[0] === '' && !wasQuotedRecord)) records.push(record);
    record = [];
    wasQuotedRecord = false;
  };

  while (index < text.length && records.length < limit) {
    const character = text[index] ?? '';
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 2;
          continue;
        }
        quoted = false;
        index += 1;
        continue;
      }
      if (character === '\n') line += 1;
      cell += character;
      index += 1;
      continue;
    }
    if (character === '"' && cell === '' && !wasQuoted) {
      quoted = true;
      wasQuoted = true;
      wasQuotedRecord = true;
      index += 1;
      continue;
    }
    if (wasQuoted && character !== delimiter && character !== '\n' && character !== '\r') {
      return {
        ok: false,
        error: `Line ${String(line)} has text straight after a closing quote. Put the whole value inside the quotes.`,
      };
    }
    if (character === delimiter) {
      endCell();
    } else if (character === '\r' || character === '\n') {
      endRecord();
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      line += 1;
    } else {
      cell += character;
    }
    index += 1;
  }

  if (quoted) {
    return { ok: false, error: 'A quoted value is never closed. Check for a missing quote mark.' };
  }
  if (records.length < limit && (cell !== '' || record.length > 0 || wasQuoted)) endRecord();
  return { ok: true, value: records };
}

/** Picks the delimiter that gives the same number of columns on every line, preferring commas. */
export function detectDelimiter(text: string): Detected {
  const sample = stripBom(text).slice(0, 64_000);
  const consistent = DELIMITERS.map(({ value }) => value).filter((delimiter) => {
    const records = split(sample, delimiter, 20);
    if (!records.ok || records.value.length === 0) return false;
    // The sample may end part-way through a record.
    const complete = records.value.length > 1 ? records.value.slice(0, -1) : records.value;
    const columns = complete[0]?.length ?? 0;
    return columns > 1 && complete.every((record) => record.length === columns);
  });
  return { delimiter: consistent[0] ?? ',', ambiguous: consistent.length > 1 };
}

/**
 * Parses a whole table. The first record is the header. Rows with too few or too many values are
 * refused rather than padded or cut, so no data is lost or invented.
 */
export function parseTable(text: string, delimiter: Delimiter): Result<Table, string> {
  if (new Blob([text]).size > CSV_LIMITS.maxBytes) {
    return {
      ok: false,
      error: `This file is larger than ${String(CSV_LIMITS.maxBytes / 1_000_000)} MB. Split it into smaller files and print them in turn.`,
    };
  }
  const records = split(stripBom(text), delimiter);
  if (!records.ok) return records;
  const [header, ...rows] = records.value;
  if (!header || header.every((cell) => cell.trim() === '')) {
    return { ok: false, error: 'The first line should name the columns, such as SKU,Name,Price.' };
  }
  if (rows.length === 0) {
    return { ok: false, error: 'There are column names but no rows of data under them.' };
  }
  if (header.length > CSV_LIMITS.maxColumns) {
    return {
      ok: false,
      error: `This table has ${String(header.length)} columns. Striotype reads up to ${String(CSV_LIMITS.maxColumns)}.`,
    };
  }
  if (rows.length > CSV_LIMITS.maxRows) {
    return {
      ok: false,
      error: `This table has ${count(rows.length)} rows. Striotype reads up to ${count(CSV_LIMITS.maxRows)} at a time, so split it into smaller files.`,
    };
  }
  const uneven = rows.findIndex((row) => row.length !== header.length);
  if (uneven !== -1) {
    const row = rows[uneven] ?? [];
    return {
      ok: false,
      error: `Row ${String(uneven + 1)} has ${String(row.length)} values, but there are ${String(header.length)} columns. Check its delimiters and quotes, or choose another delimiter.`,
    };
  }
  const long = rows.findIndex((row) => row.some((cell) => cell.length > CSV_LIMITS.maxCellLength));
  if (long !== -1) {
    return {
      ok: false,
      error: `Row ${String(long + 1)} has a value over ${count(CSV_LIMITS.maxCellLength)} characters.`,
    };
  }
  return { ok: true, value: { headers: header, rows, delimiter } };
}

/** A column's name for lists and menus. Blank and repeated headers stay distinguishable. */
export function columnName(table: Pick<Table, 'headers'>, column: number): string {
  const header = table.headers[column]?.trim() ?? '';
  const letter = columnLetter(column);
  return header === '' ? `Column ${letter}` : `${header} (${letter})`;
}

function columnLetter(column: number): string {
  let letters = '';
  let remaining = column + 1;
  while (remaining > 0) {
    const digit = (remaining - 1) % 26;
    letters = String.fromCharCode(65 + digit) + letters;
    remaining = Math.floor((remaining - 1) / 26);
  }
  return letters;
}

function stripBom(text: string): string {
  return text.startsWith('\uFEFF') ? text.slice(1) : text;
}

/** Quotes a value for CSV only when it needs it. Used for the example file. */
export function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}
