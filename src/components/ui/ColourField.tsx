import { useId } from 'react';
import { isValidHexColour } from '../../lib/barcode/validate';
import { FieldError } from './FieldError';

interface Props {
  label: string;
  value: string;
  disabled?: boolean;
  error?: string | undefined;
  onChange: (value: string) => void;
}

export function ColourField({ label, value, disabled = false, error, onChange }: Props) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <span className="colour-input" data-disabled={disabled || undefined}>
        <input
          type="color"
          aria-label={`${label} colour picker`}
          disabled={disabled}
          value={isValidHexColour(value) ? value.toLowerCase() : '#000000'}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
        <input
          id={id}
          type="text"
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="none"
          maxLength={7}
          disabled={disabled}
          value={value}
          aria-invalid={error !== undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            const text = event.target.value.trim();
            onChange(text === '' || text.startsWith('#') ? text : `#${text}`);
          }}
        />
      </span>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
