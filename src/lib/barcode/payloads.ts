/**
 * Builders for common QR code content. Each returns the exact text to encode, which the user sees
 * and accepts before it replaces their data. Nothing here is a different barcode format: they are
 * all ordinary QR codes holding text that phones recognise.
 */
import { gs1CheckDigit } from './check-digit';
import { APPLICATION_IDENTIFIERS, type ElementString } from './gs1';

export type PayloadKind = 'url' | 'wifi' | 'contact' | 'phone' | 'sms' | 'email' | 'event';

export const PAYLOADS: readonly { id: PayloadKind; label: string }[] = [
  { id: 'url', label: 'Web address' },
  { id: 'wifi', label: 'Wi-Fi network' },
  { id: 'contact', label: 'Contact card' },
  { id: 'phone', label: 'Phone call' },
  { id: 'sms', label: 'Text message' },
  { id: 'email', label: 'Email' },
  { id: 'event', label: 'Calendar event' },
];

export type PayloadResult = { ok: true; data: string } | { ok: false; error: string };

export interface WifiFields {
  ssid: string;
  password: string;
  security: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}

export interface ContactFields {
  firstName: string;
  lastName: string;
  organisation: string;
  title: string;
  phone: string;
  email: string;
  website: string;
  address: string;
}

export interface EventFields {
  title: string;
  location: string;
  /** `YYYY-MM-DDTHH:MM`, as a datetime-local field gives it. */
  start: string;
  end: string;
}

const ok = (data: string): PayloadResult => ({ ok: true, data });
const fail = (error: string): PayloadResult => ({ ok: false, error });

export function webAddress(address: string): PayloadResult {
  try {
    const url = new URL(address);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return fail('Enter a web address starting with https://.');
    }
  } catch {
    return fail('Enter a full web address, such as https://example.co.za/menu.');
  }
  return ok(address);
}

/** The Wi-Fi network format that phone cameras recognise. Special characters are escaped. */
export function wifi({ ssid, password, security, hidden }: WifiFields): PayloadResult {
  if (ssid === '') return fail('Enter the network name.');
  if (security !== 'nopass' && password === '') return fail('Enter the password.');
  const escape = (value: string) => value.replace(/([\\;,:"])/g, '\\$1');
  const parts = [`T:${security}`, `S:${escape(ssid)}`];
  if (security !== 'nopass') parts.push(`P:${escape(password)}`);
  if (hidden) parts.push('H:true');
  return ok(`WIFI:${parts.join(';')};;`);
}

/** A vCard 3.0 contact. Lines end with CRLF, as the format requires. */
export function contact(fields: ContactFields): PayloadResult {
  const { firstName, lastName, organisation, title, phone, email, website, address } = fields;
  if (!firstName && !lastName && !organisation) return fail('Enter a name or an organisation.');
  const escape = (value: string) => value.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const name = [firstName, lastName].filter(Boolean).join(' ') || organisation;
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escape(lastName)};${escape(firstName)};;;`,
    `FN:${escape(name)}`,
    organisation && `ORG:${escape(organisation)}`,
    title && `TITLE:${escape(title)}`,
    phone && `TEL;TYPE=CELL:${escape(phone)}`,
    email && `EMAIL:${escape(email)}`,
    website && `URL:${escape(website)}`,
    address && `ADR;TYPE=WORK:;;${escape(address)};;;;`,
    'END:VCARD',
  ];
  return ok(lines.filter(Boolean).join('\r\n'));
}

/** International numbers work everywhere, so a leading + is kept and spaces are dropped. */
function phoneNumber(value: string): string | null {
  const compact = value.replace(/[\s()-]/g, '');
  return /^\+?\d{3,15}$/.test(compact) ? compact : null;
}

export function phone(number: string): PayloadResult {
  const compact = phoneNumber(number);
  if (!compact) return fail('Enter a phone number, such as +27 21 555 0100.');
  return ok(`tel:${compact}`);
}

export function sms(number: string, message: string): PayloadResult {
  const compact = phoneNumber(number);
  if (!compact) return fail('Enter a phone number, such as +27 82 555 0100.');
  return ok(message ? `SMSTO:${compact}:${message}` : `SMSTO:${compact}`);
}

export function email(address: string, subject: string, body: string): PayloadResult {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    return fail('Enter an email address, such as orders@example.co.za.');
  }
  const query = [
    subject && `subject=${encodeURIComponent(subject)}`,
    body && `body=${encodeURIComponent(body)}`,
  ].filter(Boolean);
  return ok(`mailto:${address}${query.length > 0 ? `?${query.join('&')}` : ''}`);
}

/** An iCalendar event in local time, with no time zone, so it shows at the time written. */
export function event({ title, location, start, end }: EventFields): PayloadResult {
  if (title === '') return fail('Enter a title for the event.');
  const stamp = (value: string) =>
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? `${value.replace(/[-:]/g, '')}00` : null;
  const from = stamp(start);
  const to = stamp(end);
  if (!from) return fail('Enter when the event starts.');
  if (end && (!to || to <= from)) return fail('The event must end after it starts.');
  const escape = (value: string) => value.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const lines = [
    'BEGIN:VEVENT',
    `SUMMARY:${escape(title)}`,
    location && `LOCATION:${escape(location)}`,
    `DTSTART:${from}`,
    to && `DTEND:${to}`,
    'END:VEVENT',
  ];
  return ok(lines.filter(Boolean).join('\r\n'));
}

/** Joins elements into a bracketed element string, in the order given. */
export function elementString(elements: readonly ElementString[]): string {
  return elements.map(({ ai, value }) => `(${ai})${value}`).join('');
}

/** The AIs offered in the builder, in the order logistics labels usually list them. */
export const BUILDER_AIS = APPLICATION_IDENTIFIERS.map(({ ai, title, decimals }) => ({
  // AIs with a decimal position are offered with none, such as 3100 for whole kilograms.
  ai: decimals === undefined ? ai : `${ai}0`,
  title,
}));

/** Builds a Digital Link URI from a domain and GS1 keys. */
export function digitalLink(
  domain: string,
  gtin: string,
  qualifiers: { variant: string; batch: string; serial: string },
): PayloadResult {
  let base: URL;
  try {
    base = new URL(domain.includes('://') ? domain : `https://${domain}`);
  } catch {
    return fail('Enter the web address of your site or resolver, such as https://example.co.za.');
  }
  if (!/^\d{8}$|^\d{12,14}$/.test(gtin)) {
    return fail('Enter the whole GTIN, including its check digit: 8, 12, 13 or 14 digits.');
  }
  // Digital Link always writes the GTIN as 14 digits, with zeros in front of a shorter one.
  const padded = gtin.padStart(14, '0');
  if (padded.at(-1) !== gs1CheckDigit(padded.slice(0, 13))) {
    return fail('The GTIN’s check digit is wrong. Check the number for a typing error.');
  }
  const path = [
    base.pathname.replace(/\/$/, ''),
    '01',
    padded,
    ...(qualifiers.variant ? ['22', encodeURIComponent(qualifiers.variant)] : []),
    ...(qualifiers.batch ? ['10', encodeURIComponent(qualifiers.batch)] : []),
    ...(qualifiers.serial ? ['21', encodeURIComponent(qualifiers.serial)] : []),
  ].join('/');
  return ok(`${base.origin}${path}`);
}
