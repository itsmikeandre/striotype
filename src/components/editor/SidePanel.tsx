import { useEffect, useState, type Dispatch, type ReactNode } from 'react';
import { createDocument } from '../../lib/barcode/defaults';
import { FORMATS, SYMBOLOGIES } from '../../lib/barcode/formats';
import { renderBarcode } from '../../lib/barcode/render';
import type { Symbology } from '../../lib/barcode/types';
import { MAX_ELEMENTS } from '../../lib/design/content';
import { readImage } from '../../lib/design/export';
import { renderDesign } from '../../lib/design/render';
import { createShape, createText, TEMPLATES, type Template } from '../../lib/design/templates';
import type { Content } from '../../lib/design/types';
import { FieldError } from '../ui/FieldError';
import {
  AddIcon,
  BinIcon,
  DownIcon,
  EllipseIcon,
  ImageIcon,
  LayersIcon,
  LineIcon,
  RectangleIcon,
  TemplateIcon,
  TextIcon,
  UpIcon,
} from '../ui/Icons';
import { describeElement } from './Canvas';
import type { EditorAction, EditorState } from './state';
import { useObjectUrl } from './useObjectUrl';

export type Panel = 'templates' | 'add' | 'layers';

const PANELS = [
  { id: 'templates', label: 'Templates', icon: <TemplateIcon /> },
  { id: 'add', label: 'Add', icon: <AddIcon /> },
  { id: 'layers', label: 'Layers', icon: <LayersIcon /> },
] as const satisfies { id: Panel; label: string; icon: ReactNode }[];

interface Props {
  state: EditorState;
  panel: Panel;
  dispatch: Dispatch<EditorAction>;
  onPanel: (panel: Panel) => void;
  onAdded: () => void;
  settingsButton: ReactNode;
}

export function SidePanel({ state, panel, dispatch, onPanel, onAdded, settingsButton }: Props) {
  return (
    <>
      <nav aria-label="Studio tools" className="rail">
        {PANELS.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            className="rail-button"
            aria-pressed={id === panel}
            onClick={() => {
              onPanel(id);
            }}
          >
            {icon}
            {label}
          </button>
        ))}
        {settingsButton}
      </nav>
      <section aria-label={PANELS.find(({ id }) => id === panel)?.label} className="side-panel">
        {panel === 'templates' && (
          <ul className="templates">
            {TEMPLATES.map((template) => (
              <li key={template.id}>
                <TemplateButton
                  template={template}
                  onOpen={() => {
                    dispatch({ type: 'open', design: template.create() });
                  }}
                />
              </li>
            ))}
          </ul>
        )}
        {panel === 'add' && (
          <AddPanel
            full={state.design.elements.length >= MAX_ELEMENTS}
            onAdd={(content) => {
              dispatch({ type: 'add', content });
              onAdded();
            }}
          />
        )}
        {panel === 'layers' && <Layers state={state} dispatch={dispatch} />}
      </section>
    </>
  );
}

function TemplateButton({ template, onOpen }: { template: Template; onOpen: () => void }) {
  // Drawn just after the studio appears, so the pictures never hold up the design itself.
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      const result = renderDesign(template.create());
      setSvg(result.ok ? result.value.svg : null);
    }, 0);
    return () => {
      clearTimeout(timer);
    };
  }, [template]);
  const url = useObjectUrl(svg);
  return (
    <button type="button" className="template" onClick={onOpen}>
      <span className="template-picture">{url && <img src={url} alt="" />}</span>
      <span className="font-semibold">{template.name}</span>
      <span className="field-hint">{template.description}</span>
    </button>
  );
}

/** Width of each sample, in modules. Enough to show how the formats differ. */
const SAMPLE_WIDTH = 60;

/** The opening bars of each format's example, straight from the encoder. */
const SAMPLES = Object.fromEntries(
  SYMBOLOGIES.map((symbology) => {
    const result = renderBarcode(createDocument(symbology));
    if (!result.ok) return [symbology, { path: '', viewBox: '0 0 1 1' }];
    const { bars, symbol, path } = result.value.layout;
    if (FORMATS[symbology].kind === 'matrix') {
      const { x, y, width, height } = symbol;
      return [symbology, { path, viewBox: [x, y, width, height].join(' ') }];
    }
    return [
      symbology,
      {
        viewBox: `${String(symbol.x)} 0 ${String(SAMPLE_WIDTH)} 24`,
        path: bars
          .filter((bar) => bar.x + bar.width <= symbol.x + SAMPLE_WIDTH)
          // Guard bars reach below the others in retail formats, so keep that step.
          .map((bar) => {
            const height = bar.y + bar.height >= symbol.y + symbol.height ? 24 : 20;
            return `M${String(bar.x)} 0h${String(bar.width)}v${String(height)}h-${String(bar.width)}z`;
          })
          .join(''),
      },
    ];
  }),
) as Record<Symbology, { path: string; viewBox: string }>;

/** QR codes first, as the rest share a row height. */
const THINGS = [
  { label: 'Heading', icon: <TextIcon />, make: () => heading() },
  { label: 'Text', icon: <TextIcon />, make: () => createText('Your text') },
  { label: 'Rectangle', icon: <RectangleIcon />, make: () => createShape('rectangle') },
  { label: 'Ellipse', icon: <EllipseIcon />, make: () => createShape('ellipse') },
  { label: 'Line', icon: <LineIcon />, make: () => createShape('line') },
] as const satisfies { label: string; icon: ReactNode; make: () => Content }[];

const heading = () => createText('Heading', { font: 'geist-bold', fontSize: 24, width: 50 });

function AddPanel({ full, onAdd }: { full: boolean; onAdd: (content: Content) => void }) {
  const [problem, setProblem] = useState<string>();

  const openImage = async (file: File) => {
    const result = await readImage(file);
    setProblem(result.ok ? undefined : result.error);
    if (result.ok) onAdd(result.value);
  };

  if (full) {
    return <p className="field-hint">This design is full. Remove something before adding more.</p>;
  }
  return (
    <>
      <h2 className="field-label">Barcodes</h2>
      <ul className="add-barcodes">
        {SYMBOLOGIES.map((symbology) => {
          const { name, purpose, kind } = FORMATS[symbology];
          const { path, viewBox } = SAMPLES[symbology];
          return (
            <li key={symbology}>
              <button
                type="button"
                className="add-barcode"
                onClick={() => {
                  onAdd({ kind: 'barcode', document: createDocument(symbology) });
                }}
              >
                <svg viewBox={viewBox} aria-hidden="true" data-kind={kind}>
                  <path d={path} fill="currentColor" fillRule="evenodd" />
                </svg>
                <span>
                  <span className="block font-semibold">{name}</span>
                  <span className="field-hint">{purpose}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <h2 className="field-label">Text and shapes</h2>
      <div className="add-things">
        {THINGS.map(({ label, icon, make }) => (
          <button
            key={label}
            type="button"
            className="add-thing"
            onClick={() => {
              onAdd(make());
            }}
          >
            {icon}
            {label}
          </button>
        ))}
        <label className="add-thing">
          <input
            type="file"
            className="sr-only"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void openImage(file);
              // Lets the same file be chosen again after a problem.
              event.target.value = '';
            }}
          />
          <ImageIcon />
          Image
        </label>
      </div>
      <div role="status">
        <FieldError id="image-error" message={problem} />
      </div>
      <p className="field-hint">Pictures stay on this device.</p>
    </>
  );
}

function Layers({ state, dispatch }: { state: EditorState; dispatch: Dispatch<EditorAction> }) {
  const { elements } = state.design;
  if (elements.length === 0) return <p className="field-hint">Nothing on the page yet.</p>;
  return (
    <>
      <p className="field-hint">The top of the list is in front.</p>
      <ul className="layers">
        {elements.toReversed().map((element, index) => {
          const { id } = element;
          const name = describeElement(element);
          return (
            <li key={id} className="layer" data-selected={id === state.selected || undefined}>
              <button
                type="button"
                className="layer-name"
                aria-pressed={id === state.selected}
                onClick={() => {
                  dispatch({ type: 'select', id });
                }}
              >
                {name}
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Bring forward: ${name}`}
                disabled={index === 0}
                onClick={() => {
                  dispatch({ type: 'reorder', id, step: 1 });
                }}
              >
                <UpIcon />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Send backward: ${name}`}
                disabled={index === elements.length - 1}
                onClick={() => {
                  dispatch({ type: 'reorder', id, step: -1 });
                }}
              >
                <DownIcon />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Delete: ${name}`}
                onClick={() => {
                  dispatch({ type: 'remove', id });
                }}
              >
                <BinIcon />
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
