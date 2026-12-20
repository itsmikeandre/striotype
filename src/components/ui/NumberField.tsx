import { useId, useState } from 'react';
import { roundTo, type Range } from '../../lib/barcode/formats';
import { FieldError } from './FieldError';
import { NumberInput } from './NumberInput';

interface Props extends Range {
  label: string;
  unit: string;
  value: number;
  onChange: (value: number) => void;
}

/** A compact number setting. Values outside the range are explained and not applied. */
export function NumberField({ label, unit, value, min, max, onChange }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const typed = draft === null || draft.trim() === '' ? value : Number(draft.replace(',', '.'));
  const invalid = draft !== null && !(typed >= min && typed <= max);

  return (
    <div className="number-field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <NumberInput
        id={id}
        unit={unit}
        value={roundTo(value, 2)}
        invalid={invalid}
        describedBy={invalid ? `${id}-error` : undefined}
        draft={draft}
        onDraft={setDraft}
        onChange={(next) => {
          if (next >= min && next <= max) onChange(next);
        }}
      />
      <FieldError
        id={`${id}-error`}
        message={invalid ? `Use ${String(min)} to ${String(max)}.` : undefined}
      />
    </div>
  );
}
