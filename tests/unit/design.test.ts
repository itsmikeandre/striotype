import { beforeAll, describe, expect, it } from 'vitest';
import { Resvg } from '@resvg/resvg-js';
import { createDocument } from '../../src/lib/barcode/defaults';
import { SYMBOLOGIES } from '../../src/lib/barcode/formats';
import { renderContent } from '../../src/lib/design/content';
import {
  changeFormat,
  fitPage,
  magnify,
  resizeContent,
  snapBox,
  type Handle,
} from '../../src/lib/design/edit';
import { readDesign, writeDesign } from '../../src/lib/design/file';
import { designFilename, planPng, planPrint, RESOLUTIONS } from '../../src/lib/design/output';
import {
  composeSvg,
  elementBox,
  renderDesign,
  type RenderedDesign,
} from '../../src/lib/design/render';
import { createShape, createText, singleBarcode, TEMPLATES } from '../../src/lib/design/templates';
import type { Artwork, Content, Design, DesignElement, Rotation } from '../../src/lib/design/types';
import { decodePng } from '../support/decode';

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function design(...contents: (Content | Partial<DesignElement>)[]): Design {
  return {
    version: 1,
    name: '',
    width: 100,
    height: 100,
    background: '#ffffff',
    autoSize: false,
    elements: contents.map((item, index) => ({
      id: String(index),
      x: 10,
      y: 10,
      rotation: 0,
      content: createText('A'),
      ...('kind' in item ? { content: item } : item),
    })),
  };
}

const barcode = (data = 'ITEM-001'): Content => ({
  kind: 'barcode',
  document: createDocument('code128', data),
});

function render(value: Design): RenderedDesign {
  const result = renderDesign(value);
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}

function artwork(content: Content): Artwork {
  const result = renderContent(content);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const reason = (content: Content) => {
  const result = renderContent(content);
  return result.ok ? null : result.error;
};

const decode = async (svg: string) =>
  (await decodePng(new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng())).map(
    ({ text }) => text,
  );

/** The design as pixels, the way the PNG export draws it. */
function atResolution(rendered: RenderedDesign, dpi: (typeof RESOLUTIONS)[number]) {
  const plan = planPng(rendered, dpi);
  if (!plan.ok) throw new Error(plan.error);
  return composeSvg(rendered.design, plan.value);
}

describe('templates', () => {
  it.each(TEMPLATES.map((template) => [template.id, template] as const))(
    '%s is complete, needs no advice and scans on a 203 dpi label printer',
    async (_, template) => {
      const rendered = render(template.create());
      expect(rendered.advisories).toEqual([]);
      for (const dpi of [203, 300] as const) {
        const plan = planPng(rendered, dpi);
        expect(plan.ok && plan.value.exact).toBe(true);
      }

      const codes = rendered.barcodes.map(({ encodedValue }) => encodedValue);
      const found = await decode(atResolution(rendered, 203));
      expect(found.toSorted()).toEqual(codes.toSorted());
    },
  );

  it.each(TEMPLATES.map((template) => [template.id, template] as const))(
    '%s keeps everything on the page',
    (_, template) => {
      const { elements, width, height } = template.create();
      for (const element of elements) {
        const box = elementBox(element);
        if (!box) throw new Error('Not drawn.');
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width + 0.001);
        expect(box.y + box.height).toBeLessThanOrEqual(height + 0.001);
      }
    },
  );

  it('gives every element its own id', () => {
    const ids = TEMPLATES.flatMap(({ create }) => create().elements.map(({ id }) => id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(SYMBOLOGIES)('sizes the page to a single %s barcode', (symbology) => {
    const { widthMm, heightMm } = render(singleBarcode(symbology)).barcodes[0] ?? {};
    const page = singleBarcode(symbology);
    expect([page.width, page.height]).toEqual([widthMm, heightMm]);
  });
});

describe('rendering', () => {
  it.each<Rotation>([0, 90, 180, 270])('reads a barcode turned by %d degrees', async (rotation) => {
    const rendered = render(design({ content: barcode(), rotation, x: 5, y: 5 }));
    const upright = `<g transform="rotate(${String(-rotation)} 50 50)">`;
    const svg = atResolution(rendered, 300)
      .replace(/(<path[^>]+\/>)/, `$1${upright}`)
      .replace('</svg>', '</g></svg>');
    expect(await decode(svg)).toEqual(['ITEM-001']);
    const [box] = rendered.design.elements.map(elementBox);
    expect((box?.width ?? 0) > (box?.height ?? 0)).toBe(rotation % 180 === 0);
  });

  it('draws the same bars alone and in a design', () => {
    const content = barcode();
    const { barcode: alone } = artwork(content);
    expect(render(design(content)).svg).toContain(alone?.layout.path);
  });

  it('puts every barcode on whole pixels', () => {
    const rendered = render(design({ content: barcode(), x: 10.123, y: 7.777 }));
    const plan = planPng(rendered, 300);
    if (!plan.ok) throw new Error(plan.error);
    const [, x, y] =
      /translate\(([\d.]+) ([\d.]+)\)/.exec(composeSvg(rendered.design, plan.value)) ?? [];
    for (const value of [x, y]) {
      const pixels = Number(value) * plan.value.pixelsPerMm;
      expect(Math.abs(pixels - Math.round(pixels))).toBeLessThan(1e-6);
    }
  });

  it('holds nothing but shapes and checked values', () => {
    const { svg } = render(
      design(createText('<script>alert(1)</script>"&'), createShape('ellipse'), barcode('<b>&"')),
    );
    expect(svg).not.toMatch(/script|alert|<text|&|font|href|url\(|<b>/);
  });

  it('reports every problem and draws nothing until they are solved', () => {
    const result = renderDesign(design(createText('Good'), barcode('é'), createText('مرحبا')));
    expect(!result.ok && result.error.map(({ elementId }) => elementId)).toEqual(['1', '2']);
    expect(renderDesign(design()).ok).toBe(false);
    expect(renderDesign({ ...design(barcode()), width: 1000 }).ok).toBe(false);
    expect(renderDesign({ ...design(barcode()), background: 'red"/>' }).ok).toBe(false);
  });
});

describe('text', () => {
  const height = (text: string, width = 40) => artwork(createText(text, { width })).height;

  it('wraps at spaces, breaks long words and keeps line breaks', () => {
    const line = height('Short');
    expect(height('One\nTwo')).toBeCloseTo(line * 2);
    expect(height('Several words that need more room')).toBeGreaterThan(line);
    expect(height('W'.repeat(60))).toBeGreaterThan(line * 3);
    expect(height('')).toBeCloseTo(line);
  });

  it('aligns lines within the box', () => {
    const start = (align: 'left' | 'centre' | 'right') =>
      Number(/d="M(-?[\d.]+)/.exec(artwork(createText('H', { align })).markup)?.[1]);
    expect(start('left')).toBeLessThan(start('centre'));
    expect(start('centre')).toBeLessThan(start('right'));
  });

  it.each(['geist', 'geist-bold', 'geist-mono'])('%s sets European addresses', (font) => {
    expect(
      reason(createText('Łódź, Çelik Straße 5, Curaçao, Ångström – “Žižkov” €5', { font })),
    ).toBeNull();
    // The same letter, typed as a letter followed by an accent.
    expect(reason(createText('Cafe\u0301', { font }))).toBeNull();
  });

  it.each([
    ['مرحبا', /can't set this script/],
    ['नमस्ते', /can't set this script/],
    ['日本', /no “日”/],
    ['Hi 👋', /no “👋”/],
  ])('refuses %s rather than drawing it wrongly', (text, message) => {
    expect(reason(createText(text))).toMatch(message);
  });
});

describe('advice', () => {
  const advice = (...items: Parameters<typeof design>) =>
    render(design(...items)).advisories.map(({ id }) => id);

  it('notices when something covers a barcode or its quiet zone', () => {
    expect(advice(barcode(), createText('Over it'))).toEqual(['covered']);
    expect(advice(createText('Behind it'), barcode())).toEqual([]);
    expect(advice(barcode(), { x: 10, y: 60 })).toEqual([]);
  });

  it('counts only the edge of an empty frame', () => {
    const frame = createShape('rectangle', { width: 90, height: 60 });
    expect(advice(barcode(), { content: frame, x: 5, y: 5 })).toEqual([]);
    expect(advice(barcode(), { content: { ...frame, fill: '#ffffff' }, x: 5, y: 5 })).toEqual([
      'covered',
    ]);
  });

  it('notices a barcode that runs off the page', () => {
    expect(advice({ content: barcode(), x: 70, y: 10 })).toEqual(['off-page']);
  });
});

describe('editing', () => {
  it('resizes barcodes only through valid bar sizes', () => {
    for (const symbology of SYMBOLOGIES) {
      const content: Content = { kind: 'barcode', document: createDocument(symbology) };
      const from = artwork(content);
      for (const handle of ['both', 'height'] as Handle[]) {
        for (const factor of [0, 0.01, 0.5, 1.37, 100]) {
          const target = { width: from.width * factor, height: from.height * factor };
          const resized = artwork(resizeContent(content, from, handle, target));
          expect(resized.barcode?.layout.width, symbology).toBe(from.barcode?.layout.width);
        }
      }
    }
  });

  it('follows the pointer closely when resizing', () => {
    const content = barcode();
    const from = artwork(content);
    const target = { width: from.width * 1.5, height: from.height * 1.5 };
    expect(artwork(resizeContent(content, from, 'both', target)).width).toBeCloseTo(
      target.width,
      -1,
    );
  });

  it('keeps text breaking in the same places when it is scaled', () => {
    const content = createText('Several words that need more than one line', { width: 30 });
    const from = artwork(content);
    const scaled = artwork(resizeContent(content, from, 'both', { width: 60, height: 0 }));
    expect(scaled.height / from.height).toBeCloseTo(2, 1);
  });

  it('keeps data when the format changes, and swaps only an untouched example', () => {
    expect(changeFormat(createDocument('code128'), 'ean13').data).toBe('5901234123457');
    expect(changeFormat(createDocument('code128', 'MINE'), 'ean13').data).toBe('MINE');
    const styled = createDocument('code128');
    styled.appearance.foreground = '#12306b';
    expect(changeFormat(styled, 'qrcode').appearance.foreground).toBe('#12306b');
  });

  it('keeps retail barcodes in proportion', () => {
    const size = magnify('ean13', { moduleWidthMm: 0.33, barHeightMm: 22.85 }, 150);
    expect(size.moduleWidthMm).toBeCloseTo(0.495);
    expect(size.barHeightMm).toBeCloseTo(34.28, 1);
  });

  it('fits the page around its content', () => {
    const fitted = fitPage(
      design(
        { content: createShape('rectangle'), x: 20, y: 30 },
        { content: createShape('line'), x: 5, y: 60 },
      ),
    );
    expect([fitted.width, fitted.height]).toEqual([45, 30.5]);
    expect(fitted.elements.map(({ x, y }) => [x, y])).toEqual([
      [15, 0],
      [0, 30],
    ]);
  });

  it('snaps to the page and to other elements, within reach', () => {
    const page = { width: 100, height: 100 };
    const box = { x: 39.5, y: 0.6, width: 20, height: 10 };
    expect(snapBox(box, page, [], 1)).toMatchObject({
      x: 40,
      y: 0,
      guides: { vertical: [50], horizontal: [0] },
    });
    expect(snapBox(box, page, [], 0.1)).toMatchObject({ x: 39.5, y: 0.6 });
    const other = { x: 60.2, y: 50, width: 7, height: 7 };
    expect(snapBox(box, page, [other], 0.8).guides.vertical).toEqual([50]);
    expect(snapBox({ ...box, x: 40.1 }, { width: 500, height: 100 }, [other], 1).x).toBe(40.2);
  });
});

describe('output', () => {
  it('matches bars to whole pixels near the resolution asked for', () => {
    for (const symbology of SYMBOLOGIES) {
      const rendered = render(singleBarcode(symbology));
      const module = rendered.barcodes[0]?.document.size.moduleWidthMm ?? 0;
      for (const dpi of RESOLUTIONS) {
        const plan = planPng(rendered, dpi);
        if (!plan.ok) continue;
        const pixels = module * plan.value.pixelsPerMm;
        expect(Math.abs(pixels - Math.round(pixels))).toBeLessThan(1e-6);
        expect(plan.value.exact).toBe(true);
        expect(Math.abs(plan.value.dpi / dpi - 1)).toBeLessThan(0.16);
      }
    }
  });

  it('finds a resolution that suits several bar widths, or says there is none', () => {
    const sized = (moduleWidthMm: number): Content => ({
      kind: 'barcode',
      document: {
        ...createDocument('code128'),
        size: { moduleWidthMm, barHeightMm: 10 },
      },
    });
    const plan = (...widths: number[]) =>
      planPng(
        render(design(...widths.map((width, index) => ({ content: sized(width), y: index * 20 })))),
        300,
      );
    expect(plan(0.25, 0.5)).toMatchObject({ ok: true, value: { exact: true } });
    expect(plan(0.33, 0.47, 0.29)).toMatchObject({ ok: true, value: { exact: false } });
  });

  it('uses the resolution as asked when there are no bars', () => {
    const plan = planPng(render(design(createText('Hi'))), 300);
    expect(plan).toMatchObject({ ok: true, value: { width: 1181, height: 1181, exact: true } });
  });

  it('refuses a PNG browsers could not create', () => {
    const large = { ...design(barcode()), width: 300, height: 300 };
    expect(planPng(render(large), 600)).toMatchObject({ ok: false });
  });

  it.each([
    [{ width: 47.2, height: 19.1 }, 'portrait'],
    [{ width: 190, height: 257 }, 'portrait'],
    [{ width: 257, height: 60 }, 'landscape'],
  ])('prints %o on a sheet', (size, page) => {
    expect(planPrint(size, 'sheet')).toEqual({ ok: true, value: { page, marginMm: 10 } });
  });

  it('never shrinks a design to fit a sheet, and matches the page to a label', () => {
    const size = { width: 258, height: 20 };
    expect(planPrint(size, 'sheet').ok).toBe(false);
    expect(planPrint(size, 'label')).toEqual({
      ok: true,
      value: { page: '258mm 20mm', marginMm: 0 },
    });
  });

  it.each([
    ['', 'code128-ITEM-001.svg'],
    ['Parcel 7/b', 'Parcel-7-b.svg'],
    ['../../etc/passwd', 'etc-passwd.svg'],
    ['CON', 'design-CON.svg'],
    ['日本', 'code128-ITEM-001.svg'],
  ])('names a design called %j safely', (name, expected) => {
    expect(designFilename(render({ ...design(barcode()), name }), 'svg')).toBe(expected);
  });

  it('names an unnamed design of several parts', () => {
    expect(designFilename(render(design(barcode(), { y: 60 })), 'png')).toBe(
      'striotype-design.png',
    );
  });
});

describe('design files', () => {
  let everything: Design;
  beforeAll(() => {
    everything = {
      ...design(
        ...SYMBOLOGIES.map((symbology): Content => ({
          kind: 'barcode',
          document: createDocument(symbology),
        })),
        createText('Text'),
        createShape('rectangle'),
        createShape('line'),
        { kind: 'image', name: 'logo.png', source: PIXEL, ratio: 1, width: 10 },
      ),
      name: 'Everything',
    };
  });

  it('open exactly as they were saved', () => {
    const result = readDesign(writeDesign(everything));
    if (!result.ok) throw new Error(result.error);
    expect(result.value.fontReplaced).toBe(false);
    expect(render(result.value.design).svg).toBe(render(everything).svg);
  });

  it('say when a font has to be added again', () => {
    const text = writeDesign(design(createText('A'))).replace('"geist"', '"added-99"');
    expect(readDesign(text)).toMatchObject({ ok: true, value: { fontReplaced: true } });
  });

  type Json = Record<string, unknown>;
  const tampered: [string, (file: Json, first: Json) => unknown][] = [
    ['a page size', (file) => (file.width = 1e9)],
    ['a page colour', (file) => (file.background = '#fff"/><script>')],
    ['a position', (_, element) => (element.x = null)],
    ['a rotation', (_, element) => (element.rotation = 45)],
    ['a kind', (_, element) => (element.content = { kind: 'html' })],
    ['a missing part', (_, element) => delete element.content],
    ['an element', (file) => (file.elements = [null])],
    [
      'a format',
      (_, element) => ((element.content as { document: Json }).document.symbology = '__proto__'),
    ],
    ['too many elements', (file) => (file.elements = Array.from({ length: 101 }, () => ({})))],
  ];
  it.each(tampered)('are refused when %s is wrong', (_, change) => {
    const file = JSON.parse(writeDesign(everything)) as { elements: Json[] } & Json;
    const [first] = file.elements;
    if (!first) throw new Error('No elements.');
    change(file, first);
    expect(readDesign(JSON.stringify(file))).toMatchObject({
      ok: false,
      error: /damaged/ as never,
    });
  });

  it('never place an image that is not a PNG or JPEG', () => {
    for (const source of [
      'https://example.com/track.png',
      'data:image/svg+xml;base64,PHN2Zz4=',
      `${PIXEL}" onload="alert(1)`,
      'javascript:alert(1)',
    ]) {
      const content: Content = { kind: 'image', name: 'x', source, ratio: 1, width: 10 };
      expect(reason(content)).toBe("This image can't be used.");
    }
  });

  it.each(['', 'not json', '[]', 'null', '{"type":"other"}'])(
    'explain that %j is not one',
    (text) => {
      expect(readDesign(text).ok).toBe(false);
    },
  );

  it('explain a newer version', () => {
    const text = writeDesign(everything).replace('"version":1', '"version":2');
    expect(readDesign(text)).toMatchObject({ ok: false, error: /newer version/ as never });
  });
});
