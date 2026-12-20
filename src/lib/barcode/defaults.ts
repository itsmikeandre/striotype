import { DEFAULT_FONT } from './fonts';
import { FORMATS } from './formats';
import type { BarcodeAppearance, BarcodeDocument, Symbology } from './types';

export const DEFAULT_APPEARANCE: Readonly<BarcodeAppearance> = {
  foreground: '#000000',
  background: '#ffffff',
  transparent: false,
  showText: true,
  font: DEFAULT_FONT,
  extraPadding: 0,
};

export function createDocument(
  symbology: Symbology,
  data: string = FORMATS[symbology].example,
): BarcodeDocument {
  const base = {
    version: 1,
    data,
    size: { ...FORMATS[symbology].defaultSize },
    appearance: { ...DEFAULT_APPEARANCE },
  } as const;

  switch (symbology) {
    case 'code128':
      return { ...base, symbology, textSize: 'standard' };
    case 'code39':
      return { ...base, symbology, textSize: 'standard', checkCharacter: false };
    case 'ean13':
    case 'upca':
      return { ...base, symbology };
    case 'qrcode':
      return { ...base, symbology, errorCorrection: 'M' };
  }
}
