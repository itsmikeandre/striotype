/**
 * Starting points for designs. Every name, address and number is an obvious placeholder. Bar
 * widths are multiples of 0.125 mm, which is one dot on a common 203 dpi label printer.
 */
import { createDocument } from '../barcode/defaults';
import type { BarcodeDocument, Symbology } from '../barcode/types';
import { fitPage } from './edit';
import type { Content, Design, DesignElement, ShapeContent, TextContent } from './types';

export interface Template {
  id: string;
  name: string;
  description: string;
  create: () => Design;
}

let nextId = 1;
export const createId = () => `item-${String(nextId++)}`;

const INK = '#000000';

export function createText(text: string, options: Partial<TextContent> = {}): TextContent {
  return {
    kind: 'text',
    text,
    font: 'geist',
    fontSize: 12,
    align: 'left',
    colour: INK,
    width: 40,
    ...options,
  };
}

export function createShape(
  shape: ShapeContent['shape'],
  options: Partial<ShapeContent> = {},
): ShapeContent {
  const line = shape === 'line';
  return {
    kind: 'shape',
    shape,
    width: 30,
    height: line ? 0.5 : 20,
    fill: line ? INK : null,
    stroke: line ? null : INK,
    strokeWidth: 0.5,
    radius: 0,
    ...options,
  };
}

function barcode(
  symbology: Symbology,
  data: string,
  moduleWidthMm: number,
  barHeightMm: number,
  settings: Partial<BarcodeDocument['appearance']> = {},
): Content {
  const document = createDocument(symbology, data);
  return {
    kind: 'barcode',
    document: {
      ...document,
      size: { moduleWidthMm, barHeightMm },
      appearance: { ...document.appearance, ...settings },
    },
  };
}

type Placed = [x: number, y: number, content: Content, rotation?: DesignElement['rotation']];

function page(name: string, width: number, height: number, ...items: Placed[]): Design {
  return {
    version: 1,
    name,
    width,
    height,
    background: '#ffffff',
    autoSize: false,
    elements: items.map(([x, y, content, rotation = 0]) => ({
      id: createId(),
      x,
      y,
      rotation,
      content,
    })),
  };
}

/** One barcode on a page of exactly its own size. */
export function singleBarcode(symbology: Symbology): Design {
  const design = page('', 50, 20, [0, 0, { kind: 'barcode', document: createDocument(symbology) }]);
  return fitPage({ ...design, autoSize: true });
}

export const TEMPLATES: readonly Template[] = [
  {
    id: 'single-barcode',
    name: 'Single barcode',
    description: 'Just the barcode',
    create: () => singleBarcode('code128'),
  },
  {
    id: 'shipping-label',
    name: 'Shipping label',
    description: '100 × 150 mm',
    create: () =>
      page(
        'Shipping label',
        100,
        150,
        [6, 6, createText('From', { font: 'geist-bold', fontSize: 8, width: 40 })],
        [
          6,
          10,
          createText('Your company\n1 Sender Street\nYour Town, 0000', { fontSize: 8, width: 50 }),
        ],
        [
          64,
          6,
          createText('PARCEL', { font: 'geist-bold', fontSize: 18, align: 'right', width: 30 }),
        ],
        [64, 14.5, createText('1 of 1', { fontSize: 10, align: 'right', width: 30 })],
        [0, 25, createShape('line', { width: 100, height: 0.75 })],
        [6, 28, createText('To', { font: 'geist-bold', fontSize: 9, width: 20 })],
        [6, 33, createText('Recipient name', { font: 'geist-bold', fontSize: 18, width: 88 })],
        [
          6,
          41.5,
          createText('2 Delivery Road\nAny Suburb\nAny Town, 0000', { fontSize: 14, width: 88 }),
        ],
        [0, 64, createShape('line', { width: 100, height: 0.75 })],
        [3, 69.25, barcode('qrcode', 'https://example.com/track/ORDER-10025', 0.75, 0)],
        [44, 69, createText('Order', { fontSize: 9, width: 50 })],
        [44, 73, createText('10025', { font: 'geist-bold', fontSize: 20, width: 50 })],
        [44, 84, createText('Weight', { fontSize: 9, width: 24 })],
        [44, 88, createText('2.4 kg', { font: 'geist-bold', fontSize: 12, width: 24 })],
        [70, 84, createText('Ship date', { fontSize: 9, width: 26 })],
        [70, 88, createText('1 January', { font: 'geist-bold', fontSize: 12, width: 27 })],
        [0, 100, createShape('line', { width: 100, height: 0.75 })],
        [8.75, 105, barcode('code128', 'ORDER-10025', 0.5, 30)],
      ),
  },
  {
    id: 'address-label',
    name: 'Address label',
    description: '100 × 50 mm',
    create: () =>
      page(
        'Address label',
        100,
        50,
        [5, 5, createText('Recipient name', { font: 'geist-bold', fontSize: 16, width: 60 })],
        [
          5,
          13.5,
          createText('2 Delivery Road\nAny Suburb\nAny Town, 0000', { fontSize: 12, width: 60 }),
        ],
        [5, 36.5, createShape('line', { width: 60, height: 0.25 })],
        [
          5,
          38.5,
          createText('Return to: Your company, 1 Sender Street', { fontSize: 7, width: 60 }),
        ],
        [70, 12, barcode('qrcode', 'ORDER-10025', 0.875, 0)],
      ),
  },
  {
    id: 'fragile-label',
    name: 'Fragile label',
    description: '100 × 75 mm',
    create: () =>
      page(
        'Fragile label',
        100,
        75,
        [
          4,
          4,
          createShape('rectangle', { width: 92, height: 67, stroke: '#c81e1e', strokeWidth: 2 }),
        ],
        [
          10,
          11,
          createShape('rectangle', { width: 80, height: 27, fill: '#c81e1e', stroke: null }),
        ],
        [
          10,
          14.5,
          createText('Fragile', {
            font: 'geist-bold',
            fontSize: 46,
            align: 'centre',
            colour: '#ffffff',
            width: 80,
          }),
        ],
        [
          10,
          46,
          createText('Handle with care\nKeep this way up', {
            fontSize: 20,
            align: 'centre',
            width: 80,
          }),
        ],
      ),
  },
  {
    id: 'product-label',
    name: 'Product label',
    description: '60 × 50 mm',
    create: () =>
      page(
        'Product label',
        60,
        50,
        [4, 3, createText('Product name', { font: 'geist-bold', fontSize: 11, width: 34 })],
        [4, 8.2, createText('Size or colour', { fontSize: 8, width: 34 })],
        [
          36,
          3,
          createText('0.00', { font: 'geist-bold', fontSize: 16, align: 'right', width: 20 }),
        ],
        [8.75, 15.5, barcode('ean13', '5901234123457', 0.375, 25.97)],
      ),
  },
  {
    id: 'shelf-label',
    name: 'Shelf label',
    description: '100 × 35 mm',
    create: () =>
      page(
        'Shelf label',
        100,
        35,
        [0, 0, createShape('rectangle', { width: 30, height: 35, fill: INK, stroke: null })],
        [
          2,
          4,
          createText('Aisle', { fontSize: 10, align: 'centre', colour: '#ffffff', width: 26 }),
        ],
        [
          2,
          9,
          createText('A1', {
            font: 'geist-bold',
            fontSize: 40,
            align: 'centre',
            colour: '#ffffff',
            width: 26,
          }),
        ],
        [34, 2.5, createText('Bay 02, shelf 3', { font: 'geist-bold', fontSize: 14, width: 62 })],
        [33, 10, barcode('code128', 'A1-02-03', 0.375, 14)],
      ),
  },
  {
    id: 'asset-tag',
    name: 'Asset tag',
    description: '50 × 25 mm',
    create: () =>
      page(
        'Asset tag',
        50,
        25,
        [
          0.5,
          0.5,
          createShape('rectangle', { width: 49, height: 24, strokeWidth: 0.25, radius: 2 }),
        ],
        [3, 2, createText('Property of', { fontSize: 6, width: 25 })],
        [3, 4.7, createText('Your company', { font: 'geist-bold', fontSize: 9, width: 25 })],
        [3, 18.2, createText('ASSET-0001', { font: 'geist-mono', fontSize: 9, width: 25 })],
        [29.5, 3.5, barcode('qrcode', 'ASSET-0001', 0.625, 0)],
      ),
  },
  {
    id: 'scan-label',
    name: 'Scan to visit',
    description: '60 × 80 mm',
    create: () =>
      page(
        'Scan to visit',
        60,
        80,
        [
          5,
          5,
          createText('Scan me', { font: 'geist-bold', fontSize: 26, align: 'centre', width: 50 }),
        ],
        [5.25, 17, barcode('qrcode', 'https://example.com', 1.5, 0)],
        [5, 67, createText('example.com', { fontSize: 14, align: 'centre', width: 50 })],
      ),
  },
];
