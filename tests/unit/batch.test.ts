import { describe, expect, it } from 'vitest';
import { createDocument } from '../../src/lib/barcode/defaults';
import {
  columnName,
  CSV_LIMITS,
  detectDelimiter,
  parseTable,
  type Table,
} from '../../src/lib/batch/csv';
import {
  composePage,
  DEFAULT_SHEET,
  MAX_LABELS_PER_PRINT,
  planPages,
  splitIntoParts,
} from '../../src/lib/batch/layout';
import {
  applyRow,
  BATCH_LIMITS,
  checkRow,
  designProblems,
  fieldsOf,
  labelRows,
  parseQuantity,
  summarise,
  suggestMapping,
  type Mapping,
  type RowCheck,
} from '../../src/lib/batch/records';
import { designBody, renderDesign } from '../../src/lib/design/render';
import { createText } from '../../src/lib/design/templates';
import type { Design } from '../../src/lib/design/types';
import { decodePng } from '../support/decode';
import { Resvg } from '@resvg/resvg-js';

const table = (text: string, delimiter: Table['delimiter'] = ',') => {
  const result = parseTable(text, delimiter);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

const failure = (text: string, delimiter: Table['delimiter'] = ',') => {
  const result = parseTable(text, delimiter);
  if (result.ok) throw new Error('Parsed.');
  return result.error;
};

/** A 50 × 30 mm label with an EAN-13 and a price. */
function shelfLabel(): Design {
  return {
    version: 1,
    name: 'Shelf',
    width: 50,
    height: 30,
    background: '#ffffff',
    autoSize: false,
    elements: [
      {
        id: 'code',
        x: 3,
        y: 2,
        rotation: 0,
        content: {
          kind: 'barcode',
          document: { ...createDocument('ean13'), size: { moduleWidthMm: 0.33, barHeightMm: 12 } },
        },
      },
      {
        id: 'price',
        x: 3,
        y: 22,
        rotation: 0,
        content: createText('R 0.00', { width: 44, fontSize: 10 }),
      },
      {
        id: 'note',
        x: 30,
        y: 22,
        rotation: 0,
        content: {
          kind: 'shape',
          shape: 'rectangle',
          width: 5,
          height: 5,
          fill: '#000000',
          stroke: null,
          strokeWidth: 0.2,
          radius: 0,
        },
      },
    ],
  };
}

const MAPPING: Mapping = { columns: { code: 0, price: 1 }, quantity: 2 };

function checkAll(design: Design, data: Table, mapping: Mapping): RowCheck[] {
  const seen = new Map<string, number>();
  return data.rows.map((_, index) => checkRow(design, data, mapping, index, seen));
}

describe('CSV', () => {
  it('keeps every value exactly as written', () => {
    const data = table(
      'SKU,Name,Code\n007,  Rooibos 80s ,6001234000006\nab-1,"Mielie meal, 2.5 kg",=1+1\n',
    );
    expect(data.rows).toEqual([
      ['007', '  Rooibos 80s ', '6001234000006'],
      ['ab-1', 'Mielie meal, 2.5 kg', '=1+1'],
    ]);
  });

  it('reads quotes, escaped quotes, line breaks in quotes and empty cells', () => {
    const data = table('a,b,c\r\n"say ""hi""","two\r\nlines",\r\n"",x,""');
    expect(data.rows).toEqual([
      ['say "hi"', 'two\r\nlines', ''],
      ['', 'x', ''],
    ]);
  });

  it('strips a byte order mark and accepts CR, LF and CRLF line ends', () => {
    expect(table('\uFEFFa,b\r1,2\n3,4\r\n5,6').rows).toEqual([
      ['1', '2'],
      ['3', '4'],
      ['5', '6'],
    ]);
    expect(table('\uFEFFa,b\n1,2').headers).toEqual(['a', 'b']);
  });

  it('ignores blank lines but keeps a row of empty values', () => {
    expect(table('a,b\n\n1,2\n\n,\n').rows).toEqual([
      ['1', '2'],
      ['', ''],
    ]);
  });

  it('reads Unicode text unchanged', () => {
    expect(table('name\nGrüße 日本 👋\nIsiXhosa: ñ').rows).toEqual([
      ['Grüße 日本 👋'],
      ['IsiXhosa: ñ'],
    ]);
  });

  it.each([
    ['a,b\n1,2,3', 'Row 1 has 3 values'],
    ['a,b\n1', 'Row 1 has 1 values'],
    ['a,b\n"1,2', 'never closed'],
    ['a,b\n"1"x,2', 'after a closing quote'],
    ['a,b\n', 'no rows'],
    ['', 'name the columns'],
    [',\n1,2', 'name the columns'],
  ])('refuses %j', (text, message) => {
    expect(failure(text)).toContain(message);
  });

  it('refuses tables over its limits', () => {
    expect(failure(`a\n${'1\n'.repeat(CSV_LIMITS.maxRows + 1)}`)).toContain('10 000');
    expect(
      failure(
        `${Array.from({ length: 101 }, (_, i) => `c${String(i)}`).join(',')}\n${'1,'.repeat(100)}1`,
      ),
    ).toContain('101 columns');
    expect(failure(`a\n${'x'.repeat(CSV_LIMITS.maxCellLength + 1)}`)).toContain('over 4');
  });

  it.each([
    ['a,b,c\n1,2,3\n4,5,6', ',', false],
    ['a;b;c\n1,5;2;3\n4;5;6', ';', false],
    ['a\tb\n1\t2', '\t', false],
    ['a|b\n1|2', '|', false],
    ['a,b;c\n1,2;3', ',', true],
    ['single\nvalue', ',', false],
  ] as const)('detects the delimiter of %j', (text, delimiter, ambiguous) => {
    expect(detectDelimiter(text)).toEqual({ delimiter, ambiguous });
  });

  it('names blank and repeated columns apart', () => {
    const data = table('Code,,Code\n1,2,3');
    expect([0, 1, 2].map((column) => columnName(data, column))).toEqual([
      'Code (A)',
      'Column B',
      'Code (C)',
    ]);
    expect(columnName({ headers: Array<string>(28).fill('') }, 27)).toBe('Column AB');
  });
});

describe('quantities', () => {
  it.each([
    ['1', 1],
    [' 12 ', 12],
    [String(BATCH_LIMITS.maxQuantity), BATCH_LIMITS.maxQuantity],
  ])('accepts %j', (cell, value) => {
    expect(parseQuantity(cell)).toEqual({ ok: true, value });
  });

  it.each(['', '0', '-1', '1.5', '1e3', 'two', '1,000', String(BATCH_LIMITS.maxQuantity + 1)])(
    'refuses %j',
    (cell) => {
      expect(parseQuantity(cell).ok).toBe(false);
    },
  );
});

describe('rows', () => {
  const data = table(
    'Code,Price,Qty\n5901234123457,R 24.99,2\n4006381333931,R 12.50,1\n5901234123458,R 1.00,1\n5901234123457,R 24.99,3\n400638133393,R 5,0\n',
  );

  it('fill only the mapped elements and leave the design unchanged', () => {
    const design = shelfLabel();
    const before = JSON.stringify(design);
    const filled = applyRow(design, MAPPING, data.rows[0] ?? []);
    expect(JSON.stringify(design)).toBe(before);
    expect(filled.elements[0]?.content).toMatchObject({ document: { data: '5901234123457' } });
    expect(filled.elements[1]?.content).toMatchObject({ text: 'R 24.99' });
    expect(filled.elements[2]).toBe(design.elements[2]);
  });

  it('report exact reasons, repeats and quantities, without skipping anything', () => {
    const checks = checkAll(shelfLabel(), data, MAPPING);
    expect(checks.map(({ index, quantity, repeats }) => [index, quantity, repeats])).toEqual([
      [0, 2, null],
      [1, 1, null],
      [2, 1, null],
      [3, 3, 0],
      [4, 0, null],
    ]);
    expect(checks[2]?.problems).toEqual([
      'EAN-13: The check digit for 590123412345 is 7, not 8. Check the number for a typing error.',
    ]);
    expect(checks[4]?.problems).toEqual(['The quantity must be at least 1.']);
    expect(summarise(checks)).toEqual({ rows: 5, validRows: 3, invalidRows: 2, labels: 6 });
  });

  it('block a batch with invalid rows unless they are explicitly left out', () => {
    const checks = checkAll(shelfLabel(), data, MAPPING);
    expect(labelRows(checks, false)).toBeNull();
    expect(labelRows(checks, true)).toEqual([0, 0, 1, 3, 3, 3]);
  });

  it('give one copy per row without a quantity column', () => {
    const checks = checkAll(shelfLabel(), data, { ...MAPPING, quantity: null });
    expect(checks.map(({ quantity }) => quantity)).toEqual([1, 1, 1, 1, 1]);
  });

  it('warn when new text covers a barcode, without blocking it', () => {
    const design = shelfLabel();
    const moved = {
      ...design,
      elements: design.elements.map((element) =>
        element.id === 'price' ? { ...element, y: 5 } : element,
      ),
    };
    const [check] = checkAll(moved, data, MAPPING);
    expect(check?.problems).toEqual([]);
    expect(check?.warnings.join()).toContain('overlaps');
  });

  it('block a row whose barcode would be cut off at the label edge', () => {
    const wide = table('Code,Price\n5901234123457,R 1');
    const design = shelfLabel();
    const narrow = { ...design, width: 30 };
    const [check] = checkAll(narrow, wide, { columns: { code: 0 }, quantity: null });
    expect(check?.problems).toEqual([
      'A barcode no longer fits on the label with this value. Make the label larger or the barcode smaller.',
    ]);
  });

  it('describe fields and suggest columns by name', () => {
    expect(fieldsOf(shelfLabel()).map(({ label }) => label)).toEqual(['EAN-13', 'Text “R 0.00”']);
    expect(suggestMapping(shelfLabel(), table('Name,Barcode,Qty\nx,1,1'))).toEqual({
      columns: { code: 1 },
      quantity: 2,
    });
  });

  it('check design problems apart from mapped placeholders', () => {
    const design = shelfLabel();
    const broken = {
      ...design,
      elements: design.elements.map((element) =>
        element.id === 'code'
          ? {
              ...element,
              content: { kind: 'barcode' as const, document: createDocument('ean13', 'x') },
            }
          : element,
      ),
    };
    expect(designProblems(broken, MAPPING)).toEqual([]);
    expect(designProblems(broken, { columns: {}, quantity: null })).toHaveLength(1);
  });
});

describe('sheets', () => {
  it('fit 50 × 30 mm labels on A4 with 10 mm margins and 2 mm gaps', () => {
    const plan = planPages({ width: 50, height: 30 }, { kind: 'sheet', ...DEFAULT_SHEET });
    expect(plan.ok && [plan.value.columns, plan.value.rows, plan.value.perPage]).toEqual([
      3, 8, 24,
    ]);
    if (!plan.ok) return;
    const last = plan.value.slots.at(-1);
    expect(last).toEqual({ x: 114, y: 234 });
    // The last label ends inside the margins.
    expect((last?.x ?? 0) + 50).toBeLessThanOrEqual(200);
    expect((last?.y ?? 0) + 30).toBeLessThanOrEqual(287);
  });

  it('fit labels that fill the space exactly', () => {
    const plan = planPages(
      { width: 63.5, height: 38.1 },
      {
        kind: 'sheet',
        ...DEFAULT_SHEET,
        marginLeft: 7.2,
        marginRight: 7.2,
        marginTop: 15.15,
        marginBottom: 15.15,
        gapX: 2.55,
        gapY: 0,
      },
    );
    expect(plan.ok && [plan.value.columns, plan.value.rows]).toEqual([3, 7]);
  });

  it('use fewer columns and rows when asked, and refuse more than fit', () => {
    const fewer = planPages(
      { width: 50, height: 30 },
      { kind: 'sheet', ...DEFAULT_SHEET, columns: 2, rows: 5 },
    );
    expect(fewer.ok && fewer.value.perPage).toBe(10);
    const more = planPages(
      { width: 50, height: 30 },
      { kind: 'sheet', ...DEFAULT_SHEET, columns: 4 },
    );
    expect(more.ok ? null : more.error).toContain('Only 3 columns');
  });

  it('refuse a label that is too large, instead of shrinking it', () => {
    const plan = planPages({ width: 200, height: 100 }, { kind: 'sheet', ...DEFAULT_SHEET });
    expect(plan.ok ? null : plan.error).toContain('doesn’t fit on A4');
  });

  it.each([
    [{ marginTop: -1 }, 'Margins'],
    [{ gapX: Number.NaN }, 'Spacing'],
    [{ columns: 1.5 }, 'whole numbers'],
  ])('refuse invalid settings %j', (change, message) => {
    const plan = planPages(
      { width: 50, height: 30 },
      { kind: 'sheet', ...DEFAULT_SHEET, ...change },
    );
    expect(plan.ok ? null : plan.error).toContain(message);
  });

  it('warn about margins most printers cannot reach', () => {
    const plan = planPages(
      { width: 50, height: 30 },
      { kind: 'sheet', ...DEFAULT_SHEET, marginTop: 2 },
    );
    expect(plan.ok && plan.value.warnings[0]).toContain('4 mm');
  });

  it('put one label on each page of a roll, at its own size', () => {
    const plan = planPages({ width: 100, height: 150 }, { kind: 'roll' });
    expect(plan.ok && plan.value).toMatchObject({ page: { width: 100, height: 150 }, perPage: 1 });
  });

  it('split large batches into whole pages, covering every label once', () => {
    const parts = splitIntoParts(2_500, 24);
    expect(parts.map(({ firstLabel, lastLabel }) => [firstLabel, lastLabel])).toEqual([
      [0, 983],
      [984, 1967],
      [1968, 2499],
    ]);
    expect(parts.every(({ pages }) => pages * 24 <= MAX_LABELS_PER_PRINT)).toBe(true);
    expect(splitIntoParts(5, 1)).toEqual([{ firstLabel: 0, lastLabel: 4, firstPage: 0, pages: 5 }]);
  });
});

describe('printed pages', () => {
  it('place each row’s own artwork at true size, and every barcode still reads', async () => {
    const data = table('Code,Price\n5901234123457,R 24.99\n4006381333931,R 12.50');
    const design = shelfLabel();
    const mapping: Mapping = { columns: { code: 0, price: 1 }, quantity: null };
    const plan = planPages({ width: 50, height: 30 }, { kind: 'sheet', ...DEFAULT_SHEET });
    if (!plan.ok) throw new Error(plan.error);
    const bodies = data.rows.map((row) => {
      const filled = applyRow(design, mapping, row);
      expect(renderDesign(filled).ok).toBe(true);
      return designBody(filled);
    });
    const svg = composePage(plan.value, { width: 50, height: 30 }, bodies);
    expect(svg).toContain('width="210mm" height="297mm"');
    expect(svg).toContain('<svg x="10" y="10" width="50" height="30" viewBox="0 0 50 30">');
    expect(svg).toContain('<svg x="62" y="10" width="50" height="30" viewBox="0 0 50 30">');

    const png = new Resvg(svg, {
      fitTo: { mode: 'width', value: 210 * 16 },
      font: { loadSystemFonts: false },
    })
      .render()
      .asPng();
    const read = (await decodePng(png)).map(({ text }) => text).sort();
    expect(read).toEqual(['4006381333931', '5901234123457']);
  });
});
