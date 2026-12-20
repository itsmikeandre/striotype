import { useId } from 'react';

interface Props {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, hint, checked, onChange }: Props) {
  const id = useId();
  return (
    <div>
      <label className="flex min-h-8 cursor-pointer items-center justify-between gap-3">
        <span className="field-label">{label}</span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={checked}
          aria-describedby={hint ? id : undefined}
          onChange={(event) => {
            onChange(event.target.checked);
          }}
        />
      </label>
      {hint && (
        <p id={id} className="field-hint">
          {hint}
        </p>
      )}
    </div>
  );
}
