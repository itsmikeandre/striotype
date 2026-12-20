import type { Symbology } from './barcode/types';

interface FormatGuide {
  summary: string;
  uses: readonly string[];
  /** When to choose this format, for the comparison at the top of the guide. */
  choose: string;
  notes: readonly string[];
}

/** Editorial content for the formats page. Limits come from `FORMATS`, never from here. */
export const FORMAT_GUIDE: Readonly<Record<Symbology, FormatGuide>> = {
  code128: {
    summary:
      'Compact and flexible. It holds letters, numbers and symbols, and packs runs of digits tightly. A good first choice for anything you scan yourself.',
    uses: ['Stock and shelf labels', 'asset tags', 'internal tracking'],
    choose: 'Labels for your own stock, assets or parcels',
    notes: [
      'A check digit is built in. Scanners use it and don’t show it.',
      'Capital and small letters are kept, so a scan matches your data exactly.',
      'This is plain Code 128. It doesn’t create GS1-128 labels, which carry extra structure.',
    ],
  },
  code39: {
    summary:
      'An older format with wide support in industry. It takes more space than Code 128 for the same data, so use it when a system asks for it.',
    uses: ['Industrial parts', 'ID badges', 'older inventory systems'],
    choose: 'Equipment or a customer that asks for Code 39',
    notes: [
      'Small letters aren’t allowed. Striotype offers to change them to capitals.',
      'An optional check character is under Advanced. Turn it on only if your scanner expects it.',
      'The start and stop characters are added for you.',
    ],
  },
  ean13: {
    summary:
      'The barcode on retail products in most of the world. It holds one 13-digit product number and nothing else.',
    uses: ['Retail packaging', 'books, using their 13-digit ISBN'],
    choose: 'Products sold in shops outside North America',
    notes: [
      'Enter 12 digits and the check digit is added, or enter all 13 to have it checked.',
      'GS1 issues product numbers. A valid check digit doesn’t mean a number is yours to use.',
      'The right quiet zone is smaller than the left. That’s part of the standard.',
    ],
  },
  upca: {
    summary:
      'The retail barcode used in the United States and Canada. It holds a 12-digit product number.',
    uses: ['Retail packaging in North America'],
    choose: 'Products sold in shops in the United States or Canada',
    notes: [
      'Enter 11 digits and the check digit is added, or enter all 12 to have it checked.',
      'GS1 issues product numbers. A valid check digit doesn’t mean a number is yours to use.',
      'Some scanners report UPC-A as 13 digits with a zero in front. Both mean the same number.',
    ],
  },
  qrcode: {
    summary:
      'A square code that phones can read. It holds far more than a barcode with bars, so it can carry a whole web address.',
    uses: ['Links on packaging', 'parcel tracking', 'asset tags', 'posters'],
    choose: 'Anything people will scan with a phone',
    notes: [
      'The code gains more squares as you add data, so a short address is easier to scan.',
      'Error correction lets a damaged code still be read. A higher level makes a larger code.',
      'The address goes straight into the code. It doesn’t pass through a tracking service, and it never expires.',
    ],
  },
};
