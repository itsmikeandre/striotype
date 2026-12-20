import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import { brandFiles } from '../../scripts/brand-files';
import { MARK_BARS, MARK_SIZE } from '../../src/lib/brand';

describe('brand', () => {
  test('the mark fills its square, so it stays centred', () => {
    const width = MARK_BARS.reduce((sum, bar) => sum + bar.width, MARK_BARS.length - 1);
    expect(width).toBe(MARK_SIZE);
    expect(Math.max(...MARK_BARS.map((bar) => bar.height))).toBe(MARK_SIZE);
  });

  // Fails when the logo changes and `pnpm brand` has not been run.
  test.each(Object.entries(brandFiles))('public/%s is up to date', async (path, svg) => {
    expect(await readFile(`public/${path}`, 'utf8')).toBe(svg);
  });
});
