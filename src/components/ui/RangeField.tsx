import { useId, useState } from 'react';
import { FieldError } from './FieldError';
import { NumberInput } from './NumberInput';

interface Props {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  hint?: string | undefined;
  error?: string | undefined;
  onChange: (value: number) => void;
}

/** A slider paired with a number field, for coarse and exact adjustment of one value. */
export function RangeField({ label, unit, value, min, max, step, hint, error, onChange }: Props) {
  const id = useId();
  // Holds partly typed text, such as "0.", that is not yet the number the user means.
  const [draft, setDraft] = useState<string | null>(null);
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="field-label">
          {label}
        </label>
        <NumberInput
          id={id}
          unit={unit}
          value={value}
          invalid={error !== undefined}
          describedBy={described || undefined}
          draft={draft}
          onDraft={setDraft}
          onChange={onChange}
        />
      </div>
      <input
        type="range"
        className="slider"
        aria-label={`${label} slider`}
        aria-valuetext={`${String(value)} ${unit}`}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          setDraft(null);
          onChange(event.target.valueAsNumber);
        }}
      />
      {hint && (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
