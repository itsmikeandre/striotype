/** Browser-only: reads images and turns designs into files. The rest of this folder is DOM-free. */
import { withPngResolution } from '../barcode/png';
import type { Result } from '../barcode/types';
import { FILE_EXTENSION, writeDesign } from './file';
import { designFilename, planPng, type Resolution } from './output';
import { composeSvg, type RenderedDesign } from './render';
import type { Design, ImageContent } from './types';

const SVG_TYPE = 'image/svg+xml';
/** Long enough for every browser to have started reading the Blob. */
const REVOKE_DELAY_MS = 30_000;

export function svgBlob(svg: string): Blob {
  return new Blob([svg], { type: SVG_TYPE });
}

/** Starts an SVG download and returns the filename. */
export function downloadSvg(rendered: RenderedDesign): string {
  const filename = designFilename(rendered, 'svg');
  download(svgBlob(rendered.svg), filename);
  return filename;
}

export function downloadDesign(design: Design): string {
  const filename = designFilename({ design, barcodes: [] }, FILE_EXTENSION);
  download(new Blob([writeDesign(design)], { type: 'application/json' }), filename);
  return filename;
}

/** Rasterises the design's SVG, starts a PNG download and returns the filename. */
export async function downloadPng(
  rendered: RenderedDesign,
  resolution: Resolution,
): Promise<Result<string, string>> {
  const plan = planPng(rendered, resolution);
  if (!plan.ok) return plan;
  const { width, height, dpi } = plan.value;

  const canvas = document.createElement('canvas');
  const url = URL.createObjectURL(svgBlob(composeSvg(rendered.design, plan.value)));
  try {
    const image = await load(url);
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.drawImage(image, 0, 0, width, height);
    if (rendered.design.elements.some(({ content }) => content.kind === 'image')) {
      // Safari reports an SVG as loaded before the pictures inside it are, so the first drawing
      // can lack them. Drawing again once they have loaded gives the complete result.
      await new Promise((resolve) => setTimeout(resolve, 250));
      context.drawImage(image, 0, 0, width, height);
    }

    const bytes = withPngResolution(await encode(canvas), dpi);
    const filename = designFilename(rendered, 'png');
    download(new Blob([bytes], { type: 'image/png' }), filename);
    return { ok: true, value: filename };
  } catch {
    return {
      ok: false,
      error: "The browser couldn't create this PNG. Try a lower resolution, or download the SVG.",
    };
  } finally {
    URL.revokeObjectURL(url);
    release(canvas);
  }
}

/** Enough for a 100 mm label at 600 dpi. */
const MAX_IMAGE_SIDE = 2400;

/**
 * Reads a picture the user chose. It is redrawn rather than copied, which bounds its size and
 * leaves out anything hidden in the file, such as where a photo was taken.
 */
export async function readImage(file: File): Promise<Result<ImageContent, string>> {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
    return { ok: false, error: 'Choose a PNG, JPEG, WebP or GIF picture.' };
  }
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const image = await load(url);
    const { naturalWidth, naturalHeight } = image;
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(naturalWidth, naturalHeight));
    canvas.width = Math.max(1, Math.round(naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = file.type === 'image/jpeg';
    return {
      ok: true,
      value: {
        kind: 'image',
        name: file.name.slice(0, 200),
        source: photo ? canvas.toDataURL('image/jpeg', 0.92) : canvas.toDataURL('image/png'),
        ratio: canvas.height / canvas.width,
        width: 30,
      },
    };
  } catch {
    return { ok: false, error: "This picture couldn't be opened. It may be damaged." };
  } finally {
    URL.revokeObjectURL(url);
    release(canvas);
  }
}

async function load(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

async function encode(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
  if (!blob) throw new Error('The canvas could not be encoded.');
  return new Uint8Array(await blob.arrayBuffer());
}

/** Frees the pixel buffer straight away. Safari otherwise holds on to it. */
function release(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, REVOKE_DELAY_MS);
}
