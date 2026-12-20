import { useCallback, useEffect, useRef, useState, type Dispatch, type PointerEvent } from 'react';
import { FORMATS } from '../../lib/barcode/formats';
import { renderContent } from '../../lib/design/content';
import { handlesFor, resizeContent, snapBox, type Handle, type Snap } from '../../lib/design/edit';
import { elementSvg } from '../../lib/design/render';
import type { Artwork, DesignAdvisory, DesignElement } from '../../lib/design/types';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Advisories } from './Advisories';
import { artworkOf, boxOf, type EditorAction, type EditorState } from './state';
import { useObjectUrl } from './useObjectUrl';

type Zoom = 'fit' | '1' | '2' | '4';

const ZOOMS = [
  { value: 'fit', label: 'Fit' },
  { value: '1', label: '1×', description: 'About actual size. Screens vary.' },
  { value: '2', label: '2×' },
  { value: '4', label: '4×' },
] as const satisfies { value: Zoom; label: string; description?: string }[];

/** CSS pixels in a millimetre. */
const TRUE_SCALE = 96 / 25.4;
const MAX_FIT_SCALE = TRUE_SCALE * 4;
/** Room around the page for its measurements. */
const MARGIN = { wide: { x: 152, y: 88 }, narrow: { x: 56, y: 72 } };
const SNAP_PIXELS = 6;
/** Ignores the small slip of a finger or mouse during a click. */
const DRAG_THRESHOLD = 3;

interface Props {
  state: EditorState;
  advisories: readonly DesignAdvisory[];
  dispatch: Dispatch<EditorAction>;
  onEdit: () => void;
}

export function Canvas({ state, advisories, dispatch, onEdit }: Props) {
  const [zoom, setZoom] = useState<Zoom>('fit');
  const [measurements, setMeasurements] = useState(true);
  const [guides, setGuides] = useState<Snap['guides'] | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 720, height: 420 });

  useEffect(() => {
    const node = viewport.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      setSpace({ width: node.clientWidth, height: node.clientHeight });
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, []);

  const { design, selected, previous } = state;
  const { width, height, elements, background } = design;
  const margin = space.width < 560 ? MARGIN.narrow : MARGIN.wide;
  const scale =
    zoom === 'fit'
      ? Math.max(
          0.5,
          Math.min(
            (space.width - margin.x) / width,
            (space.height - margin.y) / height,
            MAX_FIT_SCALE,
          ),
        )
      : Number(zoom) * TRUE_SCALE;

  const move = useCallback(
    (element: DesignElement, x: number, y: number) => {
      const box = { ...boxOf(element, previous), x, y };
      const others = elements
        .filter(({ id }) => id !== element.id)
        .map((other) => boxOf(other, previous));
      const snap = snapBox(box, { width, height }, others, SNAP_PIXELS / scale);
      setGuides(snap.guides);
      dispatch({ type: 'move', id: element.id, x: snap.x, y: snap.y });
    },
    [dispatch, elements, height, previous, scale, width],
  );

  const selection = elements.find(({ id }) => id === selected);

  return (
    <section aria-label="Canvas" className="canvas">
      <div className="canvas-view" ref={viewport}>
        <div
          className="canvas-scroll"
          role="group"
          aria-label="Page"
          // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- A scrollable region has to be reachable by keyboard.
          tabIndex={0}
          onPointerDown={(event) => {
            if (event.target instanceof Element && !event.target.closest('.item, .handle')) {
              dispatch({ type: 'select', id: null });
            }
          }}
        >
          <div className="specimen">
            {measurements && (
              <>
                <p className="dimension dimension-width">
                  <span>
                    <span className="sr-only">Page width </span>
                    {formatMm(width)} mm
                  </span>
                </p>
                <p className="dimension dimension-height">
                  <span>
                    <span className="sr-only">Page height </span>
                    {formatMm(height)} mm
                  </span>
                </p>
              </>
            )}
            <div className="artboard" style={{ width: width * scale, height: height * scale }}>
              <div className="artboard-clip" style={{ backgroundColor: background }}>
                {elements.map((element) => (
                  <Item
                    key={element.id}
                    element={element}
                    artwork={artworkOf(element, previous)}
                    scale={scale}
                    selected={element.id === selected}
                    onSelect={() => {
                      dispatch({ type: 'select', id: element.id });
                      onEdit();
                    }}
                    onMove={move}
                    onEnd={() => {
                      setGuides(null);
                      dispatch({ type: 'settle' });
                    }}
                  />
                ))}
              </div>
              {selection && (
                <Selection
                  element={selection}
                  state={state}
                  scale={scale}
                  measurements={measurements}
                  dispatch={dispatch}
                />
              )}
              {guides?.vertical.map((x) => (
                <span
                  key={`x${String(x)}`}
                  className="guide-line guide-vertical"
                  style={{ left: x * scale }}
                />
              ))}
              {guides?.horizontal.map((y) => (
                <span
                  key={`y${String(y)}`}
                  className="guide-line guide-horizontal"
                  style={{ top: y * scale }}
                />
              ))}
            </div>
          </div>
        </div>
        {elements.length === 0 && (
          <div className="canvas-empty">
            <p className="text-lg font-semibold text-ink">This page is empty</p>
            <p className="mt-1">Add a barcode or some text, or start from a template.</p>
          </div>
        )}
      </div>
      <div className="canvas-tools">
        <SegmentedControl
          legend="Canvas zoom"
          hideLegend
          options={ZOOMS}
          value={zoom}
          onChange={setZoom}
        />
        <label className="flex min-h-8 cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="checkbox"
            checked={measurements}
            onChange={(event) => {
              setMeasurements(event.target.checked);
            }}
          />
          Measurements
        </label>
      </div>
      <Advisories advisories={advisories} />
    </section>
  );
}

interface Drag {
  pointer: number;
  x: number;
  y: number;
  element: DesignElement;
  moving: boolean;
}

function Item({
  element,
  artwork,
  scale,
  selected,
  onSelect,
  onMove,
  onEnd,
}: {
  element: DesignElement;
  artwork: Artwork | undefined;
  scale: number;
  selected: boolean;
  onSelect: () => void;
  onMove: (element: DesignElement, x: number, y: number) => void;
  onEnd: () => void;
}) {
  const url = useObjectUrl(artwork ? elementSvg(artwork, element.rotation) : null);
  const drag = useRef<Drag | null>(null);
  const invalid = !renderContent(element.content).ok;
  const box = boxOf(element, artwork ? { [element.id]: artwork } : {});

  const end = (event: PointerEvent) => {
    if (drag.current?.pointer !== event.pointerId) return;
    if (drag.current.moving) onEnd();
    drag.current = null;
  };

  return (
    <button
      type="button"
      className="item"
      aria-pressed={selected}
      aria-label={describeElement(element) + (invalid ? ', needs attention' : '')}
      data-invalid={invalid || undefined}
      style={{
        left: box.x * scale,
        top: box.y * scale,
        width: box.width * scale,
        height: box.height * scale,
      }}
      onClick={onSelect}
      onFocus={(event) => {
        // Moving through the page with the Tab key selects as it goes.
        if (event.target.matches(':focus-visible')) onSelect();
      }}
      onDoubleClick={() => {
        document.querySelector<HTMLElement>('#barcode-data, #text-content')?.focus();
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        // On a touch screen, the first touch selects and the next one drags. Otherwise it would
        // be hard to scroll the page without moving something.
        if (event.pointerType === 'touch' && !selected) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
          pointer: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          element,
          moving: false,
        };
        if (!selected) onSelect();
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (start?.pointer !== event.pointerId) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        start.moving ||= Math.hypot(dx, dy) > DRAG_THRESHOLD;
        if (start.moving) {
          onMove(element, start.element.x + dx / scale, start.element.y + dy / scale);
        }
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {url && <img src={url} alt="" draggable={false} />}
    </button>
  );
}

/** The frame, handles and measurements of the selected element. For pointers only: every one of
 *  these changes can also be made with the settings. */
function Selection({
  element,
  state,
  scale,
  measurements,
  dispatch,
}: {
  element: DesignElement;
  state: EditorState;
  scale: number;
  measurements: boolean;
  dispatch: Dispatch<EditorAction>;
}) {
  const box = boxOf(element, state.previous);
  const artwork = artworkOf(element, state.previous);
  const upright = element.rotation % 180 === 0;
  const valid = renderContent(element.content).ok;

  return (
    <div
      className="selection"
      aria-hidden="true"
      style={{
        left: box.x * scale,
        top: box.y * scale,
        width: box.width * scale,
        height: box.height * scale,
      }}
    >
      {measurements && artwork?.barcode && upright && <QuietZones artwork={artwork} />}
      {artwork &&
        valid &&
        handlesFor(element.content).map((handle) => (
          <ResizeHandle
            key={handle}
            handle={handle}
            upright={upright}
            element={element}
            artwork={artwork}
            scale={scale}
            dispatch={dispatch}
          />
        ))}
      {measurements && state.design.elements.length > 1 && (
        <span className="selection-size">
          {formatMm(box.width)} × {formatMm(box.height)} mm
        </span>
      )}
    </div>
  );
}

function ResizeHandle({
  handle,
  upright,
  element,
  artwork,
  scale,
  dispatch,
}: {
  handle: Handle;
  upright: boolean;
  element: DesignElement;
  artwork: Artwork;
  scale: number;
  dispatch: Dispatch<EditorAction>;
}) {
  const start = useRef<{ x: number; y: number; element: DesignElement; artwork: Artwork } | null>(
    null,
  );
  // The handle for an element's own width is at the side, or at the bottom once it is turned.
  const edge = handle === 'both' ? 'corner' : (handle === 'width') === upright ? 'right' : 'bottom';
  return (
    <span
      className="handle"
      data-edge={edge}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { x: event.clientX, y: event.clientY, element, artwork };
      }}
      onPointerMove={(event) => {
        const from = start.current;
        if (!from) return;
        const dx = (event.clientX - from.x) / scale;
        const dy = (event.clientY - from.y) / scale;
        const size = from.artwork;
        const target = upright
          ? { width: size.width + dx, height: size.height + dy }
          : { width: size.width + dy, height: size.height + dx };
        const content = resizeContent(from.element.content, size, handle, target);
        dispatch({ type: 'set-content', id: element.id, content, key: `resize-${handle}` });
      }}
      onPointerUp={() => {
        start.current = null;
        dispatch({ type: 'settle' });
      }}
      onPointerCancel={() => {
        start.current = null;
        dispatch({ type: 'settle' });
      }}
    />
  );
}

function QuietZones({ artwork: { barcode } }: { artwork: Artwork }) {
  if (!barcode) return null;
  const { width, height, symbol, quietZone } = barcode.layout;
  const x = (modules: number) => `${String((modules / width) * 100)}%`;
  const y = (modules: number) => `${String((modules / height) * 100)}%`;
  const top = quietZone.top > 0 ? symbol.y - quietZone.top : 0;
  const bottom = quietZone.bottom > 0 ? symbol.y + symbol.height + quietZone.bottom : height;
  const left = symbol.x - quietZone.left;
  const right = symbol.x + symbol.width;
  const zones = [
    { x: left, y: top, width: quietZone.left, height: bottom - top },
    { x: right, y: top, width: quietZone.right, height: bottom - top },
    { x: symbol.x, y: top, width: symbol.width, height: quietZone.top },
    { x: symbol.x, y: symbol.y + symbol.height, width: symbol.width, height: quietZone.bottom },
  ].filter((zone) => zone.width > 0 && zone.height > 0);
  return zones.map((zone) => (
    <span
      key={`${String(zone.x)}-${String(zone.y)}`}
      className="quiet-zone"
      style={{ left: x(zone.x), top: y(zone.y), width: x(zone.width), height: y(zone.height) }}
    />
  ));
}

const SHAPE_NAMES = { rectangle: 'Rectangle', ellipse: 'Ellipse', line: 'Line' } as const;

/** A short name for an element, used on the canvas and in the list of layers. */
export function describeElement({ content }: DesignElement): string {
  switch (content.kind) {
    case 'barcode': {
      const { name } = FORMATS[content.document.symbology];
      return content.document.data ? `${name}: ${content.document.data}` : name;
    }
    case 'text':
      return content.text.trim() ? `Text: ${content.text.trim()}` : 'Empty text';
    case 'shape':
      return SHAPE_NAMES[content.shape];
    case 'image':
      return `Image: ${content.name}`;
  }
}

export function formatMm(value: number): string {
  return value.toFixed(value < 10 ? 2 : 1);
}
