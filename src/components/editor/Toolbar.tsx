import { useEffect, useRef, useState, type Dispatch, type ReactNode } from 'react';
import { downloadDesign, downloadPng, downloadSvg } from '../../lib/design/export';
import { FILE_EXTENSION, MAX_FILE_BYTES, readDesign } from '../../lib/design/file';
import {
  DEFAULT_RESOLUTION,
  planPng,
  planPrint,
  RESOLUTIONS,
  type PrintTarget,
  type Resolution,
} from '../../lib/design/output';
import type { RenderedDesign } from '../../lib/design/render';
import type { Design, DesignProblem } from '../../lib/design/types';
import { FieldError } from '../ui/FieldError';
import {
  CheckIcon,
  ChevronIcon,
  DownloadIcon,
  ErrorIcon,
  PrintIcon,
  RedoIcon,
  UndoIcon,
} from '../ui/Icons';
import { SegmentedControl } from '../ui/SegmentedControl';
import { formatMm } from './Canvas';
import { BatchPrint } from './BatchPrint';
import { PrintSheet } from './PrintSheet';
import type { EditorAction, EditorState } from './state';

interface Props {
  state: EditorState;
  /** The current design, when all of it can be drawn. `null` disables every export. */
  rendered: RenderedDesign | null;
  problems: readonly DesignProblem[];
  dispatch: Dispatch<EditorAction>;
  onSaved: () => void;
  onOpened: (design: Design) => void;
  onShowProblem: (elementId: string) => void;
}

interface Outcome {
  /** Feedback describes one exact design, so it goes away as soon as anything changes. */
  design: Design;
  message: string;
  failed: boolean;
}

export function Toolbar({
  state,
  rendered,
  problems,
  dispatch,
  onSaved,
  onOpened,
  onShowProblem,
}: Props) {
  const { design } = state;
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const current = outcome?.design === design ? outcome : null;
  const [problem] = problems;

  const done = (filename: string) => {
    setOutcome({ design, message: `Download started: ${filename}`, failed: false });
    onSaved();
  };
  const fail = (message: string) => {
    setOutcome({ design, message, failed: true });
  };

  const open = async (file: File) => {
    let text: string;
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('Too large.');
      text = await file.text();
    } catch {
      fail("This file couldn't be opened.");
      return;
    }
    const result = readDesign(text);
    if (!result.ok) {
      fail(result.error);
      return;
    }
    dispatch({ type: 'open', design: result.value.design });
    onOpened(result.value.design);
    setOutcome({
      design: result.value.design,
      message: result.value.fontReplaced
        ? 'Design opened. It used a font from a file, so add that font again.'
        : 'Design opened.',
      failed: false,
    });
  };

  return (
    <div className="toolbar">
      <div className="toolbar-start">
        <Menu label="File">
          {(close) => (
            <div className="menu-list">
              <label className="menu-item">
                <input
                  type="file"
                  className="sr-only"
                  accept={`.${FILE_EXTENSION},application/json`}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void open(file);
                    event.target.value = '';
                    close();
                  }}
                />
                Open design file
              </label>
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  done(downloadDesign(design));
                  close();
                }}
              >
                Save design file
              </button>
              <p className="field-hint menu-note">
                A design file lets you carry on later. Striotype keeps no copy.
              </p>
            </div>
          )}
        </Menu>
        <input
          className="name-input"
          aria-label="Design name"
          placeholder="Untitled design"
          autoComplete="off"
          maxLength={60}
          value={design.name}
          onChange={(event) => {
            dispatch({ type: 'set-page', page: { name: event.target.value } });
          }}
        />
        <button
          type="button"
          className="icon-button"
          aria-label="Undo"
          title="Undo"
          disabled={state.past.length === 0}
          onClick={() => {
            dispatch({ type: 'undo' });
          }}
        >
          <UndoIcon />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Redo"
          title="Redo"
          disabled={state.future.length === 0}
          onClick={() => {
            dispatch({ type: 'redo' });
          }}
        >
          <RedoIcon />
        </button>
      </div>

      <div className="toolbar-status" role="status">
        {problem && (
          <button
            type="button"
            className="problem-button"
            onClick={() => {
              onShowProblem(problem.elementId);
            }}
          >
            <ErrorIcon />
            <span>{problem.message}</span>
          </button>
        )}
        {!problem && current && !current.failed && (
          <p className="flex min-w-0 gap-1.5">
            <span className="mt-0.5 text-action">
              <CheckIcon />
            </span>
            <span className="min-w-0 break-words">{current.message}</span>
          </p>
        )}
        {!problem && current?.failed && <FieldError id="toolbar-error" message={current.message} />}
      </div>

      <div className="toolbar-end">
        <PrintMenu rendered={rendered} design={state.design} />
        <DownloadMenu rendered={rendered} onDone={done} onFail={fail} />
      </div>
    </div>
  );
}

function DownloadMenu({
  rendered,
  onDone,
  onFail,
}: {
  rendered: RenderedDesign | null;
  onDone: (filename: string) => void;
  onFail: (message: string) => void;
}) {
  const [resolution, setResolution] = useState<Resolution>(DEFAULT_RESOLUTION);
  const [busy, setBusy] = useState(false);
  const plan = rendered && planPng(rendered, resolution);

  const exportPng = async () => {
    if (!rendered) return;
    setBusy(true);
    const result = await downloadPng(rendered, resolution);
    setBusy(false);
    if (result.ok) onDone(result.value);
    else onFail(result.error);
  };

  return (
    <Menu
      label={
        <>
          <DownloadIcon />
          Download
        </>
      }
      primary
      disabled={!rendered}
    >
      {() => (
        <div className="menu-sections">
          <div>
            <button
              type="button"
              className="button button-primary"
              disabled={!rendered}
              onClick={() => {
                if (rendered) onDone(downloadSvg(rendered));
              }}
            >
              Download SVG
            </button>
            <p className="export-detail">
              <span>Vector, best for print</span>
              {rendered && (
                <span>
                  {formatMm(rendered.width)} × {formatMm(rendered.height)} mm
                </span>
              )}
            </p>
          </div>
          <div>
            <div className="flex">
              <button
                type="button"
                className="button button-joined"
                disabled={!plan?.ok || busy}
                onClick={() => {
                  void exportPng();
                }}
              >
                Download PNG
              </button>
              <span className="select">
                <select
                  aria-label="PNG resolution"
                  value={resolution}
                  onChange={(event) => {
                    setResolution(Number(event.target.value) as Resolution);
                  }}
                >
                  {RESOLUTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option} dpi
                    </option>
                  ))}
                </select>
                <ChevronIcon />
              </span>
            </div>
            <p className="export-detail">
              {plan?.ok && (
                <>
                  <span>
                    {plan.value.width} × {plan.value.height} pixels
                  </span>
                  {rendered && rendered.barcodes.length > 0 && plan.value.exact && (
                    <span title="Adjusted so every bar is a whole number of pixels wide">
                      {Math.round(plan.value.dpi)} dpi for exact bar edges
                    </span>
                  )}
                  {!plan.value.exact && (
                    <span>
                      Bars are rounded to whole pixels. For exact edges, give every barcode the same
                      bar width, or use the SVG.
                    </span>
                  )}
                </>
              )}
              {plan && !plan.ok && <span className="text-danger">{plan.error}</span>}
            </p>
          </div>
        </div>
      )}
    </Menu>
  );
}

const PRINT_TARGETS = [
  { value: 'sheet', label: 'Paper' },
  { value: 'label', label: 'Label printer' },
] as const satisfies { value: PrintTarget; label: string }[];

function PrintMenu({ rendered, design }: { rendered: RenderedDesign | null; design: Design }) {
  const [target, setTarget] = useState<PrintTarget>('sheet');
  const [batch, setBatch] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const plan = rendered && planPrint(rendered, target);

  const print = async () => {
    // An image that has not finished decoding would print as a blank page.
    await image.current?.decode().catch(() => undefined);
    window.print();
  };

  return (
    <>
      <Menu
        label={
          <>
            <PrintIcon />
            Print
          </>
        }
        disabled={!rendered}
      >
        {(close) => (
          <div className="menu-sections">
            <SegmentedControl
              legend="Print on"
              options={PRINT_TARGETS}
              value={target}
              onChange={setTarget}
            />
            <p className="field-hint">
              {target === 'sheet'
                ? 'Prints one copy at its true size on A4 or Letter paper.'
                : 'Makes each printed page the size of your design. Load matching labels.'}
            </p>
            {plan && !plan.ok && <FieldError id="print-error" message={plan.error} />}
            <button
              type="button"
              className="button button-primary"
              disabled={!plan?.ok}
              onClick={() => {
                void print();
              }}
            >
              Open print dialog
            </button>
            <p className="field-hint">Set the scale to 100% and turn off “fit to page”.</p>
            <button
              type="button"
              className="button"
              onClick={() => {
                close();
                setBatch(true);
              }}
            >
              Batch print…
            </button>
            <p className="field-hint">
              Many copies, or one label for each row of a CSV file, on A4 sheets or a label roll.
            </p>
          </div>
        )}
      </Menu>
      {batch && (
        <BatchPrint
          design={design}
          onClose={() => {
            setBatch(false);
          }}
        />
      )}
      {rendered && plan?.ok && <PrintSheet rendered={rendered} plan={plan.value} image={image} />}
    </>
  );
}

/** A button that opens a small panel. Escape or a click elsewhere closes it. */
function Menu({
  label,
  primary = false,
  disabled = false,
  children,
}: {
  label: ReactNode;
  primary?: boolean;
  disabled?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const [wanted, setOpen] = useState(false);
  const open = wanted && !disabled;
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      root.current?.querySelector('button')?.focus();
    };
    // Leaving with the Tab key closes it too. Clicking plain text in the menu gives the focus to
    // an element around it, which doesn't count as leaving.
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !target.contains(root.current)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, [open]);

  return (
    <div className="menu" ref={root}>
      <button
        type="button"
        className={`tool-button ${primary ? 'tool-primary' : ''}`}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          setOpen(!open);
        }}
      >
        {label}
        <ChevronIcon />
      </button>
      {open && (
        <div className="menu-panel">
          {children(() => {
            setOpen(false);
          })}
        </div>
      )}
    </div>
  );
}
