const MM_PER_INCH = 25.4;

/** Limits that current desktop and mobile browsers can all allocate. */
export const MAX_PNG_SIDE = 8192;
export const MAX_PNG_PIXELS = 16_000_000;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
/** Signature (8 bytes) plus the IHDR chunk (25), which the specification requires to be first. */
const AFTER_HEADER = 33;

/**
 * Records the resolution in a PNG's `pHYs` chunk so layout software places it at its physical
 * size. Browsers' canvas encoders do not write one.
 */
export function withPngResolution(png: Uint8Array, dpi: number): Uint8Array<ArrayBuffer> {
  if (png.length < AFTER_HEADER || PNG_SIGNATURE.some((byte, index) => png[index] !== byte)) {
    throw new Error('Not a PNG file.');
  }

  const chunk = new Uint8Array(21);
  const view = new DataView(chunk.buffer);
  const pixelsPerMetre = Math.round((dpi / MM_PER_INCH) * 1000);
  view.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  view.setUint32(8, pixelsPerMetre);
  view.setUint32(12, pixelsPerMetre);
  chunk[16] = 1; // The unit is the metre.
  view.setUint32(17, crc32(chunk.subarray(4, 17)));

  const output = new Uint8Array(png.length + chunk.length);
  output.set(png.subarray(0, AFTER_HEADER));
  output.set(chunk, AFTER_HEADER);
  output.set(png.subarray(AFTER_HEADER), AFTER_HEADER + chunk.length);
  return output;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
