/**
 * What Striotype can and can't make yet. Enabled formats come from the registry; this lists the
 * others, so the website, docs/barcode-coverage.md and the studio never disagree about support.
 */
import { FORMATS, SYMBOLOGIES } from './formats';

export type SupportStatus = 'supported' | 'experimental' | 'planned' | 'blocked';

export const STATUS_LABELS: Readonly<Record<SupportStatus, string>> = {
  supported: 'Supported and validated',
  experimental: 'Experimental',
  planned: 'Planned',
  blocked: 'Not supported',
};

export interface UnavailableFormat {
  name: string;
  status: Exclude<SupportStatus, 'supported'>;
  family: string;
  /** Why it isn't available yet, in plain words. */
  reason: string;
}

/** Formats that are not in the studio, and why. */
export const UNAVAILABLE: readonly UnavailableFormat[] = [
  {
    name: 'EAN-2 and EAN-5 add-ons',
    status: 'planned',
    family: 'Retail',
    reason: 'Needs drawing beside a main symbol, and an independent decoder to test against.',
  },
  {
    name: 'GS1 Composite (CC-A, CC-B, CC-C)',
    status: 'planned',
    family: 'GS1 DataBar and composite',
    reason: 'Two linked symbols with separator patterns. Needs its own geometry checks.',
  },
  {
    name: 'Code 11',
    status: 'planned',
    family: 'Industrial',
    reason: 'No independent decoder available for automated testing yet.',
  },
  {
    name: 'MSI Plessey and Plessey',
    status: 'planned',
    family: 'Industrial',
    reason: 'Several check-digit variants. Needs an independent decoder to test against.',
  },
  {
    name: 'Codablock F, Code 16K and Code 49',
    status: 'planned',
    family: 'Stacked',
    reason: 'No independent decoder available for automated testing yet.',
  },
  {
    name: 'Rectangular Micro QR (rMQR)',
    status: 'planned',
    family: '2D',
    reason: 'Waiting for independent decoder support to verify output.',
  },
  {
    name: 'Han Xin and DotCode',
    status: 'planned',
    family: '2D',
    reason: 'DotCode is drawn with dots, which needs new geometry. Both need decoder tests.',
  },
  {
    name: 'MaxiCode',
    status: 'blocked',
    family: '2D',
    reason:
      'Drawn with hexagons and a bullseye, which the current geometry can’t represent exactly. Carrier use also needs scheme rules.',
  },
  {
    name: 'Postal 4-state codes (such as RM4SCC, KIX, Intelligent Mail)',
    status: 'blocked',
    family: 'Postal',
    reason: 'Operator-specific. Striotype doesn’t make postal or carrier labels for operators.',
  },
  {
    name: 'Pharmacode, PZN, Code 32 and HIBC',
    status: 'blocked',
    family: 'Healthcare',
    reason: 'Regulated schemes. Needs verified documentation and conformance tests.',
  },
  {
    name: 'GS1 variable-measure numbers (prefixes 20–29)',
    status: 'blocked',
    family: 'Retail',
    reason: 'Rules differ between countries and retailers. Use the EAN-13 your retailer gives you.',
  },
  {
    name: 'Payment schemes (such as QR+, EPC QR, Swiss QR-bill)',
    status: 'blocked',
    family: 'Payments',
    reason:
      'Need scheme rules and permission. A plain QR code with a payment link from your provider works today.',
  },
  {
    name: 'UPU S10 item numbers',
    status: 'blocked',
    family: 'Postal',
    reason: 'Issued by postal operators. Striotype doesn’t make postal labels for operators.',
  },
];

/** Every enabled format, with its status. All enabled formats pass the decoder tests. */
export const SUPPORTED = SYMBOLOGIES.map((symbology) => ({
  symbology,
  name: FORMATS[symbology].name,
  status: 'supported' as const,
}));
