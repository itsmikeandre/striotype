import { describe, expect, it } from 'vitest';
import { expandUpcE, issnCheckCharacter } from '../../src/lib/barcode/check-digit';
import { createDocument } from '../../src/lib/barcode/defaults';
import { minimumBarHeight } from '../../src/lib/barcode/formats';
import { checkDigitalLink, isGs1Date, parseElementString } from '../../src/lib/barcode/gs1';
import {
  contact,
  digitalLink,
  elementString,
  email,
  event,
  phone,
  sms,
  webAddress,
  wifi,
} from '../../src/lib/barcode/payloads';
import type { Symbology } from '../../src/lib/barcode/types';
import { validateDocument } from '../../src/lib/barcode/validate';

const check = (symbology: Symbology, data: string) =>
  validateDocument(createDocument(symbology, data));

const issue = (symbology: Symbology, data: string) => {
  const result = check(symbology, data);
  if (result.ok) throw new Error(`${data} was accepted.`);
  return result.error;
};

describe('GS1 element strings', () => {
  it('split into AIs and values without changing them', () => {
    expect(parseElementString('(01)09521234543213(17)261231(10)Lot-42/a', 48)).toEqual({
      ok: true,
      elements: [
        { ai: '01', value: '09521234543213' },
        { ai: '17', value: '261231' },
        { ai: '10', value: 'Lot-42/a' },
      ],
    });
  });

  it.each([
    ['09521234543213', 'Start with an Application Identifier'],
    ['(01)0952123454321', 'exactly 14 digits'],
    ['(01)09521234543214', 'should be 3'],
    ['(00)095012345678901238', 'should be 7'],
    ['(17)261331', 'YYMMDD'],
    ['(17)260230', 'YYMMDD'],
    ['(10)LOT 42', 'no spaces'],
    ['(10)', 'Enter a value'],
    ['(10)123456789012345678901', 'up to 20'],
    ['(3103)12345', 'exactly 6'],
    ['(99)X', 'doesn’t check AI (99)'],
    ['(10)A(10)B', 'appears twice'],
    ['(01)09521234543213(02)09521234543213', 'not both'],
    ['(02)09521234543213', 'AI (37)'],
    ['(01)09521234543213(10)ABC)', 'brackets'],
  ])('refuse %j', (data, message) => {
    const result = parseElementString(data, 48);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toContain(message);
  });

  it('offer to mark a bare GTIN with AI (01), without doing it', () => {
    expect(issue('gs1-128', '9521234543213').suggestion).toEqual({
      label: 'Use as a GTIN with (01)',
      data: '(01)09521234543213',
    });
  });

  it('count the AIs towards the length limit', () => {
    const data = `(01)09521234543213(10)${'A'.repeat(20)}(21)${'B'.repeat(10)}`;
    expect(issue('gs1-128', data).code).toBe('too-long');
    expect(check('gs1-datamatrix', data).ok).toBe(true);
  });

  it('accept decimal positions and currency where the AI allows them', () => {
    expect(parseElementString('(3105)001250(3922)4999(3932)7104999', 80).ok).toBe(true);
    expect(parseElementString('(3106)001250', 80).ok).toBe(false);
  });

  it.each([
    ['260100', true],
    ['260229', false],
    ['280229', true],
    ['261231', true],
    ['261232', false],
    ['261300', false],
  ])('treat %s as a date: %s', (value, valid) => {
    expect(isGs1Date(value)).toBe(valid);
  });
});

describe('GS1 Digital Link', () => {
  it.each([
    'https://example.com/01/09521234543213',
    'https://example.com/products/01/09521234543213/10/LOT42',
    'https://id.example.co.za/01/09521234543213/22/A1/10/L%2F1/21/S9?3103=001250',
  ])('accepts %s', (data) => {
    expect(checkDigitalLink(data)).toBeNull();
  });

  it.each([
    ['example.com/01/09521234543213', 'https://'],
    ['ftp://example.com/01/09521234543213', 'https://'],
    ['https://example.com/product/123', 'by GTIN'],
    ['https://example.com/01/9521234543213', '14 digits'],
    ['https://example.com/01/09521234543214', 'should be 3'],
    ['https://example.com/01/09521234543213/21/S1/10/L1', 'in that order'],
    ['https://example.com/01/09521234543213/99/X', '/22/ variant'],
    ['https://example.com/01/09521234543213/10/A B', 'spaces'],
  ])('refuses %s', (data, message) => {
    expect(checkDigitalLink(data)?.message).toContain(message);
  });

  it('offers zero padding for a short GTIN', () => {
    expect(checkDigitalLink('https://example.com/01/9521234543213')?.suggestion?.data).toBe(
      'https://example.com/01/09521234543213',
    );
  });
});

describe('retail and carton numbers', () => {
  it.each([
    ['ean8', '9501234', '95012346', '6'],
    ['ean8', '95012346', '95012346', null],
    ['itf14', '0952123454321', '09521234543213', '3'],
    ['databar-omni', '0952123454321', '(01)09521234543213', '3'],
    ['databar-omni', '09521234543213', '(01)09521234543213', null],
    ['upce', '0123456', '01234565', '5'],
  ] as const)('%s %s encodes %s', (symbology, data, encodedValue, added) => {
    const result = check(symbology, data);
    expect(result.ok && result.value.encodedValue).toBe(encodedValue);
    expect(result.ok && result.value.addedCheckDigit).toBe(added);
  });

  it('refuses a wrong check digit and offers the right one', () => {
    expect(issue('ean8', '95012347')).toMatchObject({
      code: 'wrong-check-digit',
      suggestion: { data: '95012346' },
    });
    expect(issue('upce', '01234567').suggestion?.data).toBe('01234565');
  });

  it('keeps UPC-E to number systems 0 and 1', () => {
    expect(issue('upce', '2123456').message).toContain('0 or 1');
  });

  it.each([
    ['0', '123450', '01200000345'],
    ['0', '123453', '01230000045'],
    ['0', '123454', '01234000005'],
    ['1', '123457', '11234500007'],
  ])('expands UPC-E %s%s to %s', (system, digits, expected) => {
    expect(expandUpcE(system, digits)).toBe(expected);
  });

  it('keeps DataBar Limited to indicator digits 0 and 1', () => {
    expect(check('databar-limited', '19521234543210').ok).toBe(true);
    expect(issue('databar-limited', '29521234543217').message).toContain('0 or 1');
  });

  it('never requires a South African prefix', () => {
    expect(check('ean13', '5901234123457').ok).toBe(true);
    expect(check('ean13', '6001234000006').ok).toBe(true);
  });
});

describe('publishing numbers', () => {
  it('adds a missing ISBN check digit after a hyphen', () => {
    const result = check('isbn', '978-0-306-40615');
    expect(result.ok && result.value.encodedValue).toBe('978-0-306-40615-7');
  });

  it.each([
    ['0-306-40615-2', '10-digit'],
    ['9780306406157', 'hyphens'],
    ['978-0-306-40615-8', 'is 7'],
    ['977-0-306-40615-7', '978 or 979'],
    ['978--0306-40615-7', 'hyphens'],
  ])('refuses ISBN %s', (data, message) => {
    expect(issue('isbn', data).message).toContain(message);
  });

  it.each([
    ['0317-8471', true],
    ['0317-8471 05', true],
    ['2049-3630', true],
    ['0317-8472', false],
    ['03178471', false],
    ['0317-8471 5', false],
  ])('checks ISSN %s', (data, valid) => {
    expect(check('issn', data).ok).toBe(valid);
  });

  it('calculates ISSN check characters, including X', () => {
    expect(issnCheckCharacter('0317847')).toBe('1');
    expect(issnCheckCharacter('2434561')).toBe('X');
  });

  it('checks ISMN prefix and hyphens', () => {
    expect(check('ismn', '979-0-2600-0043-8').ok).toBe(true);
    expect(issue('ismn', '979-1-2600-0043-8').message).toContain('979-0');
    expect(issue('ismn', '9790260000438').message).toContain('hyphens');
  });
});

describe('other linear formats', () => {
  it.each([
    ['A40156B', true],
    ['a40156b', false],
    ['40156', false],
    ['A40156', false],
    ['A4015E6B', false],
  ])('Codabar %s', (data, valid) => {
    expect(check('codabar', data).ok).toBe(valid);
  });

  it('offers capitals for Codabar start and stop letters', () => {
    expect(issue('codabar', 'a40156b').suggestion?.data).toBe('A40156B');
  });

  it('needs an even number of digits in Interleaved 2 of 5, offering a zero', () => {
    expect(issue('itf', '123')).toMatchObject({
      code: 'wrong-length',
      suggestion: { data: '0123' },
    });
  });

  it('keeps 2D formats other than QR to ASCII, naming the character', () => {
    expect(issue('datamatrix', 'Grüße').message).toContain('“ü”');
    expect(check('qrcode', 'Grüße').ok).toBe(true);
  });
});

describe('DataBar bar heights', () => {
  it.each([
    ['databar-omni', 0.33, 10.89],
    ['databar-limited', 0.33, 3.3],
    ['databar-expanded', 0.5, 17],
  ] as const)('%s at %s mm needs bars of %s mm', (symbology, moduleWidthMm, height) => {
    expect(minimumBarHeight(symbology, moduleWidthMm)).toBeCloseTo(height, 2);
    const document = createDocument(symbology);
    const short = { ...document, size: { moduleWidthMm, barHeightMm: height - 0.1 } };
    const tall = { ...document, size: { moduleWidthMm, barHeightMm: height } };
    expect(validateDocument(short).ok).toBe(false);
    expect(validateDocument(tall).ok).toBe(true);
  });
});

describe('QR content builders', () => {
  it('escapes Wi-Fi names and passwords', () => {
    expect(
      wifi({ ssid: 'Shop;Wi-Fi', password: 'a:b\\c"d', security: 'WPA', hidden: false }),
    ).toEqual({
      ok: true,
      data: 'WIFI:T:WPA;S:Shop\\;Wi-Fi;P:a\\:b\\\\c\\"d;;',
    });
    expect(wifi({ ssid: 'Guest', password: '', security: 'nopass', hidden: true })).toEqual({
      ok: true,
      data: 'WIFI:T:nopass;S:Guest;H:true;;',
    });
  });

  it('builds a vCard with escaped values', () => {
    const result = contact({
      firstName: 'Thandi',
      lastName: 'Example',
      organisation: 'Example Foods, Cape Town',
      title: '',
      phone: '+27 21 555 0100',
      email: 'orders@example.co.za',
      website: '',
      address: '',
    });
    expect(result.ok && result.data.split('\r\n')).toEqual([
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:Example;Thandi;;;',
      'FN:Thandi Example',
      'ORG:Example Foods\\, Cape Town',
      'TEL;TYPE=CELL:+27 21 555 0100',
      'EMAIL:orders@example.co.za',
      'END:VCARD',
    ]);
  });

  it('builds phone, text, email and event content', () => {
    expect(phone('+27 (21) 555-0100')).toEqual({ ok: true, data: 'tel:+27215550100' });
    expect(sms('082 555 0100', 'Order 42 ready')).toEqual({
      ok: true,
      data: 'SMSTO:0825550100:Order 42 ready',
    });
    expect(email('orders@example.co.za', 'Order 42', '')).toEqual({
      ok: true,
      data: 'mailto:orders@example.co.za?subject=Order%2042',
    });
    const meeting = event({
      title: 'Stock take',
      location: '',
      start: '2026-03-02T08:30',
      end: '2026-03-02T12:00',
    });
    expect(meeting.ok && meeting.data).toBe(
      'BEGIN:VEVENT\r\nSUMMARY:Stock take\r\nDTSTART:20260302T083000\r\nDTEND:20260302T120000\r\nEND:VEVENT',
    );
    expect(
      event({ title: 'X', location: '', start: '2026-03-02T08:30', end: '2026-03-02T08:00' }).ok,
    ).toBe(false);
  });

  it('refuses addresses that are not web addresses', () => {
    expect(webAddress('javascript:alert(1)').ok).toBe(false);
    expect(webAddress('https://example.co.za/menu').ok).toBe(true);
  });

  it('builds element strings and Digital Links that pass validation', () => {
    const data = elementString([
      { ai: '01', value: '09521234543213' },
      { ai: '10', value: 'LOT42' },
    ]);
    expect(data).toBe('(01)09521234543213(10)LOT42');
    expect(check('gs1-128', data).ok).toBe(true);

    const link = digitalLink('example.co.za/p', '9521234543213', {
      variant: '',
      batch: 'L/1',
      serial: '',
    });
    expect(link).toEqual({ ok: true, data: 'https://example.co.za/p/01/09521234543213/10/L%2F1' });
    if (link.ok) expect(check('gs1-digital-link-qr', link.data).ok).toBe(true);
    expect(
      digitalLink('example.co.za', '9521234543214', { variant: '', batch: '', serial: '' }).ok,
    ).toBe(false);
  });
});
