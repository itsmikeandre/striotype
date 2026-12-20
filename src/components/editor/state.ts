import type { Symbology } from '../../lib/barcode/types';
import { renderContent } from '../../lib/design/content';
import { fitPage, tidy } from '../../lib/design/edit';
import { contentBounds, rotatedSize } from '../../lib/design/render';
import { createId, singleBarcode } from '../../lib/design/templates';
import type {
  Artwork,
  Box,
  Content,
  Design,
  DesignElement,
  Rotation,
} from '../../lib/design/types';

const MAX_HISTORY = 100;
/** Part of an element always stays on the page, so it can't be lost. In millimetres. */
const KEEP_ON_PAGE = 2;
const PLACEMENT_GAP = 3;

export interface EditorState {
  design: Design;
  selected: string | null;
  past: readonly Design[];
  future: readonly Design[];
  /** Identifies the change in progress. Further changes with the same key are undone together. */
  edit: string | null;
  /** The last artwork that could be drawn for each element, to show while there is an error. */
  previous: Readonly<Record<string, Artwork>>;
}

export type EditorAction =
  | { type: 'open'; design: Design }
  | { type: 'set-page'; page: Partial<Pick<Design, 'name' | 'width' | 'height' | 'background'>> }
  | { type: 'fit-page' }
  | { type: 'select'; id: string | null }
  | { type: 'add'; content: Content }
  | { type: 'set-content'; id: string; content: Content; key: string }
  | { type: 'move'; id: string; x: number; y: number }
  | { type: 'rotate'; id: string }
  | { type: 'reorder'; id: string; step: 1 | -1 }
  | { type: 'duplicate'; id: string }
  | { type: 'remove'; id: string }
  /** Ends a drag or a run of key presses, so the next change is undone on its own. */
  | { type: 'settle' }
  | { type: 'undo' }
  | { type: 'redo' };

export function createEditorState(symbology: Symbology = 'code128'): EditorState {
  return start(singleBarcode(symbology));
}

function start(design: Design): EditorState {
  return withPrevious({
    design,
    selected: design.elements.length === 1 ? (design.elements[0]?.id ?? null) : null,
    past: [],
    future: [],
    edit: null,
    previous: {},
  });
}

export function selectedElement({ design, selected }: EditorState): DesignElement | undefined {
  return design.elements.find(({ id }) => id === selected);
}

/** Where an element sits. Uses its last good size while its content can't be drawn. */
export function boxOf(element: DesignElement, previous: EditorState['previous']): Box {
  const artwork = artworkOf(element, previous);
  const size = artwork ? rotatedSize(artwork, element.rotation) : { width: 30, height: 15 };
  return { x: element.x, y: element.y, ...size };
}

export function artworkOf(
  { id, content }: DesignElement,
  previous: EditorState['previous'],
): Artwork | undefined {
  const result = renderContent(content);
  return result.ok ? result.value : previous[id];
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  const { design } = state;
  const { elements } = design;

  switch (action.type) {
    case 'open': {
      const next = start(action.design);
      return { ...next, past: remember(state.past, design) };
    }
    case 'set-page': {
      const resized = 'width' in action.page || 'height' in action.page;
      return change(
        state,
        { ...design, ...action.page, ...(resized && { autoSize: false }) },
        `page-${Object.keys(action.page).join()}`,
      );
    }
    case 'fit-page':
      return change(state, fitPage({ ...design, autoSize: true }));
    case 'select':
      return state.selected === action.id ? state : { ...state, selected: action.id, edit: null };
    case 'add': {
      const id = createId();
      const element = placeNew(state, { id, x: 0, y: 0, rotation: 0, content: action.content });
      return { ...change(state, { ...design, elements: [...elements, element] }), selected: id };
    }
    case 'set-content':
      return updateElement(
        state,
        action.id,
        (element) => ({ ...element, content: action.content }),
        `content-${action.id}-${action.key}`,
      );
    case 'move':
      return updateElement(
        state,
        action.id,
        (element) => {
          const { width, height } = boxOf(element, state.previous);
          return {
            ...element,
            x: keepOnPage(action.x, width, design.width),
            y: keepOnPage(action.y, height, design.height),
          };
        },
        `move-${action.id}`,
      );
    case 'rotate':
      return updateElement(state, action.id, (element) => {
        // Turns about the centre.
        const { x, y, width, height } = boxOf(element, state.previous);
        return {
          ...element,
          rotation: ((element.rotation + 90) % 360) as Rotation,
          x: tidy(x + (width - height) / 2),
          y: tidy(y + (height - width) / 2),
        };
      });
    case 'reorder': {
      const from = elements.findIndex(({ id }) => id === action.id);
      const to = from + action.step;
      const element = elements[from];
      if (!element || to < 0 || to >= elements.length) return state;
      const next = elements.toSpliced(from, 1).toSpliced(to, 0, element);
      return change(state, { ...design, elements: next });
    }
    case 'duplicate': {
      const element = elements.find(({ id }) => id === action.id);
      if (!element) return state;
      const copy = { ...element, id: createId(), x: element.x + 3, y: element.y + 3 };
      return { ...change(state, { ...design, elements: [...elements, copy] }), selected: copy.id };
    }
    case 'remove':
      return {
        ...change(state, { ...design, elements: elements.filter(({ id }) => id !== action.id) }),
        selected: null,
      };
    case 'settle': {
      const settled = design.autoSize ? fitPage(design) : design;
      return withPrevious({ ...state, design: settled, edit: null });
    }
    case 'undo': {
      const last = state.past.at(-1);
      if (!last) return state;
      return restore(state, last, state.past.slice(0, -1), [design, ...state.future]);
    }
    case 'redo': {
      const [next, ...future] = state.future;
      if (!next) return state;
      return restore(state, next, remember(state.past, design), future);
    }
  }
}

function updateElement(
  state: EditorState,
  id: string,
  update: (element: DesignElement) => DesignElement,
  key?: string,
): EditorState {
  const elements = state.design.elements.map((element) =>
    element.id === id ? update(element) : element,
  );
  return change(state, { ...state.design, elements }, key);
}

/** Records a change. Without a key, it can always be undone by itself. */
function change(state: EditorState, design: Design, key: string | null = null): EditorState {
  const continues = key !== null && key === state.edit;
  // While something is being dragged the page stays still, and fits its content afterwards.
  const moving = key?.startsWith('move-') ?? false;
  return withPrevious({
    ...state,
    design: design.autoSize && !moving ? fitPage(design) : design,
    past: continues ? state.past : remember(state.past, state.design),
    future: [],
    edit: key,
  });
}

function restore(
  state: EditorState,
  design: Design,
  past: readonly Design[],
  future: readonly Design[],
): EditorState {
  const exists = design.elements.some(({ id }) => id === state.selected);
  return withPrevious({
    ...state,
    design,
    past,
    future,
    edit: null,
    selected: exists ? state.selected : null,
  });
}

function remember(past: readonly Design[], design: Design): readonly Design[] {
  return [...past, design].slice(-MAX_HISTORY);
}

function withPrevious(state: EditorState): EditorState {
  const previous = Object.fromEntries(
    state.design.elements.flatMap((element) => {
      const artwork = artworkOf(element, state.previous);
      return artwork ? [[element.id, artwork]] : [];
    }),
  );
  return { ...state, previous };
}

/** Puts new elements in the middle, or below everything else when the page fits its content. */
function placeNew({ design, previous }: EditorState, element: DesignElement): DesignElement {
  const { width, height } = boxOf(element, previous);
  const bounds = contentBounds(design.elements);
  if (design.autoSize && bounds) {
    return { ...element, x: 0, y: tidy(bounds.y + bounds.height + PLACEMENT_GAP) };
  }
  const x = Math.max(0, (design.width - width) / 2);
  let y = Math.max(0, (design.height - height) / 2);
  // Steps down so that adding twice doesn't hide the first one.
  while (design.elements.some((other) => other.y === tidy(y) && other.x === tidy(x))) y += 4;
  return {
    ...element,
    x: tidy(x),
    y: tidy(Math.min(y, Math.max(0, design.height - KEEP_ON_PAGE))),
  };
}

function keepOnPage(position: number, length: number, page: number): number {
  return tidy(Math.min(page - KEEP_ON_PAGE, Math.max(KEEP_ON_PAGE - length, position)));
}
