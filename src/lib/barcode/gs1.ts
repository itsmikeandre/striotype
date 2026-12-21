/**
 * GS1 Application Identifiers (AIs) that Striotype checks itself, from the GS1 General
 * Specifications. Data for any other AI is refused rather than passed on unchecked.
 *
 * Element strings are written with each AI in brackets, as in `(01)09521234543213(10)LOT42`. The
 * brackets are not encoded: the encoder adds the FNC1 characters and separators that GS1 requires.
 */
import { gs1CheckDigit } from './check-digit';

export interface AiDefinition {
  /** The AI as written, or its first three digits for AIs whose last digit is a decimal position. */
  ai: string;
  title: string;
  /** `numeric` is digits only. `text` is the GS1 character set 82. */
  type: 'numeric' | 'text';
  /** A fixed length, or the most characters allowed. */
  length: number;
  fixed: boolean;
  checkDigit?: boolean;
  date?: boolean;
  /** The last digit of the AI gives the decimal places, from 0 to `decimals`. */
  decimals?: number;
  /** Prefixed with a three-digit ISO 4217 currency code. */
  currency?: boolean;
  example: string;
}

export const APPLICATION_IDENTIFIERS: readonly AiDefinition[] = [
  {
    ai: '00',
    title: 'SSCC (logistic unit)',
    type: 'numeric',
    length: 18,
    fixed: true,
    checkDigit: true,
    example: '095012345678901237',
  },
  {
    ai: '01',
    title: 'GTIN (trade item)',
    type: 'numeric',
    length: 14,
    fixed: true,
    checkDigit: true,
    example: '09521234543213',
  },
  {
    ai: '02',
    title: 'GTIN of contained items',
    type: 'numeric',
    length: 14,
    fixed: true,
    checkDigit: true,
    example: '09521234543213',
  },
  { ai: '10', title: 'Batch or lot', type: 'text', length: 20, fixed: false, example: 'LOT42' },
  {
    ai: '11',
    title: 'Production date',
    type: 'numeric',
    length: 6,
    fixed: true,
    date: true,
    example: '260115',
  },
  {
    ai: '12',
    title: 'Due date',
    type: 'numeric',
    length: 6,
    fixed: true,
    date: true,
    example: '260215',
  },
  {
    ai: '13',
    title: 'Packaging date',
    type: 'numeric',
    length: 6,
    fixed: true,
    date: true,
    example: '260116',
  },
  {
    ai: '15',
    title: 'Best before date',
    type: 'numeric',
    length: 6,
    fixed: true,
    date: true,
    example: '260630',
  },
  {
    ai: '16',
    title: 'Sell by date',
    type: 'numeric',
    length: 6,
    fixed: true,
    date: true,
    example: '260615',
  },
  {
    ai: '17',
    title: 'Expiry date',
    type: 'numeric',
    length: 6,
    fixed: true,
    date: true,
    example: '261231',
  },
  {
    ai: '20',
    title: 'Internal product variant',
    type: 'numeric',
    length: 2,
    fixed: true,
    example: '01',
  },
  { ai: '21', title: 'Serial number', type: 'text', length: 20, fixed: false, example: 'SN1001' },
  {
    ai: '22',
    title: 'Consumer product variant',
    type: 'text',
    length: 20,
    fixed: false,
    example: 'A',
  },
  { ai: '30', title: 'Variable count', type: 'numeric', length: 8, fixed: false, example: '24' },
  {
    ai: '37',
    title: 'Count of trade items',
    type: 'numeric',
    length: 8,
    fixed: false,
    example: '12',
  },
  {
    ai: '310',
    title: 'Net weight (kg)',
    type: 'numeric',
    length: 6,
    fixed: true,
    decimals: 5,
    example: '001250',
  },
  {
    ai: '392',
    title: 'Amount payable',
    type: 'numeric',
    length: 15,
    fixed: false,
    decimals: 9,
    example: '4999',
  },
  {
    ai: '393',
    title: 'Amount payable with currency',
    type: 'numeric',
    length: 15,
    fixed: false,
    decimals: 9,
    currency: true,
    example: '7104999',
  },
  {
    ai: '400',
    title: 'Customer purchase order',
    type: 'text',
    length: 30,
    fixed: false,
    example: 'PO-2026-117',
  },
  {
    ai: '410',
    title: 'Ship to (GLN)',
    type: 'numeric',
    length: 13,
    fixed: true,
    checkDigit: true,
    example: '6001234000005',
  },
  {
    ai: '414',
    title: 'Physical location (GLN)',
    type: 'numeric',
    length: 13,
    fixed: true,
    checkDigit: true,
    example: '6001234000005',
  },
  {
    ai: '420',
    title: 'Ship to postal code',
    type: 'text',
    length: 20,
    fixed: false,
    example: '8001',
  },
];

/** GS1 AI encodable character set 82, less the brackets that would end the value early. */
const CSET_82 = /^[!"%&'*+,\-./0-9:;<=>?A-Z_a-z]+$/;

export interface ElementString {
  ai: string;
  value: string;
}

export interface Gs1Problem {
  code: 'unsupported-character' | 'wrong-length' | 'wrong-check-digit' | 'too-long' | 'empty';
  message: string;
  suggestion?: { label: string; data: string };
}

export type Gs1Result = { ok: true; elements: ElementString[] } | { ok: false; error: Gs1Problem };

export function findAi(ai: string): AiDefinition | undefined {
  return APPLICATION_IDENTIFIERS.find(
    (definition) =>
      definition.ai === ai ||
      (definition.decimals !== undefined &&
        ai.length === 4 &&
        ai.startsWith(definition.ai) &&
        Number(ai[3]) <= definition.decimals),
  );
}

/** Splits `(01)…(10)…` into its elements, checking each one. The data is never changed. */
export function parseElementString(data: string, maxCharacters: number): Gs1Result {
  if (!data.startsWith('(')) {
    const digits = /^\d{13,14}$/.test(data);
    return problem(
      'unsupported-character',
      'Start with an Application Identifier in brackets, such as (01) for a GTIN.',
      digits
        ? { label: 'Use as a GTIN with (01)', data: `(01)${data.padStart(14, '0')}` }
        : undefined,
    );
  }
  const elements: ElementString[] = [];
  const pattern = /\((\d{2,4})\)([^()]*)/y;
  let position = 0;
  while (position < data.length) {
    pattern.lastIndex = position;
    const match = pattern.exec(data);
    if (!match) {
      return problem(
        'unsupported-character',
        'Write each Application Identifier as 2 to 4 digits in brackets, followed by its value. Values can’t contain brackets.',
      );
    }
    const [, ai = '', value = ''] = match;
    const checked = checkElement(ai, value);
    if (checked) return { ok: false, error: checked };
    if (elements.some((element) => element.ai === ai)) {
      return problem('unsupported-character', `AI (${ai}) appears twice. Use each one once.`);
    }
    elements.push({ ai, value });
    position = pattern.lastIndex;
  }

  const has = (ai: string) => elements.some((element) => element.ai === ai);
  if (has('01') && has('02')) {
    return problem(
      'unsupported-character',
      'Use (01) or (02), not both. They identify different things.',
    );
  }
  if (has('02') && !has('37')) {
    return problem('unsupported-character', 'AI (02) needs a count of trade items in AI (37).');
  }
  const total = elements.reduce((sum, { ai, value }) => sum + ai.length + value.length, 0);
  if (total > maxCharacters) {
    return problem(
      'too-long',
      `This symbol holds up to ${String(maxCharacters)} characters of GS1 data, counting the AIs. Remove ${String(total - maxCharacters)}, or use GS1 DataMatrix.`,
    );
  }
  return { ok: true, elements };
}

function checkElement(ai: string, value: string): Gs1Problem | null {
  const definition = findAi(ai);
  const name = `AI (${ai})`;
  if (!definition) {
    return {
      code: 'unsupported-character',
      message: `Striotype doesn’t check ${name} yet, so it can’t be used. Supported AIs are listed under Build GS1 data.`,
    };
  }
  if (value === '') return { code: 'empty', message: `Enter a value after ${name}.` };

  const digitsOnly = /^\d+$/.test(value);
  if (definition.type === 'numeric' && !digitsOnly) {
    return {
      code: 'unsupported-character',
      message: `${name}, ${definition.title.toLowerCase()}, takes digits only.`,
    };
  }
  if (definition.type === 'text' && !CSET_82.test(value)) {
    return {
      code: 'unsupported-character',
      message: `${name} can use letters A to Z, digits and ! " % & ' * + , - . / : ; < = > ? _ only, with no spaces.`,
    };
  }
  const length = definition.currency ? value.length - 3 : value.length;
  if (definition.fixed && length !== definition.length) {
    return {
      code: 'wrong-length',
      message: `${name} needs exactly ${String(definition.length)} digits. You have ${String(length)}.`,
    };
  }
  if (!definition.fixed && (length > definition.length || length < 1)) {
    return {
      code: 'wrong-length',
      message: `${name} holds up to ${String(definition.length)} characters. You have ${String(length)}.`,
    };
  }
  if (definition.checkDigit) {
    const check = gs1CheckDigit(value.slice(0, -1));
    if (value.at(-1) !== check) {
      return {
        code: 'wrong-check-digit',
        message: `The check digit in ${name} should be ${check}, not ${value.slice(-1)}. Check the number for a typing error.`,
      };
    }
  }
  if (definition.date && !isGs1Date(value)) {
    return {
      code: 'unsupported-character',
      message: `${name} is a date written YYMMDD, such as 261231 for 31 December 2026. Use 00 as the day if only the month is known.`,
    };
  }
  return null;
}

/** YYMMDD, where a day of 00 means the end of the month. */
export function isGs1Date(value: string): boolean {
  const match = /^(\d\d)(\d\d)(\d\d)$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12) return false;
  // Any two-digit year is a real year, so 2000 + year gives the right leap years for 00 to 99.
  const days = new Date(Date.UTC(2000 + year, month, 0)).getUTCDate();
  return day <= days;
}

/** The keys and qualifiers Striotype accepts in a Digital Link path, in their required order. */
const LINK_QUALIFIERS = ['22', '10', '21'] as const;

/**
 * Checks a GS1 Digital Link URI with a GTIN as its primary key, such as
 * `https://example.com/01/09521234543213/10/LOT42`. Other keys are not supported yet.
 */
export function checkDigitalLink(data: string): Gs1Problem | null {
  if (!/^[\x21-\x7e]+$/.test(data)) {
    return {
      code: 'unsupported-character',
      message:
        'A Digital Link is a web address, so it can’t contain spaces or non-ASCII letters. Percent-encode them.',
    };
  }
  let url: URL;
  try {
    url = new URL(data);
  } catch {
    return {
      code: 'unsupported-character',
      message: 'Enter a full web address starting with https://.',
    };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return {
      code: 'unsupported-character',
      message: 'A Digital Link starts with https:// or http://.',
    };
  }
  const segments = url.pathname.split('/').filter(Boolean);
  const start = segments.indexOf('01');
  if (start === -1 || start + 1 >= segments.length) {
    return {
      code: 'unsupported-character',
      message:
        'Striotype supports Digital Links that identify a product by GTIN, such as https://example.com/01/09521234543213.',
    };
  }
  const gtin = segments[start + 1] ?? '';
  if (!/^\d{14}$/.test(gtin)) {
    return {
      code: 'wrong-length',
      message: 'The GTIN after /01/ needs 14 digits. Add zeros in front of a shorter one.',
      ...(/^\d{8,13}$/.test(gtin) && {
        suggestion: {
          label: 'Add leading zeros',
          data: data.replace(`/01/${gtin}`, `/01/${gtin.padStart(14, '0')}`),
        },
      }),
    };
  }
  const check = gs1CheckDigit(gtin.slice(0, -1));
  if (gtin.at(-1) !== check) {
    return {
      code: 'wrong-check-digit',
      message: `The GTIN’s check digit should be ${check}, not ${gtin.slice(-1)}.`,
    };
  }
  const rest = segments.slice(start + 2);
  let order = 0;
  for (let index = 0; index < rest.length; index += 2) {
    const key = rest[index] ?? '';
    const value = rest[index + 1];
    const at = LINK_QUALIFIERS.indexOf(key as (typeof LINK_QUALIFIERS)[number]);
    if (at === -1 || value === undefined) {
      return {
        code: 'unsupported-character',
        message:
          'After the GTIN, a Digital Link path can add /22/ variant, /10/ batch or /21/ serial, in that order.',
      };
    }
    if (at < order) {
      return {
        code: 'unsupported-character',
        message: 'Put /22/, /10/ and /21/ in that order after the GTIN.',
      };
    }
    order = at + 1;
    const decoded = safeDecode(value);
    const checked = decoded === null ? null : checkElement(key, decoded);
    if (decoded === null || checked) {
      return (
        checked ?? {
          code: 'unsupported-character',
          message: `The value after /${key}/ isn’t correctly percent-encoded.`,
        }
      );
    }
  }
  return null;
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function problem(
  code: Gs1Problem['code'],
  message: string,
  suggestion?: Gs1Problem['suggestion'],
): { ok: false; error: Gs1Problem } {
  return { ok: false, error: { code, message, ...(suggestion && { suggestion }) } };
}
