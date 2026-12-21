import { useId, type Dispatch, type ReactNode } from 'react';
import type { TextFont } from '../../lib/barcode/fonts';
import {
  FORMAT_GROUPS,
  FORMATS,
  roundTo,
  SYMBOLOGIES,
  type Range,
} from '../../lib/barcode/formats';
import { renderBarcode } from '../../lib/barcode/render';
import type { Symbology } from '../../lib/barcode/types';
import { isValidHexColour } from '../../lib/barcode/validate';
import {
  ELEMENT_SIZE,
  FONT_SIZE,
  MAX_TEXT_LENGTH,
  PAGE_SIZE,
  renderContent,
  STROKE_WIDTH,
} from '../../lib/design/content';
import { changeFormat } from '../../lib/design/edit';
import type { Content, Design, DesignElement, TextContent } from '../../lib/design/types';
import { ColourField } from '../ui/ColourField';
import { FieldError } from '../ui/FieldError';
import { BinIcon, ChevronIcon, CopyIcon, RotateIcon } from '../ui/Icons';
import { NumberField } from '../ui/NumberField';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Switch } from '../ui/Switch';
import { BarcodeSettings } from './BarcodeSettings';
import { DataBuilder } from './DataBuilder';
import { DataField } from './DataField';
import { FontField } from './FontField';
import { artworkOf, type EditorAction, type EditorState } from './state';

const POSITION: Range = { min: -300, max: 300 };

const PAGE_SIZES = [
  { name: 'Shipping label', width: 100, height: 150 },
  { name: 'Shipping label, 4 × 6 in', width: 101.6, height: 152.4 },
  { name: 'Address label', width: 100, height: 50 },
  { name: 'Product label', width: 60, height: 50 },
  { name: 'Asset tag', width: 50, height: 25 },
  { name: 'A6', width: 105, height: 148 },
  { name: 'A5', width: 148, height: 210 },
  { name: 'A4', width: 210, height: 297 },
] as const;

const ALIGNMENTS = [
  { value: 'left', label: 'Left' },
  { value: 'centre', label: 'Centre' },
  { value: 'right', label: 'Right' },
] as const satisfies { value: TextContent['align']; label: string }[];

interface Props {
  state: EditorState;
  addedFonts: readonly TextFont[];
  dispatch: Dispatch<EditorAction>;
  onAddFont: (font: TextFont) => void;
}

/** Settings for whatever is selected, or for the page when nothing is. */
export function Inspector({ state, addedFonts, dispatch, onAddFont }: Props) {
  const element = state.design.elements.find(({ id }) => id === state.selected);
  return (
    <section aria-label="Settings" className="settings">
      {element ? (
        // The key gives each element its own fields, so half-typed values never carry over.
        <ElementSettings
          key={element.id}
          element={element}
          state={state}
          addedFonts={addedFonts}
          dispatch={dispatch}
          onAddFont={onAddFont}
        />
      ) : (
        <PageSettings design={state.design} dispatch={dispatch} />
      )}
    </section>
  );
}

function PageSettings({ design, dispatch }: { design: Design; dispatch: Dispatch<EditorAction> }) {
  const { width, height, background, autoSize } = design;
  const preset = PAGE_SIZES.find((size) => size.width === width && size.height === height);
  return (
    <>
      <div className="settings-group">
        <h2 className="settings-title">Page</h2>
        <SelectField
          label="Size"
          value={autoSize ? 'fit' : (preset?.name ?? 'custom')}
          onChange={(name) => {
            const size = PAGE_SIZES.find((option) => option.name === name);
            if (size) {
              dispatch({ type: 'set-page', page: { width: size.width, height: size.height } });
            } else if (name === 'fit') dispatch({ type: 'fit-page' });
          }}
        >
          <option value="fit">Fit to content</option>
          {PAGE_SIZES.map((size) => (
            <option key={size.name} value={size.name}>
              {size.name} ({size.width} × {size.height} mm)
            </option>
          ))}
          <option value="custom" disabled>
            Custom
          </option>
        </SelectField>
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Width"
            unit="mm"
            value={width}
            {...PAGE_SIZE}
            onChange={(next) => {
              dispatch({ type: 'set-page', page: { width: next } });
            }}
          />
          <NumberField
            label="Height"
            unit="mm"
            value={height}
            {...PAGE_SIZE}
            onChange={(next) => {
              dispatch({ type: 'set-page', page: { height: next } });
            }}
          />
        </div>
        <ColourField
          label="Page colour"
          value={background}
          error={colourError(background)}
          onChange={(next) => {
            dispatch({ type: 'set-page', page: { background: next } });
          }}
        />
      </div>
      <Note />
    </>
  );
}

function ElementSettings({
  element,
  state,
  addedFonts,
  dispatch,
  onAddFont,
}: Props & { element: DesignElement }) {
  const { id, content } = element;
  const setContent = (next: Content, key: string) => {
    dispatch({ type: 'set-content', id, content: next, key });
  };

  return (
    <>
      <ElementActions id={id} dispatch={dispatch} />
      {content.kind === 'barcode' && (
        <BarcodeFields
          element={element}
          content={content}
          state={state}
          addedFonts={addedFonts}
          onAddFont={onAddFont}
          onChange={setContent}
        />
      )}
      {content.kind === 'text' && (
        <TextFields
          content={content}
          addedFonts={addedFonts}
          onAddFont={onAddFont}
          onChange={setContent}
        />
      )}
      {content.kind === 'shape' && <ShapeFields content={content} onChange={setContent} />}
      {content.kind === 'image' && (
        <div className="settings-group">
          <h2 className="settings-title">Picture</h2>
          <NumberField
            label="Width"
            unit="mm"
            value={content.width}
            min={2}
            max={Math.floor(Math.min(ELEMENT_SIZE.max, ELEMENT_SIZE.max / content.ratio))}
            onChange={(width) => {
              setContent({ ...content, width }, 'width');
            }}
          />
          <p className="field-hint">The height follows, so the picture keeps its shape.</p>
        </div>
      )}
      {state.design.elements.length > 1 && (
        <div className="settings-group">
          <h2 className="settings-title">Position</h2>
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="From left"
              unit="mm"
              value={element.x}
              {...POSITION}
              onChange={(x) => {
                dispatch({ type: 'move', id, x, y: element.y });
              }}
            />
            <NumberField
              label="From top"
              unit="mm"
              value={element.y}
              {...POSITION}
              onChange={(y) => {
                dispatch({ type: 'move', id, x: element.x, y });
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}

function ElementActions({ id, dispatch }: { id: string; dispatch: Dispatch<EditorAction> }) {
  const actions = [
    { label: 'Rotate', icon: <RotateIcon />, type: 'rotate' },
    { label: 'Duplicate', icon: <CopyIcon />, type: 'duplicate' },
    { label: 'Delete', icon: <BinIcon />, type: 'remove' },
  ] as const;
  return (
    <div className="element-actions">
      {actions.map(({ label, icon, type }) => (
        <button
          key={type}
          type="button"
          className="tool-button"
          onClick={() => {
            dispatch({ type, id });
          }}
        >
          {icon}
          {label}
        </button>
      ))}
    </div>
  );
}

function BarcodeFields({
  element,
  content,
  state,
  addedFonts,
  onAddFont,
  onChange,
}: {
  element: DesignElement;
  content: Extract<Content, { kind: 'barcode' }>;
  state: EditorState;
  addedFonts: readonly TextFont[];
  onAddFont: (font: TextFont) => void;
  onChange: (content: Content, key: string) => void;
}) {
  const { document } = content;
  const result = renderBarcode(document);
  const previous = artworkOf(element, state.previous)?.barcode?.document;
  return (
    <>
      <div className="settings-group">
        <h2 className="settings-title">Barcode</h2>
        <SelectField
          label="Format"
          value={document.symbology}
          onChange={(symbology) => {
            onChange(
              { kind: 'barcode', document: changeFormat(document, symbology as Symbology) },
              'format',
            );
          }}
        >
          {FORMAT_GROUPS.map((group) => (
            <optgroup key={group.id} label={group.label}>
              {SYMBOLOGIES.filter((symbology) => FORMATS[symbology].group === group.id).map(
                (symbology) => (
                  <option key={symbology} value={symbology}>
                    {FORMATS[symbology].name}
                  </option>
                ),
              )}
            </optgroup>
          ))}
        </SelectField>
        <DataField
          document={document}
          result={result}
          onChange={(data) => {
            onChange({ kind: 'barcode', document: { ...document, data } }, 'data');
          }}
        />
        <DataBuilder
          key={document.symbology}
          document={document}
          onUse={(data) => {
            onChange({ kind: 'barcode', document: { ...document, data } }, 'build');
          }}
        />
      </div>
      <BarcodeSettings
        document={document}
        issue={result.ok ? null : result.error}
        validSize={previous?.symbology === document.symbology ? previous.size : document.size}
        addedFonts={addedFonts}
        onAddFont={onAddFont}
        onChange={(next, key) => {
          onChange({ kind: 'barcode', document: next }, key);
        }}
      />
    </>
  );
}

function TextFields({
  content,
  addedFonts,
  onAddFont,
  onChange,
}: {
  content: TextContent;
  addedFonts: readonly TextFont[];
  onAddFont: (font: TextFont) => void;
  onChange: (content: Content, key: string) => void;
}) {
  const result = renderContent(content);
  const colour = colourError(content.colour);
  const error = result.ok || colour ? undefined : result.error;
  return (
    <div className="settings-group">
      <h2 className="settings-title">Text</h2>
      <div>
        <label htmlFor="text-content" className="field-label">
          Text
        </label>
        <textarea
          id="text-content"
          className="text-area"
          rows={3}
          maxLength={MAX_TEXT_LENGTH}
          value={content.text}
          aria-invalid={error !== undefined}
          aria-describedby={error ? 'text-content-error' : undefined}
          onChange={(event) => {
            onChange({ ...content, text: event.target.value }, 'text');
          }}
        />
        <div role="status">
          <FieldError id="text-content-error" message={error} />
        </div>
      </div>
      <FontField
        value={content.font}
        added={addedFonts}
        onAdd={onAddFont}
        onChange={(font) => {
          onChange({ ...content, font }, 'font');
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        <NumberField
          label="Size"
          unit="pt"
          value={content.fontSize}
          {...FONT_SIZE}
          onChange={(fontSize) => {
            onChange({ ...content, fontSize }, 'size');
          }}
        />
        <NumberField
          label="Box width"
          unit="mm"
          value={content.width}
          {...ELEMENT_SIZE}
          min={2}
          onChange={(width) => {
            onChange({ ...content, width }, 'width');
          }}
        />
      </div>
      <SegmentedControl
        legend="Alignment"
        options={ALIGNMENTS}
        value={content.align}
        onChange={(align) => {
          onChange({ ...content, align }, 'align');
        }}
      />
      <ColourField
        label="Text colour"
        value={content.colour}
        error={colour}
        onChange={(next) => {
          onChange({ ...content, colour: next }, 'colour');
        }}
      />
    </div>
  );
}

function ShapeFields({
  content,
  onChange,
}: {
  content: Extract<Content, { kind: 'shape' }>;
  onChange: (content: Content, key: string) => void;
}) {
  const { shape, width, height, fill, stroke, strokeWidth, radius } = content;
  const line = shape === 'line';
  const set = (next: Partial<typeof content>) => {
    onChange({ ...content, ...next }, Object.keys(next).join());
  };
  return (
    <div className="settings-group">
      <h2 className="settings-title">Shape</h2>
      <div className="grid grid-cols-2 gap-3">
        <NumberField
          label={line ? 'Length' : 'Width'}
          unit="mm"
          value={width}
          {...ELEMENT_SIZE}
          onChange={(next) => {
            set({ width: next });
          }}
        />
        <NumberField
          label={line ? 'Thickness' : 'Height'}
          unit="mm"
          value={height}
          {...ELEMENT_SIZE}
          onChange={(next) => {
            set({ height: next });
          }}
        />
      </div>
      {line ? (
        <ColourField
          label="Line colour"
          value={fill ?? ''}
          error={colourError(fill)}
          onChange={(next) => {
            set({ fill: next });
          }}
        />
      ) : (
        <>
          <Switch
            label="Fill"
            checked={fill !== null}
            onChange={(checked) => {
              // Something has to be visible, so turning off the fill turns the outline on.
              set(checked ? { fill: '#000000' } : { fill: null, stroke: stroke ?? '#000000' });
            }}
          />
          {fill !== null && (
            <ColourField
              label="Fill colour"
              value={fill}
              error={colourError(fill)}
              onChange={(next) => {
                set({ fill: next });
              }}
            />
          )}
          <Switch
            label="Outline"
            checked={stroke !== null}
            onChange={(checked) => {
              set(checked ? { stroke: '#000000' } : { stroke: null, fill: fill ?? '#000000' });
            }}
          />
          {stroke !== null && (
            <>
              <ColourField
                label="Outline colour"
                value={stroke}
                error={colourError(stroke)}
                onChange={(next) => {
                  set({ stroke: next });
                }}
              />
              <NumberField
                label="Outline width"
                unit="mm"
                value={strokeWidth}
                {...STROKE_WIDTH}
                onChange={(next) => {
                  set({ strokeWidth: next });
                }}
              />
            </>
          )}
          {shape === 'rectangle' && (
            <NumberField
              label="Corner radius"
              unit="mm"
              value={radius}
              min={0}
              max={roundTo(Math.min(width, height) / 2, 1)}
              onChange={(next) => {
                set({ radius: next });
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <span className="select select-full">
        <select
          id={id}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        >
          {children}
        </select>
        <ChevronIcon />
      </span>
    </div>
  );
}

function Note() {
  return (
    <div className="settings-note">
      <p>
        Checks here cover your data and settings, not the printed result. Print a sample on the real
        material and scan it before a production run.
      </p>
    </div>
  );
}

function colourError(colour: string | null): string | undefined {
  return colour === null || isValidHexColour(colour)
    ? undefined
    : 'Use six hex digits, such as #1b2430.';
}
