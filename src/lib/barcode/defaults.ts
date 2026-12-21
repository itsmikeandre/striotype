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
    case 'code39':
      return { ...base, symbology, textSize: 'standard', checkCharacter: false };
    case 'qrcode':
    case 'gs1-qr':
    case 'gs1-digital-link-qr':
      return { ...base, symbology, errorCorrection: 'M' };
    case 'code128':
    case 'code39-extended':
    case 'code93':
    case 'codabar':
    case 'itf':
    case 'itf14':
    case 'telepen':
    case 'gs1-128':
    case 'databar-omni':
    case 'databar-limited':
      return { ...base, symbology, textSize: 'standard' };
    default:
      return { ...base, symbology };
  }
}
