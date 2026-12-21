import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { count } from '../../lib/batch/count';
import {
  columnName,
  CSV_LIMITS,
  DELIMITERS,
  detectDelimiter,
  parseTable,
  type Delimiter,
  type Table,
} from '../../lib/batch/csv';
import {
  DEFAULT_SHEET,
  planPages,
  splitIntoParts,
  type PagePlan,
  type PrintLayout,
  type PrintPart,
  type SheetSettings,
} from '../../lib/batch/layout';
import {
  BATCH_LIMITS,
  designProblems,
  fieldsOf,
  labelRows,
  suggestMapping,
  summarise,
  type Mapping,
  type RowCheck,
} from '../../lib/batch/records';
import { checkRows, drawPages, type Progress } from '../../lib/batch/run';
import { num } from '../../lib/barcode/render';
import { svgBlob } from '../../lib/design/export';
import type { Design } from '../../lib/design/types';
import { FieldError } from '../ui/FieldError';
import { ChevronIcon, ErrorIcon, WarningIcon } from '../ui/Icons';
import { SegmentedControl } from '../ui/SegmentedControl';

type Source = 'copies' | 'table';

const SOURCES = [
  { value: 'copies', label: 'Copies of this design' },
  { value: 'table', label: 'Data from a table' },
] as const satisfies { value: Source; label: string }[];

const LAYOUTS = [
  { value: 'sheet', label: 'A4 sheets' },
  { value: 'roll', label: 'Label roll' },
] as const satisfies { value: PrintLayout['kind']; label: string }[];

type Checked =
  | { state: 'idle' }
  | { state: 'running'; progress: Progress }
  | { state: 'done'; checks: RowCheck[] }
  | { state: 'failed'; error: string };

interface Printing {
  pages: string[];
  size: { width: number; height: number };
}

/**
 * Prints many labels from one design: copies of it, or one label for each row of a table. The
 * design itself is never changed; each label is a copy drawn by the same renderer.
 */
export function BatchPrint({ design, onClose }: { design: Design; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [source, setSource] = useState<Source>('copies');
  const [copies, setCopies] = useState('24');
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [delimiter, setDelimiter] = useState<Delimiter | null>(null);
  const [mapping, setMapping] = useState<Mapping>({ columns: {}, quantity: null });
  const [checked, setChecked] = useState<Checked>({ state: 'idle' });
  const [excludeInvalid, setExcludeInvalid] = useState(false);
  const [layoutKind, setLayoutKind] = useState<PrintLayout['kind']>('sheet');
  const [sheet, setSheet] = useState<SheetSettings>(DEFAULT_SHEET);
  const [drawing, setDrawing] = useState<Progress | null>(null);
  const [printing, setPrinting] = useState<Printing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancel = useRef<AbortController | null>(null);
  const printed = useCallback(() => {
    setPrinting(null);
  }, []);

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => {
      cancel.current?.abort();
      node?.close();
    };
  }, []);

  const fields = useMemo(() => fieldsOf(design), [design]);
  const detected = useMemo(() => (text ? detectDelimiter(text) : null), [text]);
  const activeDelimiter = delimiter ?? detected?.delimiter ?? ',';
  const parsed = useMemo(
    () => (source === 'table' && text ? parseTable(text, activeDelimiter) : null),
    [source, text, activeDelimiter],
  );
  const table: Table | null = parsed?.ok ? parsed.value : null;

  // Any change to the data or mapping makes earlier checks out of date.
  const resetChecks = () => {
    cancel.current?.abort();
    setChecked({ state: 'idle' });
    setExcludeInvalid(false);
  };

  const loadText = (next: string, name: string | null) => {
    setText(next);
    setFileName(name);
    setDelimiter(null);
    resetChecks();
    const nextTable = next ? parseTable(next, detectDelimiter(next).delimiter) : null;
    setMapping(
      nextTable?.ok ? suggestMapping(design, nextTable.value) : { columns: {}, quantity: null },
    );
  };

  const readFile = async (file: File) => {
    if (file.size > CSV_LIMITS.maxBytes) {
      setError(
        `This file is larger than ${String(CSV_LIMITS.maxBytes / 1_000_000)} MB. Split it into smaller files.`,
      );
      return;
    }
    setError(null);
    loadText(await file.text(), file.name);
  };

  const mappedColumns = Object.keys(mapping.columns).length;
  const unmappedDesign = designProblems(
    design,
    source === 'table' ? mapping : { columns: {}, quantity: null },
  );

  const runChecks = async () => {
    if (!table) return;
    cancel.current?.abort();
    const controller = new AbortController();
    cancel.current = controller;
    setChecked({ state: 'running', progress: { done: 0, total: table.rows.length } });
    try {
      const checks = await checkRows(design, table, mapping, {
        signal: controller.signal,
        onProgress: (progress) => {
          setChecked({ state: 'running', progress });
        },
      });
      setChecked({ state: 'done', checks });
    } catch (caught) {
      if (controller.signal.aborted) setChecked({ state: 'idle' });
      else setChecked({ state: 'failed', error: String(caught) });
    }
  };

  // The labels to print, in order, or why there are none yet.
  const copyLimit = BATCH_LIMITS.maxLabels;
  const labels = ((): { rows: (number | null)[] } | { error: string } | null => {
    if (unmappedDesign.length > 0) return { error: unmappedDesign[0] ?? '' };
    if (source === 'copies') {
      const wanted = /^\d+$/.test(copies.trim()) ? Number(copies.trim()) : 0;
      if (wanted < 1 || wanted > copyLimit) {
        return { error: `Enter a number of copies from 1 to ${count(copyLimit)}.` };
      }
      return { rows: Array<null>(wanted).fill(null) };
    }
    if (checked.state !== 'done') return null;
    const rows = labelRows(checked.checks, excludeInvalid);
    if (rows === null) return { error: 'Fix the rows listed, or choose to leave them out.' };
    if (rows.length === 0) return { error: 'No rows can be printed.' };
    if (rows.length > BATCH_LIMITS.maxLabels) {
      return {
        error: `This batch makes ${count(rows.length)} labels. Print up to ${count(BATCH_LIMITS.maxLabels)} at a time by splitting the table.`,
      };
    }
    return { rows };
  })();

  const layout: PrintLayout =
    layoutKind === 'roll' ? { kind: 'roll' } : { kind: 'sheet', ...sheet };
  const plan = planPages({ width: design.width, height: design.height }, layout);
  const ready =
    labels && 'rows' in labels && plan.ok ? { rows: labels.rows, plan: plan.value } : null;
  const parts = ready ? splitIntoParts(ready.rows.length, ready.plan.perPage) : [];

  const print = async (part: PrintPart) => {
    if (!ready) return;
    cancel.current?.abort();
    const controller = new AbortController();
    cancel.current = controller;
    setError(null);
    setDrawing({ done: 0, total: part.lastLabel - part.firstLabel + 1 });
    try {
      const pages = await drawPages(design, table, mapping, ready.rows, ready.plan, part, {
        signal: controller.signal,
        onProgress: setDrawing,
      });
      setPrinting({ pages, size: ready.plan.page });
    } catch (caught) {
      if (!controller.signal.aborted) setError(`The pages couldn’t be prepared: ${String(caught)}`);
    } finally {
      setDrawing(null);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="batch-dialog"
      aria-labelledby="batch-title"
      onClose={onClose}
      onCancel={(event) => {
        // Escape cancels work in progress first.
        if (drawing || checked.state === 'running') {
          event.preventDefault();
          cancel.current?.abort();
        }
      }}
    >
      <header className="batch-header">
        <h2 id="batch-title">Batch print</h2>
        <button
          type="button"
          className="button"
          onClick={() => {
            dialog.current?.close();
          }}
        >
          Close
        </button>
      </header>

      <div className="batch-body">
        <Section title="Labels">
          <SegmentedControl
            legend="Print"
            options={SOURCES}
            value={source}
            onChange={(next) => {
              setSource(next);
              resetChecks();
            }}
          />
          {source === 'copies' ? (
            <div className="batch-copies">
              <label htmlFor="batch-copies" className="field-label">
                Number of copies
              </label>
              <input
                id="batch-copies"
                className="field-input"
                inputMode="numeric"
                value={copies}
                aria-invalid={labels !== null && 'error' in labels}
                onChange={(event) => {
                  setCopies(event.target.value);
                }}
              />
            </div>
          ) : (
            <TableSource
              text={text}
              fileName={fileName}
              parsedError={parsed && !parsed.ok ? parsed.error : null}
              table={table}
              delimiter={activeDelimiter}
              ambiguous={delimiter === null && Boolean(detected?.ambiguous)}
              onFile={(file) => {
                void readFile(file);
              }}
              onText={(next) => {
                loadText(next, null);
              }}
              onDelimiter={(next) => {
                setDelimiter(next);
                resetChecks();
              }}
            />
          )}
          {error && <FieldError id="batch-file-error" message={error} />}
        </Section>

        {source === 'table' && table && (
          <Section title="Match columns">
            {fields.length === 0 ? (
              <p className="field-hint">
                This design has no barcode or text to fill. Add one, or print copies instead.
              </p>
            ) : (
              <div className="batch-mapping">
                {fields.map((field) => (
                  <ColumnSelect
                    key={field.elementId}
                    label={field.label}
                    table={table}
                    value={mapping.columns[field.elementId] ?? null}
                    empty="Keep as designed"
                    onChange={(column) => {
                      const columns = Object.fromEntries(
                        Object.entries(mapping.columns).filter(([id]) => id !== field.elementId),
                      );
                      if (column !== null) columns[field.elementId] = column;
                      setMapping({ ...mapping, columns });
                      resetChecks();
                    }}
                  />
                ))}
                <ColumnSelect
                  label="Quantity"
                  table={table}
                  value={mapping.quantity}
                  empty="One of each row"
                  onChange={(quantity) => {
                    setMapping({ ...mapping, quantity });
                    resetChecks();
                  }}
                />
              </div>
            )}
            <p className="field-hint">
              Values are used exactly as written, including leading zeros and spaces. Items left
              unmatched print as designed.
            </p>
            <div className="batch-actions">
              <button
                type="button"
                className="button button-primary"
                disabled={mappedColumns === 0 || checked.state === 'running'}
                onClick={() => {
                  void runChecks();
                }}
              >
                Check {count(table.rows.length)} {table.rows.length === 1 ? 'row' : 'rows'}
              </button>
              {checked.state === 'running' && (
                <>
                  <progress
                    value={checked.progress.done}
                    max={checked.progress.total}
                    aria-label="Rows checked"
                  />
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => cancel.current?.abort()}
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
            {checked.state === 'failed' && (
              <FieldError id="batch-check-error" message={checked.error} />
            )}
            {checked.state === 'done' && (
              <CheckResults
                checks={checked.checks}
                excludeInvalid={excludeInvalid}
                onExclude={setExcludeInvalid}
              />
            )}
          </Section>
        )}

        <Section title="Layout">
          <SegmentedControl
            legend="Print on"
            options={LAYOUTS}
            value={layoutKind}
            onChange={setLayoutKind}
          />
          {layoutKind === 'sheet' ? (
            <SheetFields sheet={sheet} onChange={setSheet} />
          ) : (
            <p className="field-hint">
              Each page is one {num(design.width)} × {num(design.height)} mm label. Choose the same
              label size in your printer&rsquo;s settings.
            </p>
          )}
          {plan.ok ? (
            <>
              {layoutKind === 'sheet' && (
                <p className="field-hint">
                  {plan.value.columns} × {plan.value.rows} = {plan.value.perPage} labels of{' '}
                  {num(design.width)} × {num(design.height)} mm on each page.
                </p>
              )}
              {plan.value.warnings.map((warning) => (
                <p key={warning} className="batch-warning">
                  <WarningIcon />
                  {warning}
                </p>
              ))}
            </>
          ) : (
            <FieldError id="batch-layout-error" message={plan.error} />
          )}
        </Section>

        <Section title="Print">
          {labels && 'error' in labels && (
            <FieldError id="batch-labels-error" message={labels.error} />
          )}
          {labels === null && (
            <p className="field-hint">Check the rows to see how many labels will print.</p>
          )}
          {ready && (
            <>
              <p className="batch-total">
                {count(ready.rows.length)} {ready.rows.length === 1 ? 'label' : 'labels'} on{' '}
                {count(Math.ceil(ready.rows.length / ready.plan.perPage))}{' '}
                {Math.ceil(ready.rows.length / ready.plan.perPage) === 1 ? 'page' : 'pages'}
              </p>
              <PagePreview
                design={design}
                table={table}
                mapping={mapping}
                rows={ready.rows}
                plan={ready.plan}
              />
              <p className="field-hint">
                In the print dialog, choose A4 or your label size, set the scale to 100% or
                &ldquo;actual size&rdquo;, and turn off headers and footers. Print one page first
                and measure it before printing the rest.
              </p>
              <div className="batch-parts">
                <button
                  type="button"
                  className="button"
                  disabled={drawing !== null}
                  onClick={() => {
                    void print({
                      firstLabel: 0,
                      lastLabel: Math.min(ready.rows.length, ready.plan.perPage) - 1,
                      firstPage: 0,
                      pages: 1,
                    });
                  }}
                >
                  Print first page only
                </button>
                {parts.map((part, index) => (
                  <button
                    key={part.firstPage}
                    type="button"
                    className="button button-primary"
                    disabled={drawing !== null}
                    onClick={() => {
                      void print(part);
                    }}
                  >
                    {parts.length === 1
                      ? 'Print all'
                      : `Print part ${String(index + 1)}: pages ${String(part.firstPage + 1)}–${String(part.firstPage + part.pages)}`}
                  </button>
                ))}
              </div>
              {parts.length > 1 && (
                <p className="field-hint">
                  Large batches print in parts of whole pages so your browser stays responsive.
                  Print each part in turn.
                </p>
              )}
              {drawing && (
                <div className="batch-actions">
                  <progress value={drawing.done} max={drawing.total} aria-label="Labels prepared" />
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => cancel.current?.abort()}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </>
          )}
        </Section>
      </div>

      {printing && <BatchSheets printing={printing} onDone={printed} />}
    </dialog>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="batch-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function TableSource({
  text,
  fileName,
  parsedError,
  table,
  delimiter,
  ambiguous,
  onFile,
  onText,
  onDelimiter,
}: {
  text: string;
  fileName: string | null;
  parsedError: string | null;
  table: Table | null;
  delimiter: Delimiter;
  ambiguous: boolean;
  onFile: (file: File) => void;
  onText: (text: string) => void;
  onDelimiter: (delimiter: Delimiter) => void;
}) {
  const [pasting, setPasting] = useState(false);
  return (
    <div className="batch-source">
      <div className="batch-actions">
        <label className="button file-picker">
          Choose a CSV file
          <input
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onFile(file);
              event.target.value = '';
            }}
          />
        </label>
        <button
          type="button"
          className="text-button"
          aria-expanded={pasting}
          onClick={() => {
            setPasting(!pasting);
          }}
        >
          Paste data instead
        </button>
        <a className="text-button" href="/examples/striotype-batch-example.csv" download>
          Download an example CSV
        </a>
      </div>
      {fileName && <p className="field-hint">Reading {fileName}. It stays on this device.</p>}
      {pasting && (
        <div>
          <label htmlFor="batch-paste" className="field-label">
            Paste rows, with column names in the first row
          </label>
          <textarea
            id="batch-paste"
            className="text-area font-mono"
            rows={5}
            spellCheck={false}
            value={fileName ? '' : text}
            placeholder={'Barcode,Product,Quantity\n9520001000010,Rooibos tea,2'}
            onChange={(event) => {
              onText(event.target.value);
            }}
          />
        </div>
      )}
      {text && (
        <div className="batch-delimiter">
          <label htmlFor="batch-delimiter" className="field-label">
            Values separated by
          </label>
          <span className="select select-full">
            <select
              id="batch-delimiter"
              value={delimiter}
              onChange={(event) => {
                onDelimiter(event.target.value as Delimiter);
              }}
            >
              {DELIMITERS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronIcon />
          </span>
          {ambiguous && (
            <p className="field-hint">More than one separator fits this data. Check the choice.</p>
          )}
        </div>
      )}
      {parsedError && <FieldError id="batch-parse-error" message={parsedError} />}
      {table && (
        <p className="field-hint">
          {count(table.rows.length)} {table.rows.length === 1 ? 'row' : 'rows'} and{' '}
          {table.headers.length} columns:{' '}
          {table.headers.map((_, column) => columnName(table, column)).join(', ')}.
        </p>
      )}
    </div>
  );
}

function ColumnSelect({
  label,
  table,
  value,
  empty,
  onChange,
}: {
  label: string;
  table: Table;
  value: number | null;
  empty: string;
  onChange: (column: number | null) => void;
}) {
  const id = `map-${label.replace(/\W+/g, '-')}`;
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <span className="select select-full">
        <select
          id={id}
          value={value === null ? '' : String(value)}
          onChange={(event) => {
            onChange(event.target.value === '' ? null : Number(event.target.value));
          }}
        >
          <option value="">{empty}</option>
          {table.headers.map((_, column) => (
            <option key={column} value={column}>
              {columnName(table, column)}
            </option>
          ))}
        </select>
        <ChevronIcon />
      </span>
    </div>
  );
}

function CheckResults({
  checks,
  excludeInvalid,
  onExclude,
}: {
  checks: readonly RowCheck[];
  excludeInvalid: boolean;
  onExclude: (exclude: boolean) => void;
}) {
  const summary = summarise(checks);
  const invalid = checks.filter((check) => check.problems.length > 0);
  const repeated = checks.filter((check) => check.repeats !== null);
  const warned = checks.filter((check) => check.warnings.length > 0);
  return (
    <div className="batch-results" role="status">
      <p className="batch-total">
        {count(summary.validRows)} of {count(summary.rows)} rows can print, making{' '}
        {count(summary.labels)} {summary.labels === 1 ? 'label' : 'labels'}.
      </p>
      {invalid.length > 0 && (
        <>
          <p className="batch-problem">
            <ErrorIcon />
            {count(invalid.length)} {invalid.length === 1 ? 'row has' : 'rows have'} problems:
          </p>
          <ul className="batch-list">
            {invalid.map((check) => (
              <li key={check.index}>
                <strong>Row {check.index + 1}</strong> {check.problems.join(' ')}
              </li>
            ))}
          </ul>
          <label className="check-row">
            <input
              type="checkbox"
              checked={excludeInvalid}
              onChange={(event) => {
                onExclude(event.target.checked);
              }}
            />
            Leave out the {count(invalid.length)} {invalid.length === 1 ? 'row' : 'rows'} listed
            above and print the rest
          </label>
        </>
      )}
      {repeated.length > 0 && (
        <details className="batch-details">
          <summary>
            {count(repeated.length)} {repeated.length === 1 ? 'row repeats' : 'rows repeat'} an
            earlier row. They will still print.
          </summary>
          <ul className="batch-list">
            {repeated.map((check) => (
              <li key={check.index}>
                Row {check.index + 1} is the same as row {(check.repeats ?? 0) + 1}
              </li>
            ))}
          </ul>
        </details>
      )}
      {warned.length > 0 && (
        <details className="batch-details">
          <summary>
            {count(warned.length)} {warned.length === 1 ? 'row has' : 'rows have'} layout warnings
          </summary>
          <ul className="batch-list">
            {warned.map((check) => (
              <li key={check.index}>
                <strong>Row {check.index + 1}</strong> {check.warnings.join(' ')}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

const SHEET_FIELDS = [
  ['marginTop', 'Top margin'],
  ['marginBottom', 'Bottom margin'],
  ['marginLeft', 'Left margin'],
  ['marginRight', 'Right margin'],
  ['gapX', 'Space across'],
  ['gapY', 'Space down'],
] as const;

function SheetFields({
  sheet,
  onChange,
}: {
  sheet: SheetSettings;
  onChange: (sheet: SheetSettings) => void;
}) {
  return (
    <div className="batch-sheet">
      {SHEET_FIELDS.map(([key, label]) => (
        <MmInput
          key={key}
          label={label}
          unit="mm"
          value={sheet[key]}
          onChange={(value) => {
            if (value !== null) onChange({ ...sheet, [key]: value });
          }}
        />
      ))}
      <MmInput
        label="Columns"
        unit=""
        value={sheet.columns}
        placeholder="Most"
        onChange={(columns) => {
          onChange({ ...sheet, columns });
        }}
      />
      <MmInput
        label="Rows"
        unit=""
        value={sheet.rows}
        placeholder="Most"
        onChange={(rows) => {
          onChange({ ...sheet, rows });
        }}
      />
    </div>
  );
}

/** A number box that applies any number; the layout explains values it can't use. */
function MmInput({
  label,
  unit,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  unit: string;
  value: number | null;
  placeholder?: string;
  onChange: (value: number | null) => void;
}) {
  const id = `sheet-${label.replace(/\W+/g, '-')}`;
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
        {unit && <span className="sr-only"> in millimetres</span>}
      </label>
      <span className="batch-number">
        <input
          id={id}
          className="field-input"
          inputMode="decimal"
          placeholder={placeholder}
          value={draft ?? (value === null ? '' : String(value))}
          onChange={(event) => {
            const typed = event.target.value;
            setDraft(typed);
            const number = Number(typed.replace(',', '.'));
            if (typed.trim() === '') onChange(null);
            else if (Number.isFinite(number)) onChange(number);
          }}
          onBlur={() => {
            setDraft(null);
          }}
        />
        {unit && <span aria-hidden="true">{unit}</span>}
      </span>
    </div>
  );
}

/** The first page, drawn the same way it will print. */
function PagePreview({
  design,
  table,
  mapping,
  rows,
  plan,
}: {
  design: Design;
  table: Table | null;
  mapping: Mapping;
  rows: readonly (number | null)[];
  plan: PagePlan;
}) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const first = {
      firstLabel: 0,
      lastLabel: Math.min(rows.length, plan.perPage) - 1,
      firstPage: 0,
      pages: 1,
    };
    drawPages(design, table, mapping, rows, plan, first, { signal: controller.signal })
      .then(([page]) => {
        setSvg(page ?? null);
      })
      .catch(() => undefined);
    return () => {
      controller.abort();
    };
  }, [design, table, mapping, rows, plan]);
  const url = useBlobUrl(svg);
  return (
    <figure className="batch-preview">
      <div
        className="batch-page"
        style={{ aspectRatio: `${String(plan.page.width)} / ${String(plan.page.height)}` }}
      >
        {url && <img src={url} alt="Preview of the first page" />}
      </div>
      <figcaption className="field-hint">
        First page, {num(plan.page.width)} × {num(plan.page.height)} mm
      </figcaption>
    </figure>
  );
}

function useBlobUrl(svg: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (svg === null) return;
    const next = URL.createObjectURL(svgBlob(svg));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The URL is an external resource that must be created and revoked with the effect.
    setUrl(next);
    return () => {
      URL.revokeObjectURL(next);
    };
  }, [svg]);
  return svg === null ? null : url;
}

/**
 * The pages, placed outside the studio so they are the only thing printed. They open the print
 * dialog once every page has loaded, and are removed afterwards.
 */
function BatchSheets({ printing, onDone }: { printing: Printing; onDone: () => void }) {
  const urls = useMemo(
    () => printing.pages.map((page) => URL.createObjectURL(svgBlob(page))),
    [printing],
  );
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    const images = Array.from(root.current?.querySelectorAll('img') ?? []);
    void Promise.all(images.map((image) => image.decode().catch(() => undefined))).then(() => {
      if (cancelled) return;
      // Some browsers return from print() before the dialog closes, so wait for it to finish.
      window.addEventListener('afterprint', onDone, { once: true });
      window.print();
    });
    return () => {
      cancelled = true;
      window.removeEventListener('afterprint', onDone);
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [urls, onDone]);
  const { width, height } = printing.size;
  return createPortal(
    <div className="batch-print" ref={root}>
      <style>{`@page { size: ${String(width)}mm ${String(height)}mm; margin: 0; }`}</style>
      {urls.map((url, index) => (
        <img
          key={url}
          src={url}
          alt=""
          data-page={index + 1}
          style={{ width: `${String(width)}mm`, height: `${String(height)}mm` }}
        />
      ))}
    </div>,
    document.body,
  );
}
