import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SUPPORTED, UNAVAILABLE } from '../../src/lib/barcode/coverage';
import { FORMATS } from '../../src/lib/barcode/formats';

const doc = readFileSync('docs/barcode-coverage.md', 'utf8');
// Table rows as trimmed cells, however the table is padded.
const rows = doc
  .split('\n')
  .filter((line) => line.startsWith('|') && !/^\|[\s|:-]+\|$/.test(line))
  .map((line) =>
    line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim()),
  );

it('lists every supported format with its encoder', () => {
  for (const { symbology, name } of SUPPORTED) {
    const encoder = `\`${FORMATS[symbology].encoder}\``;
    expect(
      rows.some((row) => row[0] === name && row.includes(encoder)),
      name,
    ).toBe(true);
  }
});

it('lists every unsupported format with its status', () => {
  for (const { name, status } of UNAVAILABLE) {
    const label = status === 'planned' ? 'Planned' : 'Not supported';
    expect(
      rows.some((row) => row[0] === name && row.includes(label)),
      name,
    ).toBe(true);
  }
});
