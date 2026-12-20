/**
 * A design is a page, in millimetres, holding barcodes, text, shapes and images. Barcodes keep
 * their own document and renderer, so placing one in a design never changes its bars.
 */
import type {
  BarcodeAdvisory,
  BarcodeDocument,
  HexColour,
  RenderedBarcode,
} from '../barcode/types';

/** Quarter turns only. Any other angle would blur or unevenly round the bars. */
export type Rotation = 0 | 90 | 180 | 270;

export interface Size {
  width: number;
  height: number;
}

export interface Box extends Size {
  x: number;
  y: number;
}

export interface BarcodeContent {
  kind: 'barcode';
  document: BarcodeDocument;
}

export type Alignment = 'left' | 'centre' | 'right';

export interface TextContent {
  kind: 'text';
  text: string;
  font: string;
  /** In points, as in other design software. */
  fontSize: number;
  align: Alignment;
  colour: HexColour;
  /** Lines wrap at this width, in millimetres. Height follows from the text. */
  width: number;
}

export type ShapeKind = 'rectangle' | 'ellipse' | 'line';

export interface ShapeContent extends Size {
  kind: 'shape';
  shape: ShapeKind;
  /** `null` for no fill. Lines always have one. */
  fill: HexColour | null;
  /** `null` for no outline. Drawn inside the edge, so it never adds to the size. */
  stroke: HexColour | null;
  strokeWidth: number;
  /** Corner radius. Rectangles only. */
  radius: number;
}

export interface ImageContent {
  kind: 'image';
  name: string;
  /** A PNG or JPEG data URL. */
  source: string;
  /** Height divided by width. */
  ratio: number;
  width: number;
}

export type Content = BarcodeContent | TextContent | ShapeContent | ImageContent;

/** Content is immutable and replaced on change, so its artwork can be cached. */
export interface DesignElement {
  id: string;
  /** Top left of the element as it appears, after rotation. */
  x: number;
  y: number;
  rotation: Rotation;
  content: Content;
}

export interface Design extends Size {
  version: 1;
  name: string;
  background: HexColour;
  /** The page follows its content, as for a single barcode. */
  autoSize: boolean;
  /** From back to front. */
  elements: readonly DesignElement[];
}

/** Finished artwork for some content, before it is rotated or placed. Units are millimetres. */
export interface Artwork extends Size {
  markup: string;
  barcode: RenderedBarcode | null;
}

export interface DesignProblem {
  elementId: string;
  message: string;
}

export interface DesignAdvisory extends BarcodeAdvisory {
  elementId: string;
}
