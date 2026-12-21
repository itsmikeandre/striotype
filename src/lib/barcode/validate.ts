import {
  CODE39_CHARACTERS,
  code39CheckCharacter,
  expandUpcE,
  gs1CheckDigit,
  issnCheckCharacter,
} from './check-digit';
import { findMissingCharacter, isFontLoaded } from './fonts';
import { EXTRA_PADDING, FORMATS, minimumBarHeight, type DataRule, type Range } from './formats';
import { checkDigitalLink, parseElementString } from './gs1';
import type {
  BarcodeDocument,
  BarcodeIssue,
  IssueField,
  Result,
  Symbology,
  ValidatedBarcode,
} from './types';

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;

/** Characters each structured rule can use at all, checked first so the message can name one. */
const ALLOWED: Partial<Record<DataRule['type'], RegExp>> = {
  isbn: /[0-9-]/,
  ismn: /[0-9-]/,
  issn: /[0-9X -]/,
  gs1: /[!-~]/,
  'digital-link': /[!-~]/,
};

const HEADINGS: Partial<Record<Symbology, string>> = {
  isbn: 'ISBN ',
  issn: 'ISSN ',
  ismn: 'ISMN ',
};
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
  const format = FORMATS[symbology];

  if (data === '') {
    return fail('empty', 'Enter something to encode.');
  }

  const rule = format.data;
  const allowed = ALLOWED[rule.type];
  const stray = allowed && findUnsupported(data, (c) => allowed.test(c));
  if (stray) {
    return fail(
      'unsupported-character',
      `${format.name} can't include ${describe(stray)}. ${format.accepts}.`,
    );
  }

  switch (rule.type) {
    case 'ascii': {
      const character = findUnsupported(data, (c) => c >= ' ' && c <= '~');
      if (character !== undefined) {
        return fail(
          'unsupported-character',
          `${format.name} can't include ${describe(character)} here. Use unaccented letters, numbers and keyboard symbols.`,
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
      if (!('checkCharacter' in document) || !document.checkCharacter) return encoded(data);
      const check = code39CheckCharacter(data);
      return encoded(data + check, check);
    }
    case 'codabar': {
      const character = findUnsupported(data, (c) => /[0-9A-D\-$:/.+]/.test(c));
      if (character !== undefined) {
        const upper = data.toUpperCase();
        return fail(
          'unsupported-character',
          `Codabar can't include ${describe(character)}. Use digits and - $ : / . + between the start and stop letters.`,
          /^[a-d]/i.test(data) && /^[0-9A-D\-$:/.+]+$/.test(upper)
            ? { label: 'Use capitals', data: upper }
            : undefined,
        );
      }
      if (!/^[A-D][0-9\-$:/.+]+[A-D]$/.test(data)) {
        return fail(
          'unsupported-character',
          'Codabar starts and ends with a letter from A to D, with digits and - $ : / . + between, such as A40156B.',
        );
      }
      return checkLength(data, symbology) ?? encoded(data);
    }
    case 'even-digits': {
      const notDigit = findUnsupported(data, (c) => c >= '0' && c <= '9');
      if (notDigit !== undefined) {
        return fail(
          'unsupported-character',
          `${format.name} contains digits only, so ${describe(notDigit)} can't be used.`,
        );
      }
      const tooLong = checkLength(data, symbology);
      if (tooLong) return tooLong;
      if (data.length % 2 === 1) {
        return fail(
          'wrong-length',
          `${format.name} encodes digits in pairs, so it needs an even number. You have ${String(data.length)}.`,
          { label: 'Add a leading zero', data: `0${data}` },
        );
      }
      return encoded(data);
    }
    case 'gtin':
      return validateGtin(data, format.name, rule.length);
    case 'upce':
      return validateUpcE(data);
    case 'gtin-ai': {
      const gtin = validateGtin(data, 'A GTIN', 14, 13);
      if (!gtin.ok) return gtin;
      const full = gtin.value.encodedValue;
      if (rule.indicator && !rule.indicator.includes(full.charAt(0))) {
        return fail(
          'unsupported-character',
          `${format.name} can only carry a GTIN-14 that starts with ${Array.from(rule.indicator).join(' or ')}. Use GS1 DataBar Omnidirectional or Expanded for this one.`,
        );
      }
      return { ok: true, value: { ...gtin.value, encodedValue: `(01)${full}` } };
    }
    case 'isbn':
      return validateIsbn(data);
    case 'issn':
      return validateIssn(data);
    case 'ismn':
      return validateIsmn(data);
    case 'gs1': {
      const parsed = parseElementString(data, rule.maxCharacters);
      if (!parsed.ok) return fail(parsed.error.code, parsed.error.message, parsed.error.suggestion);
      return checkLength(data, symbology) ?? encoded(data);
    }
    case 'digital-link': {
      const problem = checkDigitalLink(data);
      if (problem) return fail(problem.code, problem.message, problem.suggestion);
      return checkLength(data, symbology) ?? encoded(data);
    }
    case 'text': {
      // Half of a surrogate pair has no meaning on its own, so it can't be encoded.
      if (/\p{Cs}/u.test(data)) {
        return fail('unsupported-character', 'This text has a damaged character. Retype it.');
      }
      if (!rule.unicode) {
        const character = findUnsupported(
          data,
          (c) => (c >= ' ' && c <= '~') || c === '\n' || c === '\r' || c === '\t',
        );
        if (character !== undefined) {
          return fail(
            'unsupported-character',
            `${format.name} in Striotype takes unaccented letters, numbers, keyboard symbols and line breaks, so ${describe(character)} can't be used. Use QR Code for other text.`,
          );
        }
      }
      // Letters outside ASCII take two to four bytes each.
      if (new TextEncoder().encode(data).length > format.maxLength) {
        return fail(
          'too-long',
          format.kind === 'matrix' && symbology === 'qrcode'
            ? 'This is too much for a QR code that prints and scans well. Shorten it, or link to a page that holds the rest.'
            : `Striotype limits ${format.name} to ${String(format.maxLength)} characters. Shorten the data.`,
        );
      }
      return encoded(data);
    }
  }
}

/** A GS1 number: digits only, with the check digit added or checked. */
function validateGtin(
  data: string,
  name: string,
  fullLength: number,
  shortest = fullLength - 1,
): Result<EncodedData> {
  const baseLength = fullLength - 1;
  const character = findUnsupported(data, (c) => c >= '0' && c <= '9');
  if (character !== undefined) {
    const digits = data.replace(/[\s-]/g, '');
    const separatorsOnly =
      /^[0-9]+$/.test(digits) && digits.length >= shortest && digits.length <= fullLength;
    return fail(
      'unsupported-character',
      `${name} contains digits only, so ${describe(character)} can't be used.`,
      separatorsOnly ? { label: 'Keep digits only', data: digits } : undefined,
    );
  }

  if (data.length < shortest || data.length > fullLength) {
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
      `The check digit for ${data.slice(0, -1)} is ${check}, not ${data.slice(-1)}. Check the number for a typing error.`,
      { label: `Change last digit to ${check}`, data: data.slice(0, -1) + check },
    );
  }
  return encoded(data);
}

function validateUpcE(data: string): Result<EncodedData> {
  const character = findUnsupported(data, (c) => c >= '0' && c <= '9');
  if (character !== undefined) {
    return fail(
      'unsupported-character',
      `UPC-E contains digits only, so ${describe(character)} can't be used.`,
    );
  }
  if (data.length !== 7 && data.length !== 8) {
    return fail(
      'wrong-length',
      `UPC-E needs 7 digits, or 8 with the check digit. You have ${String(data.length)}.`,
    );
  }
  const numberSystem = data.charAt(0);
  if (numberSystem !== '0' && numberSystem !== '1') {
    return fail('unsupported-character', 'UPC-E numbers start with 0 or 1.');
  }
  const check = gs1CheckDigit(expandUpcE(numberSystem, data.slice(1, 7)));
  if (data.length === 7) return encoded(data + check, check);
  if (data.at(-1) !== check) {
    return fail(
      'wrong-check-digit',
      `The check digit for ${data.slice(0, 7)} is ${check}, not ${data.slice(-1)}. Check the number for a typing error.`,
      { label: `Change last digit to ${check}`, data: data.slice(0, 7) + check },
    );
  }
  return encoded(data);
}

/** ISBN-13 as printed, with four hyphens, or three if the check digit is left off. */
function validateIsbn(data: string): Result<EncodedData> {
  const digits = data.replaceAll('-', '');
  if (/^\d{9}[\dX]$/i.test(digits)) {
    return fail(
      'wrong-length',
      'This looks like a 10-digit ISBN. Barcodes use the 13-digit form, which starts with 978. Your ISBN agency or publisher can give it to you.',
    );
  }
  if (!/^[0-9-]+$/.test(data)) {
    return fail('unsupported-character', 'An ISBN contains digits and hyphens only.');
  }
  if (!/^97[89]/.test(digits)) {
    return fail('unsupported-character', 'An ISBN-13 starts with 978 or 979.');
  }
  if (digits.length !== 12 && digits.length !== 13) {
    return fail('wrong-length', `An ISBN-13 has 13 digits. You have ${String(digits.length)}.`);
  }
  const hyphens = data.length - digits.length;
  const wanted = digits.length === 13 ? 4 : 3;
  if (hyphens !== wanted || /--|^-|-$/.test(data)) {
    return fail(
      'unsupported-character',
      'Enter the ISBN with its hyphens, as on the copyright page, such as 978-0-306-40615-7. They place the readable ISBN above the bars.',
    );
  }
  const check = gs1CheckDigit(digits.slice(0, 12));
  if (digits.length === 12) return encoded(`${data}-${check}`, check);
  if (digits.at(-1) !== check) {
    return fail(
      'wrong-check-digit',
      `The check digit for this ISBN is ${check}, not ${digits.slice(-1)}. Check it for a typing error.`,
      { label: `Change last digit to ${check}`, data: data.slice(0, -1) + check },
    );
  }
  return encoded(data);
}

/** ISSN with its hyphen, optionally followed by a space and a two-digit sequence variant. */
function validateIssn(data: string): Result<EncodedData> {
  const match = /^(\d{4})-(\d{3})([\dX])(?: (\d{2}))?$/.exec(data);
  if (!match) {
    return fail(
      'unsupported-character',
      'Enter the ISSN with its hyphen, such as 0317-8471. Add a space and two digits for a variant, such as 0317-8471 01.',
    );
  }
  const [, first = '', second = '', given = ''] = match;
  const check = issnCheckCharacter(first + second);
  if (given !== check) {
    return fail(
      'wrong-check-digit',
      `The check character for ${first}-${second} is ${check}, not ${given}. Check the ISSN for a typing error.`,
      {
        label: `Change it to ${check}`,
        data: data.replace(`${first}-${second}${given}`, `${first}-${second}${check}`),
      },
    );
  }
  return encoded(data);
}

/** ISMN-13 as printed, with four hyphens, or three if the check digit is left off. */
function validateIsmn(data: string): Result<EncodedData> {
  const digits = data.replaceAll('-', '');
  if (!/^[0-9-]+$/.test(data)) {
    return fail('unsupported-character', 'An ISMN contains digits and hyphens only.');
  }
  if (!digits.startsWith('9790')) {
    return fail('unsupported-character', 'An ISMN starts with 979-0.');
  }
  if (digits.length !== 12 && digits.length !== 13) {
    return fail('wrong-length', `An ISMN has 13 digits. You have ${String(digits.length)}.`);
  }
  const hyphens = data.length - digits.length;
  if (hyphens !== (digits.length === 13 ? 4 : 3) || /--|^-|-$/.test(data)) {
    return fail(
      'unsupported-character',
      'Enter the ISMN with its hyphens, such as 979-0-2600-0043-8. They place the readable ISMN above the bars.',
    );
  }
  const check = gs1CheckDigit(digits.slice(0, 12));
  if (digits.length === 12) return encoded(`${data}-${check}`, check);
  if (digits.at(-1) !== check) {
    return fail(
      'wrong-check-digit',
      `The check digit for this ISMN is ${check}, not ${digits.slice(-1)}. Check it for a typing error.`,
      { label: `Change last digit to ${check}`, data: data.slice(0, -1) + check },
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
  if (format.kind === 'linear') {
    if (!inRange(size.barHeightMm, format.barHeightMm)) {
      return outOfRange('barHeight', 'Bar height', format.barHeightMm, 'mm');
    }
    const lowest = minimumBarHeight(symbology, size.moduleWidthMm);
    if (size.barHeightMm < lowest - EPSILON) {
      return {
        code: 'out-of-range',
        field: 'barHeight',
        message: `${format.name} bars must be at least ${String(format.minBarHeightModules)} modules tall, which is ${lowest.toFixed(2)} mm at this size.`,
      };
    }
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
  if (!appearance.showText || FORMATS[symbology].text === 'none') return null;
  if (!isFontLoaded(appearance.font)) {
    return {
      code: 'font-unavailable',
      field: 'font',
      message: 'This font is no longer available. Choose another one.',
    };
  }
  // Publishing formats print their name above the bars as well.
  const heading = HEADINGS[symbology] ?? '';
  const missing = findMissingCharacter(appearance.font, heading + encodedValue);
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
