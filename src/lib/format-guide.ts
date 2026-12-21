import type { Symbology } from './barcode/types';

interface FormatGuide {
  summary: string;
  uses: readonly string[];
  notes: readonly string[];
}

const ASSIGNED_GTIN =
  'A valid check digit doesn’t make a number yours. GTINs come from GS1 South Africa or another GS1 member organisation.';

/** Editorial content for the formats page. Limits come from `FORMATS`, never from here. */
export const FORMAT_GUIDE: Readonly<Record<Symbology, FormatGuide>> = {
  ean13: {
    summary:
      'The barcode on retail products in most of the world, including South Africa. It holds one 13-digit GTIN and nothing else.',
    uses: ['Retail packaging', 'shelf-ready products', 'export packs'],
    notes: [
      'Enter 12 digits and the check digit is added, or enter all 13 to have it checked.',
      ASSIGNED_GTIN,
      'The first digits are a GS1 prefix. Prefixes 600 and 601 show which GS1 office issued the number, not where a product was made.',
    ],
  },
  ean8: {
    summary:
      'A short retail barcode for packs too small for EAN-13. It holds an 8-digit GTIN, which GS1 issues only when an EAN-13 really won’t fit.',
    uses: ['Small packs', 'cosmetics', 'confectionery'],
    notes: [
      'Enter 7 digits and the check digit is added, or all 8 to have it checked.',
      ASSIGNED_GTIN,
    ],
  },
  upca: {
    summary:
      'The retail barcode used in the United States and Canada. It holds a 12-digit GTIN, and scanners elsewhere read it too.',
    uses: ['Products exported to North America'],
    notes: [
      'Enter 11 digits and the check digit is added, or all 12 to have it checked.',
      ASSIGNED_GTIN,
      'Some scanners report UPC-A as 13 digits with a zero in front. Both mean the same number.',
    ],
  },
  upce: {
    summary:
      'A compressed UPC-A for small packs. Only UPC-A numbers with enough zeros in them can be written this short.',
    uses: ['Small packs sold in North America'],
    notes: [
      'Enter the 7-digit UPC-E form, or 8 digits including the check digit. Scanners report the full UPC-A number.',
      'The check digit is that of the UPC-A number it stands for.',
    ],
  },
  code128: {
    summary:
      'Compact and flexible. It holds letters, numbers and symbols, and packs runs of digits tightly. A good first choice for anything you scan yourself.',
    uses: ['Stock and shelf labels', 'asset tags', 'internal tracking'],
    notes: [
      'A check character is built in. Scanners use it and don’t show it.',
      'Capital and small letters are kept, so a scan matches your data exactly.',
      'Plain Code 128 carries no GS1 structure. Use GS1-128 for GTINs, SSCCs, lots and dates.',
    ],
  },
  code39: {
    summary:
      'An older format with wide support in industry. It takes more space than Code 128 for the same data, so use it when a system asks for it.',
    uses: ['Industrial parts', 'ID badges', 'older inventory systems'],
    notes: [
      'Small letters aren’t allowed. Striotype offers to change them to capitals.',
      'An optional check character is under Advanced. Turn it on only if your scanner expects it.',
    ],
  },
  'code39-extended': {
    summary:
      'Code 39 with pairs of characters standing for small letters and other symbols. Scanners must have full ASCII mode turned on to read it as written.',
    uses: ['Systems that need Code 39 with mixed case'],
    notes: [
      'Without full ASCII mode, a scanner reports the pairs instead, such as +A for a.',
      'Prefer Code 128 unless a system specifically asks for this.',
    ],
  },
  code93: {
    summary:
      'A denser successor to Code 39 with two built-in check characters. Striotype writes the full ASCII form, so small letters and symbols work too.',
    uses: ['Industrial labels', 'some postal and electronics systems'],
    notes: [
      'Capitals, digits and - . $ / + % and space need no full ASCII mode. Other characters do.',
    ],
  },
  codabar: {
    summary:
      'A simple, long-established format for digits, still found in libraries, laboratories and blood banks.',
    uses: ['Library books', 'laboratory samples', 'older delivery systems'],
    notes: [
      'Start and end with a letter from A to D. These start and stop characters are part of the data.',
      'There is no check character, so a misread digit can go unnoticed.',
    ],
  },
  itf: {
    summary:
      'Interleaved 2 of 5 packs digits in pairs, so it is compact for long numbers. It is easy to misread partly, so use it only where a system requires it.',
    uses: ['Warehouse locations', 'internal carton numbers'],
    notes: [
      'The number of digits must be even. Striotype offers a leading zero if it isn’t, but never adds one itself.',
      'For a GTIN on a carton, use ITF-14, which adds bearer bars and a check digit.',
    ],
  },
  telepen: {
    summary:
      'A format that encodes all 128 ASCII characters, used mostly by libraries and universities in the United Kingdom.',
    uses: ['Library and campus systems that specify Telepen'],
    notes: ['Striotype writes Telepen Alpha, the text form.'],
  },
  'gs1-128': {
    summary:
      'The GS1 form of Code 128. Application Identifiers mark each piece of data, so a scanner knows which digits are the GTIN, the lot or the expiry date.',
    uses: ['Carton and pallet labels', 'SSCC logistics labels', 'lot and expiry on food'],
    notes: [
      'Write each AI in brackets, as in (01)09521234543213(10)LOT42. The brackets aren’t encoded.',
      'An SSCC goes in AI (00). Striotype checks its check digit but can’t tell whether it was issued to you.',
      'GS1 logistics labels need bars at least 31.75 mm tall and a module of at least 0.495 mm.',
    ],
  },
  itf14: {
    summary:
      'The standard barcode for a GTIN-14 on outer cartons. Its thick bearer bars help it scan when printed straight onto corrugated board.',
    uses: ['Outer cases', 'shrink-wrapped trays', 'distribution cartons'],
    notes: [
      'The first digit, the indicator, tells a carton apart from the product inside it.',
      'Bearer bars are drawn by the encoder, enclosing the quiet zones.',
      ASSIGNED_GTIN,
    ],
  },
  'gs1-datamatrix': {
    summary:
      'A small square code for GS1 data. It holds a GTIN with lot, expiry and serial in far less space than GS1-128.',
    uses: ['Medicines and medical devices', 'small food packs', 'parts traceability'],
    notes: [
      'Write AIs in brackets, as for GS1-128.',
      'Retail checkouts may not be set up to read it yet. Check with your trading partners.',
    ],
  },
  'gs1-qr': {
    summary: 'A QR code carrying a GS1 element string instead of a web address.',
    uses: ['Systems that ask for GS1 QR specifically'],
    notes: [
      'Phones show the raw data. For a code that phones open as a page, use GS1 Digital Link QR.',
    ],
  },
  'gs1-digital-link-qr': {
    summary:
      'A web address built from GS1 identifiers. Phones open it as a page, and GS1-aware scanners read the GTIN, lot and serial from it.',
    uses: ['Product information on packs', 'recipes and recalls', 'next-generation checkout codes'],
    notes: [
      'Use your own domain or a resolver you are entitled to use. Striotype doesn’t host links.',
      'Striotype checks the GTIN and the /22/, /10/ and /21/ qualifiers. Other keys are not supported yet.',
    ],
  },
  'gs1-digital-link-datamatrix': {
    summary: 'The same GS1 Digital Link address, in a Data Matrix for very small packs.',
    uses: ['Small packs with Digital Link data'],
    notes: ['Not every phone camera reads Data Matrix. Test with the phones your customers use.'],
  },
  qrcode: {
    summary:
      'A square code that phones can read. It holds far more than a barcode with bars, so it can carry a whole web address.',
    uses: ['Links on packaging', 'contact details', 'Wi-Fi access', 'posters'],
    notes: [
      'The code gains more squares as you add data, so a short address is easier to scan.',
      'Error correction lets a damaged code still be read. A higher level makes a larger code.',
      'The address goes straight into the code. It doesn’t pass through a tracking service, and it never expires.',
    ],
  },
  'micro-qr': {
    summary:
      'A much smaller QR code with one finder pattern, for short codes on small items. Most phone camera apps can’t read it.',
    uses: ['Small electronic parts', 'tools and components'],
    notes: [
      'It holds up to 35 digits, or fewer letters. Striotype says when data won’t fit.',
      'Use it with a dedicated scanner, not a phone.',
    ],
  },
  datamatrix: {
    summary:
      'A compact square code that stays readable when tiny or partly damaged. Industrial scanners read it widely.',
    uses: ['Parts marking', 'electronics', 'documents and samples'],
    notes: [
      'Striotype accepts unaccented text and line breaks for Data Matrix.',
      'For GS1 data, use GS1 DataMatrix so scanners know the data is structured.',
    ],
  },
  'datamatrix-rectangular': {
    summary: 'A rectangular Data Matrix for long, narrow spaces.',
    uses: ['Tube and vial edges', 'narrow labels'],
    notes: ['Rectangular sizes hold less, so keep the data short.'],
  },
  aztec: {
    summary:
      'A square code with a bullseye in the middle. It needs no quiet zone, so it can sit close to other artwork.',
    uses: ['Tickets', 'boarding passes', 'transport'],
    notes: ['Striotype keeps a one-module margin anyway, so the code never touches an edge.'],
  },
  pdf417: {
    summary:
      'A stacked code made of rows of bars. It holds a lot of data and can be read by line-scanning devices as well as cameras.',
    uses: ['Identity documents', 'transport and logistics documents', 'shipping manifests'],
    notes: [
      'Its rows are three modules tall, as the encoder draws them. Only the module width changes its size.',
    ],
  },
  'micro-pdf417': {
    summary: 'A smaller form of PDF417 for labels that need more data than a linear barcode.',
    uses: ['Small product labels', 'healthcare items'],
    notes: ['It holds up to 150 characters in Striotype.'],
  },
  'databar-omni': {
    summary:
      'A short GS1 barcode for a GTIN that checkout scanners read from any direction. It fits where EAN-13 is too wide.',
    uses: ['Fresh produce', 'small items at checkouts'],
    notes: [
      'Enter the GTIN only. It is encoded with AI (01) for you.',
      'Bars must be at least 33 modules tall. Ask your retailer before relying on DataBar at their tills.',
      ASSIGNED_GTIN,
    ],
  },
  'databar-stacked': {
    summary:
      'GS1 DataBar in two short rows, for very small items. It is meant for close, hand-held scanning, not checkout scanners.',
    uses: ['Small healthcare items', 'jewellery tags'],
    notes: ['Row heights are fixed by the standard. Only the module width changes its size.'],
  },
  'databar-stacked-omni': {
    summary:
      'GS1 DataBar in two full-height rows, which checkout scanners can read from any direction.',
    uses: ['Loose produce', 'narrow items at checkouts'],
    notes: ['Row heights are fixed by the standard. Only the module width changes its size.'],
  },
  'databar-limited': {
    summary:
      'The narrowest GS1 DataBar, for a GTIN starting with 0 or 1. It is not meant for checkout scanners.',
    uses: ['Small healthcare and general items'],
    notes: ['Bars must be at least 10 modules tall.'],
  },
  'databar-expanded': {
    summary:
      'GS1 DataBar with room for extra AIs, such as weight, price or best-before date, alongside the GTIN.',
    uses: ['Variable-weight fresh food', 'coupons', 'items with expiry dates'],
    notes: [
      'Write AIs in brackets, such as (01)…(3103)001250 for 1.250 kg.',
      'Bars must be at least 34 modules tall.',
      'Retailers in South Africa may use their own variable-measure numbers instead. Ask the retailer which they accept.',
    ],
  },
  'databar-expanded-stacked': {
    summary: 'GS1 DataBar Expanded split into rows, for narrow labels.',
    uses: ['Narrow fresh food labels'],
    notes: ['Row heights are fixed by the standard. Only the module width changes its size.'],
  },
  isbn: {
    summary:
      'The barcode on books. It is an EAN-13 of the 13-digit ISBN, with the ISBN printed above the bars.',
    uses: ['Books and e-book packaging'],
    notes: [
      'Enter the ISBN with its hyphens. They depend on the publisher’s registration, so Striotype can’t work them out.',
      'In South Africa, the National Library of South Africa assigns ISBNs.',
    ],
  },
  issn: {
    summary:
      'The barcode on magazines and journals. It turns the 8-character ISSN into an EAN-13 starting with 977.',
    uses: ['Magazines', 'journals', 'other serials'],
    notes: [
      'The two-digit variant, 00 by default, tells apart editions such as a different price.',
      'An issue-number add-on is not supported yet.',
    ],
  },
  ismn: {
    summary: 'The barcode on printed music. It is an EAN-13 of the ISMN, which starts with 979-0.',
    uses: ['Sheet music and scores'],
    notes: ['Enter the ISMN with its hyphens, as the publisher writes it.'],
  },
};
