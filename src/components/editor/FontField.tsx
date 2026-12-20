import { useId, useState } from 'react';
import { addFont, BUILT_IN_FONTS, MAX_FONT_BYTES, type TextFont } from '../../lib/barcode/fonts';
import { FieldError } from '../ui/FieldError';
import { ChevronIcon } from '../ui/Icons';

interface Props {
  value: string;
  /** Fonts from the user's files. They last until the page is closed. */
  added: readonly TextFont[];
  error?: string | undefined;
  onAdd: (font: TextFont) => void;
  onChange: (id: string) => void;
}

export function FontField({ value, added, error, onAdd, onChange }: Props) {
  const id = useId();
  const [problem, setProblem] = useState<string>();
  const open = async (file: File) => {
    setProblem(undefined);
    let result: ReturnType<typeof addFont>;
    try {
      // Reads one byte past the limit at most, which is enough to refuse an oversized file.
      const data = await file.slice(0, MAX_FONT_BYTES + 1).arrayBuffer();
      result = addFont(file.name, new Uint8Array(data));
    } catch {
      result = { ok: false, error: "This file couldn't be opened." };
    }
    if (result.ok) {
      onAdd(result.value);
      onChange(result.value.id);
    } else setProblem(result.error);
  };

  return (
    <div>
      <label htmlFor={id} className="field-label">
        Font
      </label>
      <span className="select select-full">
        <select
          id={id}
          value={value}
          aria-describedby={`${id}-error ${id}-hint`}
          onChange={(event) => {
            setProblem(undefined);
            onChange(event.target.value);
          }}
        >
          {BUILT_IN_FONTS.map((font) => (
            <option key={font.id} value={font.id}>
              {font.name}
            </option>
          ))}
          {added.length > 0 && (
            <optgroup label="Your fonts">
              {added.map((font) => (
                <option key={font.id} value={font.id}>
                  {font.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <ChevronIcon />
      </span>
      <div role="status">
        <FieldError id={`${id}-error`} message={problem ?? error} />
      </div>
      <label className="text-button file-button">
        <input
          type="file"
          className="sr-only"
          accept=".ttf,.otf,font/ttf,font/otf"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void open(file);
            // Lets the same file be chosen again after a problem.
            event.target.value = '';
          }}
        />
        Use your own font
      </label>
      <p id={`${id}-hint`} className="field-hint">
        TTF or OTF. It stays on this device, until you close the page.
      </p>
    </div>
  );
}
