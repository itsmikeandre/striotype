import { describe, expect, it } from 'vitest';
import { code39CheckCharacter, gs1CheckDigit } from '../../src/lib/barcode/check-digit';
import { createDocument } from '../../src/lib/barcode/defaults';
import { FORMATS, SYMBOLOGIES } from '../../src/lib/barcode/formats';
import type { BarcodeDocument, Symbology } from '../../src/lib/barcode/types';
import { validateDocument } from '../../src/lib/barcode/validate';

function validate(symbology: Symbology, data: string) {
  return validateDocument(createDocument(symbology, data));
}

function issue(symbology: Symbology, data: string) {
  const result = validate(symbology, data);
  if (result.ok) throw new Error(`Expected ${symbology} data to be rejected.`);
  return result.error;
}

function value(symbology: Symbology, data: string) {
  const result = validate(symbology, data);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('check digits', () => {
  it.each([
    ['590123412345', '7'],
    ['400638133393', '1'],
    ['978030640615', '7'],
    ['03600029145', '2'],
    ['000000000000', '0'],
  ])('calculates GS1 modulo 10 for %s', (digits, expected) => {
    expect(gs1CheckDigit(digits)).toBe(expected);
  });

  it('calculates Code 39 modulo 43', () => {
    // Worked example from the published specification literature: CODE39 → W.
    expect(code39CheckCharacter('CODE39')).toBe('W');
  });
});

describe('every format', () => {
  it.each(SYMBOLOGIES)('%s accepts its own default document', (symbology) => {
    expect(validateDocument(createDocument(symbology)).ok).toBe(true);
  });

  it.each(SYMBOLOGIES)('%s reports empty data', (symbology) => {
    expect(issue(symbology, '')).toMatchObject({ code: 'empty', field: 'data' });
  });

  const linear = SYMBOLOGIES.filter((symbology) => FORMATS[symbology].kind === 'linear');
  it.each(linear)('%s rejects an emoji as one character', (symbology) => {
    const error = issue(symbology, '📦');
    expect(error.code).toBe('unsupported-character');
    expect(error.message).toContain('“📦”');
  });
});

describe('Code 128', () => {
  it('encodes all printable ASCII unchanged', () => {
    const printable = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index));
    for (const half of [printable.slice(0, 48), printable.slice(48)]) {
      expect(value('code128', half.join('')).encodedValue).toBe(half.join(''));
    }
  });

  it('keeps leading and trailing spaces', () => {
    expect(value('code128', ' A ').encodedValue).toBe(' A ');
  });

  it.each([
    ['é', '“é”'],
    ['A\tB', 'a tab'],
    ['A\nB', 'a line break'],
    ['A\u200bB', 'an invisible character'],
    ['A\u0000B', 'an invisible character'],
  ])('rejects %j and says why', (data, description) => {
    expect(issue('code128', data).message).toContain(description);
  });

  it('accepts 80 characters and rejects 81', () => {
    expect(validate('code128', 'A'.repeat(80)).ok).toBe(true);
    expect(issue('code128', 'A'.repeat(81)).code).toBe('too-long');
  });
});

describe('Code 39', () => {
  it('offers capitals without applying them', () => {
    expect(issue('code39', 'part-42').suggestion?.data).toBe('PART-42');
  });

  it('offers nothing when capitals would not help', () => {
    expect(issue('code39', 'a_b').suggestion).toBeUndefined();
  });

  it('rejects the start and stop character', () => {
    expect(issue('code39', 'A*B').message).toContain('“*”');
  });

  it('accepts 40 characters and rejects 41', () => {
    expect(validate('code39', 'A'.repeat(40)).ok).toBe(true);
    expect(issue('code39', 'A'.repeat(41)).code).toBe('too-long');
  });

  it('reports the check character it adds', () => {
    const document = { ...createDocument('code39', 'CODE39'), checkCharacter: true };
    expect(validateDocument(document)).toMatchObject({
      ok: true,
      value: { encodedValue: 'CODE39W', addedCheckDigit: 'W' },
    });
  });
});

describe.each([
  { symbology: 'ean13', base: '590123412345', check: '7', wrong: '8' },
  { symbology: 'upca', base: '03600029145', check: '2', wrong: '3' },
] as const)('$symbology', ({ symbology, base, check, wrong }) => {
  it('adds a missing check digit and says so', () => {
    expect(value(symbology, base)).toMatchObject({
      encodedValue: base + check,
      addedCheckDigit: check,
    });
  });

  it('accepts a correct check digit', () => {
    expect(value(symbology, base + check)).toMatchObject({
      encodedValue: base + check,
      addedCheckDigit: null,
    });
  });

  it('rejects a wrong check digit and offers the right one', () => {
    const error = issue(symbology, base + wrong);
    expect(error.code).toBe('wrong-check-digit');
    expect(error.suggestion?.data).toBe(base + check);
  });

  it('rejects every single-digit typing error', () => {
    const full = base + check;
    for (let position = 0; position < full.length; position++) {
      const digit = (Number(full[position]) + 1) % 10;
      const typo = full.slice(0, position) + String(digit) + full.slice(position + 1);
      expect(issue(symbology, typo).code).toBe('wrong-check-digit');
    }
  });

  it.each([-1, 2])('rejects the wrong number of digits (%i)', (difference) => {
    expect(issue(symbology, '1'.repeat(base.length + difference)).code).toBe('wrong-length');
  });

  it('offers to remove separators only when the rest would fit', () => {
    expect(issue(symbology, `${base.slice(0, 1)} ${base.slice(1)}`).suggestion?.data).toBe(base);
    expect(issue(symbology, '1 2').suggestion).toBeUndefined();
    expect(issue(symbology, '12a').suggestion).toBeUndefined();
  });

  it('rejects digits from other scripts', () => {
    expect(issue(symbology, '١'.repeat(base.length)).code).toBe('unsupported-character');
  });
});

describe('settings', () => {
  const base = createDocument('code128');
  const withSize = (size: Partial<BarcodeDocument['size']>): BarcodeDocument => ({
    ...base,
    size: { ...base.size, ...size },
  });
  const withAppearance = (appearance: Partial<BarcodeDocument['appearance']>): BarcodeDocument => ({
    ...base,
    appearance: { ...base.appearance, ...appearance },
  });

  it.each(SYMBOLOGIES)('%s accepts both ends of its size ranges', (symbology) => {
    const { moduleWidthMm, barHeightMm } = FORMATS[symbology];
    for (const end of ['min', 'max'] as const) {
      const size = { moduleWidthMm: moduleWidthMm[end], barHeightMm: barHeightMm[end] };
      expect(validateDocument({ ...createDocument(symbology), size }).ok).toBe(true);
    }
  });

  it.each(SYMBOLOGIES)('%s presets are all valid', (symbology) => {
    for (const { moduleWidthMm, barHeightMm } of FORMATS[symbology].presets) {
      const size = { moduleWidthMm, barHeightMm };
      expect(validateDocument({ ...createDocument(symbology), size }).ok).toBe(true);
    }
  });

  it.each([
    ['moduleWidth', withSize({ moduleWidthMm: 0.1 })],
    ['moduleWidth', withSize({ moduleWidthMm: Number.NaN })],
    ['barHeight', withSize({ barHeightMm: Number.POSITIVE_INFINITY })],
    ['padding', withAppearance({ extraPadding: -1 })],
    ['padding', withAppearance({ extraPadding: 1.5 })],
  ])('rejects an out-of-range %s', (field, document) => {
    expect(validateDocument(document)).toMatchObject({
      ok: false,
      error: { code: 'out-of-range', field },
    });
  });

  it.each(['red', '#fff', '#12345g', '', '#000000"/><script>'])(
    'rejects the colour %j',
    (colour) => {
      expect(validateDocument(withAppearance({ foreground: colour }))).toMatchObject({
        ok: false,
        error: { code: 'invalid-colour', field: 'foreground' },
      });
    },
  );

  it('rejects identical colours, whatever their case, unless transparent', () => {
    const same = { foreground: '#ABCDEF', background: '#abcdef' };
    expect(validateDocument(withAppearance(same))).toMatchObject({
      error: { code: 'identical-colours' },
    });
    expect(validateDocument(withAppearance({ ...same, transparent: true })).ok).toBe(true);
  });
});

describe('QR Code', () => {
  const check = (data: string) => validateDocument(createDocument('qrcode', data));

  it('accepts any text, and counts it as it will be stored', () => {
    expect(check('Grüße 日本 👋\n').ok).toBe(true);
    expect(check('x'.repeat(1000)).ok).toBe(true);
    expect(check('x'.repeat(1001))).toMatchObject({ ok: false, error: { code: 'too-long' } });
    expect(check('é'.repeat(501))).toMatchObject({ ok: false, error: { code: 'too-long' } });
  });

  it('refuses half of a character', () => {
    expect(check('\ud83d')).toMatchObject({ ok: false, error: { code: 'unsupported-character' } });
  });

  it('has no bar height or font to get wrong', () => {
    const document = createDocument('qrcode');
    document.appearance.font = 'gone';
    expect(validateDocument(document).ok).toBe(true);
    document.size = { moduleWidthMm: 5, barHeightMm: 0 };
    expect(validateDocument(document)).toMatchObject({
      ok: false,
      error: { message: 'Square size must be between 0.2 and 3 mm.' },
    });
  });
});
