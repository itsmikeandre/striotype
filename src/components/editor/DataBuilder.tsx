import { useId, useState, type ReactNode } from 'react';
import { FORMATS } from '../../lib/barcode/formats';
import { findAi, parseElementString, type ElementString } from '../../lib/barcode/gs1';
import {
  BUILDER_AIS,
  contact,
  digitalLink,
  elementString,
  email,
  event,
  PAYLOADS,
  phone,
  sms,
  webAddress,
  wifi,
  type PayloadKind,
  type PayloadResult,
} from '../../lib/barcode/payloads';
import type { BarcodeDocument } from '../../lib/barcode/types';
import { FieldError } from '../ui/FieldError';
import { BinIcon, ChevronIcon } from '../ui/Icons';

interface Props {
  document: BarcodeDocument;
  /** Replaces the barcode data. Only ever called when the user presses the button. */
  onUse: (data: string) => void;
}

/**
 * Helps write structured data: GS1 element strings, Digital Links and common QR content. The
 * result is shown in full and used only when the user chooses, so nothing is changed behind
 * their back.
 */
export function DataBuilder({ document, onUse }: Props) {
  const rule = FORMATS[document.symbology].data;
  if (rule.type === 'gs1') {
    return (
      <Builder title="Build GS1 data">
        <Gs1Builder data={document.data} maxCharacters={rule.maxCharacters} onUse={onUse} />
      </Builder>
    );
  }
  if (rule.type === 'digital-link') {
    return (
      <Builder title="Build a Digital Link">
        <LinkBuilder onUse={onUse} />
      </Builder>
    );
  }
  if (document.symbology === 'qrcode') {
    return (
      <Builder title="Build QR content">
        <QrBuilder onUse={onUse} />
      </Builder>
    );
  }
  return null;
}

function Builder({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="builder">
      <summary>
        {title}
        <ChevronIcon className="advanced-chevron" />
      </summary>
      <div className="builder-body">{children}</div>
    </details>
  );
}

function Result({
  result,
  onUse,
}: {
  result: PayloadResult | null;
  onUse: (data: string) => void;
}) {
  if (!result) return null;
  return (
    <div className="builder-result" aria-live="polite">
      {result.ok ? (
        <>
          <p className="field-hint">The barcode will hold exactly:</p>
          <pre className="builder-preview">{result.data}</pre>
          <button
            type="button"
            className="button"
            onClick={() => {
              onUse(result.data);
            }}
          >
            Use this data
          </button>
        </>
      ) : (
        <FieldError id="builder-error" message={result.error} />
      )}
    </div>
  );
}

function Gs1Builder({
  data,
  maxCharacters,
  onUse,
}: {
  data: string;
  maxCharacters: number;
  onUse: (data: string) => void;
}) {
  const [rows, setRows] = useState<ElementString[]>(() => {
    const parsed = parseElementString(data, Infinity);
    return parsed.ok ? parsed.elements : [{ ai: '01', value: '' }];
  });
  const built = elementString(rows);
  const parsed = parseElementString(built, maxCharacters);
  const result: PayloadResult = parsed.ok
    ? { ok: true, data: built }
    : { ok: false, error: parsed.error.message };
  const update = (index: number, next: Partial<ElementString>) => {
    setRows((current) => current.map((row, at) => (at === index ? { ...row, ...next } : row)));
  };

  return (
    <>
      <p className="field-hint">
        Each Application Identifier (AI) says what its value means. Striotype checks lengths, check
        digits and dates for the AIs listed here.
      </p>
      <ol className="ai-rows">
        {rows.map((row, index) => {
          const definition = findAi(row.ai);
          return (
            <li key={index} className="ai-row">
              <label className="sr-only" htmlFor={`ai-${String(index)}`}>
                Application Identifier {index + 1}
              </label>
              <span className="select select-full">
                <select
                  id={`ai-${String(index)}`}
                  value={row.ai}
                  onChange={(changed) => {
                    update(index, { ai: changed.target.value });
                  }}
                >
                  {BUILDER_AIS.map(({ ai, title }) => (
                    <option key={ai} value={ai}>
                      ({ai}) {title}
                    </option>
                  ))}
                  {!BUILDER_AIS.some(({ ai }) => ai === row.ai) && (
                    <option value={row.ai}>
                      ({row.ai}) {definition?.title ?? 'Not supported'}
                    </option>
                  )}
                </select>
                <ChevronIcon />
              </span>
              <input
                className="field-input font-mono"
                aria-label={`Value for AI (${row.ai})`}
                value={row.value}
                placeholder={definition?.example}
                inputMode={definition?.type === 'numeric' ? 'numeric' : 'text'}
                autoComplete="off"
                spellCheck={false}
                onChange={(changed) => {
                  update(index, { value: changed.target.value });
                }}
              />
              <button
                type="button"
                className="icon-button"
                aria-label={`Remove AI (${row.ai})`}
                disabled={rows.length === 1}
                onClick={() => {
                  setRows((current) => current.filter((_, at) => at !== index));
                }}
              >
                <BinIcon />
              </button>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="text-button"
        onClick={() => {
          setRows((current) => [...current, { ai: '10', value: '' }]);
        }}
      >
        Add an AI
      </button>
      <Result result={result} onUse={onUse} />
    </>
  );
}

function LinkBuilder({ onUse }: { onUse: (data: string) => void }) {
  const [fields, setFields] = useState({
    domain: '',
    gtin: '',
    variant: '',
    batch: '',
    serial: '',
  });
  const set = (key: keyof typeof fields) => (value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
  };
  const started = fields.domain !== '' || fields.gtin !== '';
  return (
    <>
      <p className="field-hint">
        Use a web address you control, or a resolver you are entitled to use. Striotype
        doesn&rsquo;t host or redirect links.
      </p>
      <TextInput
        label="Web address"
        value={fields.domain}
        placeholder="https://example.co.za"
        onChange={set('domain')}
      />
      <TextInput
        label="GTIN"
        value={fields.gtin}
        placeholder="09521234543213"
        numeric
        onChange={set('gtin')}
      />
      <div className="builder-grid">
        <TextInput label="Variant (22)" value={fields.variant} onChange={set('variant')} />
        <TextInput label="Batch or lot (10)" value={fields.batch} onChange={set('batch')} />
        <TextInput label="Serial (21)" value={fields.serial} onChange={set('serial')} />
      </div>
      <Result
        result={started ? digitalLink(fields.domain, fields.gtin, fields) : null}
        onUse={onUse}
      />
    </>
  );
}

function QrBuilder({ onUse }: { onUse: (data: string) => void }) {
  const id = useId();
  const [kind, setKind] = useState<PayloadKind>('url');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [security, setSecurity] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [hidden, setHidden] = useState(false);
  const field = (key: string) => fields[key] ?? '';
  const input = (key: string, label: string, placeholder?: string, type?: string) => (
    <TextInput
      label={label}
      value={field(key)}
      {...(placeholder !== undefined && { placeholder })}
      {...(type !== undefined && { type })}
      onChange={(value) => {
        setFields((current) => ({ ...current, [key]: value }));
      }}
    />
  );
  const started = Object.values(fields).some(Boolean);

  const result = ((): PayloadResult => {
    switch (kind) {
      case 'url':
        return webAddress(field('url'));
      case 'wifi':
        return wifi({ ssid: field('ssid'), password: field('password'), security, hidden });
      case 'contact':
        return contact({
          firstName: field('firstName'),
          lastName: field('lastName'),
          organisation: field('organisation'),
          title: field('title'),
          phone: field('phone'),
          email: field('email'),
          website: field('website'),
          address: field('address'),
        });
      case 'phone':
        return phone(field('phone'));
      case 'sms':
        return sms(field('phone'), field('message'));
      case 'email':
        return email(field('email'), field('subject'), field('body'));
      case 'event':
        return event({
          title: field('title'),
          location: field('location'),
          start: field('start'),
          end: field('end'),
        });
    }
  })();

  return (
    <>
      <div>
        <label htmlFor={id} className="field-label">
          Content
        </label>
        <span className="select select-full">
          <select
            id={id}
            value={kind}
            onChange={(changed) => {
              setKind(changed.target.value as PayloadKind);
            }}
          >
            {PAYLOADS.map(({ id: value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <ChevronIcon />
        </span>
      </div>
      {kind === 'url' && input('url', 'Web address', 'https://example.co.za/menu', 'url')}
      {kind === 'wifi' && (
        <>
          {input('ssid', 'Network name')}
          {security !== 'nopass' && input('password', 'Password')}
          <div>
            <label htmlFor={`${id}-security`} className="field-label">
              Security
            </label>
            <span className="select select-full">
              <select
                id={`${id}-security`}
                value={security}
                onChange={(changed) => {
                  setSecurity(changed.target.value as typeof security);
                }}
              >
                <option value="WPA">WPA, WPA2 or WPA3</option>
                <option value="WEP">WEP</option>
                <option value="nopass">None</option>
              </select>
              <ChevronIcon />
            </span>
          </div>
          <label className="check-row">
            <input
              type="checkbox"
              checked={hidden}
              onChange={(changed) => {
                setHidden(changed.target.checked);
              }}
            />
            Hidden network
          </label>
          <p className="field-hint">
            Anyone who scans this code can read the password. Use a guest network.
          </p>
        </>
      )}
      {kind === 'contact' && (
        <div className="builder-grid">
          {input('firstName', 'First name')}
          {input('lastName', 'Last name')}
          {input('organisation', 'Organisation')}
          {input('title', 'Job title')}
          {input('phone', 'Phone', '+27 21 555 0100', 'tel')}
          {input('email', 'Email', 'orders@example.co.za', 'email')}
          {input('website', 'Website', 'https://example.co.za', 'url')}
          {input('address', 'Address')}
        </div>
      )}
      {kind === 'phone' && input('phone', 'Phone number', '+27 21 555 0100', 'tel')}
      {kind === 'sms' && (
        <>
          {input('phone', 'Phone number', '+27 82 555 0100', 'tel')}
          {input('message', 'Message')}
        </>
      )}
      {kind === 'email' && (
        <>
          {input('email', 'Email address', 'orders@example.co.za', 'email')}
          {input('subject', 'Subject')}
          {input('body', 'Message')}
        </>
      )}
      {kind === 'event' && (
        <>
          {input('title', 'Title')}
          {input('location', 'Location')}
          <div className="builder-grid">
            {input('start', 'Starts', undefined, 'datetime-local')}
            {input('end', 'Ends', undefined, 'datetime-local')}
          </div>
        </>
      )}
      <p className="field-hint">
        Phones decide what to do with each kind of content, and some camera apps support more kinds
        than others.
      </p>
      <Result result={started ? result : null} onUse={onUse} />
    </>
  );
}

function TextInput({
  label,
  value,
  placeholder,
  type = 'text',
  numeric = false,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  type?: string;
  numeric?: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        className="field-input"
        type={type}
        value={value}
        placeholder={placeholder}
        inputMode={numeric ? 'numeric' : undefined}
        autoComplete="off"
        spellCheck={false}
        onChange={(changed) => {
          onChange(changed.target.value);
        }}
      />
    </div>
  );
}
