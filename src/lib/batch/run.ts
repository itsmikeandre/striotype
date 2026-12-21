/**
 * Runs batch work in small steps, so the page stays responsive and the work can be cancelled.
 * The steps themselves are the pure functions in records.ts and layout.ts.
 */
import { designBody } from '../design/render';
import type { Design } from '../design/types';
import type { Table } from './csv';
import { composePage, type PagePlan, type PrintPart } from './layout';
import { applyRow, checkRow, type Mapping, type RowCheck } from './records';

/** Rows checked, or labels drawn, between pauses for the page to respond. */
const STEP = 100;

export interface Progress {
  done: number;
  total: number;
}

interface Options {
  signal?: AbortSignal | undefined;
  onProgress?: ((progress: Progress) => void) | undefined;
}

const pause = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

/** Checks every row in order. Rejects with an `AbortError` when cancelled. */
export async function checkRows(
  design: Design,
  table: Table,
  mapping: Mapping,
  { signal, onProgress }: Options = {},
): Promise<RowCheck[]> {
  const seen = new Map<string, number>();
  const checks: RowCheck[] = [];
  for (let index = 0; index < table.rows.length; index++) {
    checks.push(checkRow(design, table, mapping, index, seen));
    if ((index + 1) % STEP === 0) {
      onProgress?.({ done: index + 1, total: table.rows.length });
      await pause();
      signal?.throwIfAborted();
    }
  }
  onProgress?.({ done: table.rows.length, total: table.rows.length });
  return checks;
}

/**
 * Draws the pages of one print part. `labels` lists the table row behind each label, in order;
 * `null` rows are copies of the design as it is.
 */
export async function drawPages(
  design: Design,
  table: Table | null,
  mapping: Mapping,
  labels: readonly (number | null)[],
  plan: PagePlan,
  part: PrintPart,
  { signal, onProgress }: Options = {},
): Promise<string[]> {
  const size = { width: design.width, height: design.height };
  // Repeated rows share their artwork, so a row with a quantity of 500 is drawn once.
  const bodies = new Map<number | null, string>();
  const body = (row: number | null) => {
    let found = bodies.get(row);
    if (found === undefined) {
      found =
        row === null || !table
          ? designBody(design)
          : designBody(applyRow(design, mapping, table.rows[row] ?? []));
      bodies.set(row, found);
    }
    return found;
  };

  const pages: string[] = [];
  const total = part.lastLabel - part.firstLabel + 1;
  for (let page = 0; page < part.pages; page++) {
    const first = part.firstLabel + page * plan.perPage;
    const last = Math.min(part.lastLabel + 1, first + plan.perPage);
    const onPage = labels.slice(first, last).map(body);
    pages.push(composePage(plan, size, onPage));
    onProgress?.({ done: last - part.firstLabel, total });
    if (bodies.size > STEP || page % 10 === 9) {
      bodies.clear();
      await pause();
      signal?.throwIfAborted();
    }
  }
  return pages;
}
