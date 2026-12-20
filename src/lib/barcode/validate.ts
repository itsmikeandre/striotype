import { CODE39_CHARACTERS, code39CheckCharacter, gs1CheckDigit } from './check-digit';
import { findMissingCharacter, isFontLoaded } from './fonts';
import { EXTRA_PADDING, FORMATS, type Range } from './formats';
import type {
  BarcodeDocument,
  BarcodeIssue,
  IssueField,
  Result,
  Symbology,
  ValidatedBarcode,
} from './types';

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;
/** Tolerates floating-point noise at the ends of a range. */
const EPSILON = 1e-6;

type EncodedData = Pick<ValidatedBarcode, 'encodedValue' | 'addedCheckDigit'>;

/** Checks data and settings. Data is never trimmed, re-cased or otherwise altered. */
export function validateDocument(document: BarcodeDocument): Result<ValidatedBarcode> {
  const data = validateData(document);
  if (!data.ok) return data;

  const settings = validateSettings(document) ?? validateFont(document, data.value.encodedValue);
  if (settings) return { ok: false, error: settings };

  return { ok: true, value: { document, ...data.value } };
}

export function isValidHexColour(value: string): boolean {
  return HEX_COLOUR.test(value);
}

function validateData(document: BarcodeDocument): Result<EncodedData> {
  const { data, symbology } = document;

  if (data === '') {
    return fail('empty', 'Enter something to encode.');
  }

  switch (symbology) {
    case 'code128': {
      const character = findUnsupported(data, (c) => c >= ' ' && c <= '~');
      if (character !== undefined) {
        return fail(
          'unsupported-character',
          `Code 128 can't include ${describe(character)} here. Use unaccented letters, numbers and keyboard symbols.`,
        );
      }
      return checkLength(data, symbology) ?? encoded(data);
    }
    case 'code39': {
      const character = findUnsupported(data, (c) => CODE39_CHARACTERS.includes(c));
      if (character !== undefined) {
        const upper = data.toUpperCase();
        if (
          /[a-z]/.test(character) &&
          Array.from(upper).every((c) => CODE39_CHARACTERS.includes(c))
        ) {
          return fail('unsupported-character', 'Code 39 has no lowercase letters.', {
            label: 'Use capitals',
            data: upper,
          });
        }
        return fail(
          'unsupported-character',
          `Code 39 can't include ${describe(character)}. Use capital letters, numbers, spaces and - . $ / + %.`,
        );
      }
      const tooLong = checkLength(data, symbology);
      if (tooLong) return tooLong;
      if (!document.checkCharacter) return encoded(data);
      const check = code39CheckCharacter(data);
      return encoded(data + check, check);
    }
    case 'ean13':
      return validateRetail(data, 'EAN-13', 13);
    case 'upca':
      return validateRetail(data, 'UPC-A', 12);
    case 'qrcode':
      // Half of a surrogate pair has no meaning on its own, so it can't be encoded.
      if (/\p{Cs}/u.test(data)) {
        return fail('unsupported-character', 'This text has a damaged character. Retype it.');
      }
      // Letters outside ASCII take two to four bytes each.
      if (new TextEncoder().encode(data).length > FORMATS.qrcode.maxLength) {
        return fail(
          'too-long',
          'This is too much for a QR code that prints and scans well. Shorten it, or link to a page that holds the rest.',
        );
      }
      return encoded(data);
  }
}

function validateRetail(data: string, name: string, fullLength: number): Result<EncodedData> {
  const baseLength = fullLength - 1;
  const character = findUnsupported(data, (c) => c >= '0' && c <= '9');
  if (character !== undefined) {
    const digits = data.replace(/[\s-]/g, '');
    const separatorsOnly =
      /^[0-9]+$/.test(digits) && (digits.length === baseLength || digits.length === fullLength);
    return fail(
      'unsupported-character',
      `${name} contains digits only, so ${describe(character)} can't be used.`,
      separatorsOnly ? { label: 'Keep digits only', data: digits } : undefined,
    );
  }

  if (data.length !== baseLength && data.length !== fullLength) {
    return fail(
      'wrong-length',
      `${name} needs ${String(baseLength)} digits, or ${String(fullLength)} with the check digit. You have ${String(data.length)}.`,
    );
  }

  const base = data.slice(0, baseLength);
  const check = gs1CheckDigit(base);
  if (data.length === baseLength) return encoded(base + check, check);

  if (data.at(-1) !== check) {
    return fail(
      'wrong-check-digit',
      `The check digit for ${base} is ${check}, not ${data.slice(-1)}. Check the number for a typing error.`,
      { label: `Change last digit to ${check}`, data: base + check },
    );
  }
  return encoded(data);
}

function validateSettings(document: BarcodeDocument): BarcodeIssue | null {
  const { size, appearance, symbology } = document;
  const format = FORMATS[symbology];

  if (!inRange(size.moduleWidthMm, format.moduleWidthMm)) {
    const label = format.kind === 'matrix' ? 'Square size' : 'Module width';
    return outOfRange('moduleWidth', label, format.moduleWidthMm, 'mm');
  }
  if (format.kind === 'linear' && !inRange(size.barHeightMm, format.barHeightMm)) {
    return outOfRange('barHeight', 'Bar height', format.barHeightMm, 'mm');
  }
  if (
    !inRange(appearance.extraPadding, EXTRA_PADDING) ||
    !Number.isInteger(appearance.extraPadding)
  ) {
    return outOfRange('padding', 'Extra padding', EXTRA_PADDING, 'whole modules');
  }
  for (const field of ['foreground', 'background'] as const) {
    if (!isValidHexColour(appearance[field])) {
      return {
        code: 'invalid-colour',
        field,
        message: `Enter the ${field === 'foreground' ? 'bar' : 'background'} colour as six hex digits, such as #1b2430.`,
      };
    }
  }
  if (
    !appearance.transparent &&
    appearance.foreground.toLowerCase() === appearance.background.toLowerCase()
  ) {
    return {
      code: 'identical-colours',
      field: 'foreground',
      message: 'The bars and background are the same colour, so nothing would be visible.',
    };
  }
  return null;
}

function validateFont(document: BarcodeDocument, encodedValue: string): BarcodeIssue | null {
  const { appearance, symbology } = document;
  if (!appearance.showText || FORMATS[symbology].kind === 'matrix') return null;
  if (!isFontLoaded(appearance.font)) {
    return {
      code: 'font-unavailable',
      field: 'font',
      message: 'This font is no longer available. Choose another one.',
    };
  }
  const missing = findMissingCharacter(appearance.font, encodedValue);
  if (missing === undefined) return null;
  return {
    code: 'font-missing-character',
    field: 'font',
    message: `This font has no ${describe(missing)}. Choose another font, or turn off readable text.`,
  };
}

function encoded(encodedValue: string, addedCheckDigit: string | null = null): Result<EncodedData> {
  return { ok: true, value: { encodedValue, addedCheckDigit } };
}

function fail(
  code: BarcodeIssue['code'],
  message: string,
  suggestion?: BarcodeIssue['suggestion'],
): { ok: false; error: BarcodeIssue } {
  return {
    ok: false,
    error: { code, field: 'data', message, ...(suggestion && { suggestion }) },
  };
}

function checkLength(data: string, symbology: Symbology) {
  const { maxLength, name } = FORMATS[symbology];
  if (data.length <= maxLength) return null;
  return fail(
    'too-long',
    `Striotype limits ${name} to ${String(maxLength)} characters so the barcode stays a usable width. Remove ${String(data.length - maxLength)}.`,
  );
}

function findUnsupported(data: string, allowed: (character: string) => boolean) {
  // Iterates by code point, so an emoji is reported whole rather than as half a surrogate pair.
  return Array.from(data).find((character) => character.length > 1 || !allowed(character));
}

export function describe(character: string): string {
  if (character === ' ') return 'a space';
  if (character === '\t') return 'a tab';
  if (character === '\n' || character === '\r') return 'a line break';
  if (/^[\p{Cc}\p{Cf}\p{Zs}]$/u.test(character)) return 'an invisible character';
  return `“${character}”`;
}

function inRange(value: number, { min, max }: Range): boolean {
  return Number.isFinite(value) && value >= min - EPSILON && value <= max + EPSILON;
}

function outOfRange(
  field: IssueField,
  label: string,
  { min, max }: Range,
  unit: string,
): BarcodeIssue {
  return {
    code: 'out-of-range',
    field,
    message: `${label} must be between ${String(min)} and ${String(max)} ${unit}.`,
  };
}
