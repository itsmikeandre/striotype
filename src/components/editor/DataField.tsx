import { FORMATS } from '../../lib/barcode/formats';
import type {
  BarcodeDocument,
  BarcodeIssue,
  RenderedBarcode,
  Result,
} from '../../lib/barcode/types';
import { FieldError } from '../ui/FieldError';

interface Props {
  document: BarcodeDocument;
  result: Result<RenderedBarcode>;
  onChange: (data: string) => void;
}

export function DataField({ document, result, onChange }: Props) {
  const format = FORMATS[document.symbology];
  const issue: BarcodeIssue | null =
    !result.ok && result.error.field === 'data' ? result.error : null;
  // An empty field is a starting point, not a mistake.
  const error = issue && issue.code !== 'empty' ? issue : null;

  const shared = {
    id: 'barcode-data',
    className: 'data-input',
    value: document.data,
    inputMode: format.inputMode,
    placeholder: format.example,
    autoComplete: 'off',
    autoCorrect: 'off',
    autoCapitalize: 'none',
    spellCheck: false,
    'aria-invalid': error !== null,
    'aria-describedby': 'barcode-data-note',
  } as const;

  return (
    <div className="data-field">
      <label htmlFor="barcode-data" className="field-label">
        Barcode data
      </label>
      {format.data.type === 'text' ? (
        <textarea
          {...shared}
          rows={3}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
      ) : (
        <input
          {...shared}
          type="text"
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
      )}
      <div id="barcode-data-note" className="data-note" aria-live="polite">
        {error ? (
          <div className="flex flex-wrap items-start gap-x-3 gap-y-1 [&>p]:mt-0">
            <FieldError id="barcode-data-error" message={error.message} />
            {error.suggestion && (
              <button
                type="button"
                className="text-button min-h-0"
                onClick={() => {
                  if (error.suggestion) onChange(error.suggestion.data);
                }}
              >
                {error.suggestion.label}
              </button>
            )}
          </div>
        ) : (
          <p>{result.ok ? describeEncoded(result.value, format.accepts) : format.accepts}</p>
        )}
      </div>
    </div>
  );
}

function describeEncoded(
  { addedCheckDigit, encodedValue, document }: RenderedBarcode,
  accepts: string,
) {
  if (addedCheckDigit === null) return accepts;
  const name = document.symbology === 'code39' ? 'Check character' : 'Check digit';
  return (
    <>
      {name} <strong className="text-ink">{addedCheckDigit}</strong> added. The barcode reads{' '}
      <strong className="text-ink">{encodedValue}</strong>.
    </>
  );
}
