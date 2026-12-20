interface Props {
  id: string;
  unit: string;
  value: number;
  invalid?: boolean;
  describedBy?: string | undefined;
  /** Partly typed text, such as "0.", that is not yet the number the user means. */
  draft: string | null;
  onDraft: (draft: string | null) => void;
  onChange: (value: number) => void;
}

export function NumberInput({
  id,
  unit,
  value,
  invalid = false,
  describedBy,
  draft,
  onDraft,
  onChange,
}: Props) {
  return (
    <span className="unit-input">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        maxLength={8}
        value={draft ?? String(value)}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => {
          const text = event.target.value;
          onDraft(text);
          // A text field, because number fields show a decimal comma or point depending on the
          // browser's locale. Either is accepted here.
          const number = Number(text.replace(',', '.'));
          if (text.trim() !== '' && Number.isFinite(number)) onChange(number);
        }}
        onBlur={() => {
          onDraft(null);
        }}
      />
      <span aria-hidden="true">{unit}</span>
    </span>
  );
}
