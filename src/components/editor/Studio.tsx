import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { isFontLoaded, type TextFont } from '../../lib/barcode/fonts';
import { SYMBOLOGIES } from '../../lib/barcode/formats';
import { findProblems, renderDesign } from '../../lib/design/render';
import { singleBarcode, TEMPLATES } from '../../lib/design/templates';
import { EditIcon } from '../ui/Icons';
import { Canvas } from './Canvas';
import { Inspector } from './Inspector';
import { SidePanel, type Panel } from './SidePanel';
import { createEditorState, editorReducer, selectedElement } from './state';
import { Toolbar } from './Toolbar';

/** Moves by 1 mm with the arrow keys, 0.1 mm with Alt, and 10 mm with Shift. */
const nudge = (event: KeyboardEvent) => (event.altKey ? 0.1 : event.shiftKey ? 10 : 1);

const ARROWS: Readonly<Record<string, [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export default function Studio() {
  const [state, dispatch] = useReducer(editorReducer, undefined, () => createEditorState());
  const [panel, setPanel] = useState<Panel>('templates');
  // On small screens the settings share one space with the panels.
  const [editing, setEditing] = useState(true);
  const [addedFonts, setAddedFonts] = useState<readonly TextFont[]>([]);
  // The design as last saved or downloaded, to know whether leaving would lose work.
  const [saved, setSaved] = useState(state.design);

  const { design } = state;
  const element = selectedElement(state);
  const result = useMemo(() => renderDesign(design), [design]);
  const rendered = result.ok ? result.value : null;
  const problems = useMemo(() => findProblems(design), [design]);

  // Other pages link to a format or a template, as in /studio#ean13. Only those names are ever
  // read from the address, and nothing from a design is written to it.
  useEffect(() => {
    const name = window.location.hash.slice(1);
    const symbology = SYMBOLOGIES.find((id) => id === name);
    const opened = symbology
      ? singleBarcode(symbology)
      : TEMPLATES.find(({ id }) => id === name)?.create();
    if (!opened) return;
    dispatch({ type: 'open', design: opened });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The address is only known in the browser.
    setSaved(opened);
    setEditing(opened.elements.length === 1);
  }, []);

  const unsaved = state.past.length > 0 && design !== saved;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
    };
  }, [unsaved]);

  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      // Text fields keep their own editing keys.
      if (target.matches('textarea, select, input:not([type=checkbox], [type=radio])')) return;
      const command = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (command && key === 'z') dispatch({ type: event.shiftKey ? 'redo' : 'undo' });
      else if (command && key === 'y') dispatch({ type: 'redo' });
      else if (element && command && key === 'd') dispatch({ type: 'duplicate', id: element.id });
      else if (element && target.closest('.canvas')) {
        const arrow = command ? undefined : ARROWS[event.key];
        if (arrow) {
          const step = nudge(event);
          const { id, x, y } = element;
          dispatch({ type: 'move', id, x: x + arrow[0] * step, y: y + arrow[1] * step });
        } else if (key === 'delete' || key === 'backspace') {
          dispatch({ type: 'remove', id: element.id });
          root.current?.querySelector<HTMLElement>('.canvas-scroll')?.focus();
        } else if (key === 'escape') dispatch({ type: 'select', id: null });
        else return;
      } else return;
      event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key in ARROWS && (event.target as HTMLElement).closest('.canvas')) {
        dispatch({ type: 'settle' });
      }
    };
    const node = root.current;
    node?.addEventListener('keydown', onKeyDown);
    node?.addEventListener('keyup', onKeyUp);
    return () => {
      node?.removeEventListener('keydown', onKeyDown);
      node?.removeEventListener('keyup', onKeyUp);
    };
  }, [element]);

  return (
    <div className="studio" ref={root} data-editing={editing || undefined}>
      <Toolbar
        state={state}
        rendered={rendered}
        problems={problems}
        dispatch={dispatch}
        onSaved={() => {
          setSaved(design);
        }}
        onOpened={(opened) => {
          setSaved(opened);
          setEditing(false);
        }}
        onShowProblem={(id) => {
          dispatch({ type: 'select', id: id || null });
          setEditing(true);
        }}
      />
      <Canvas
        state={state}
        advisories={rendered?.advisories ?? []}
        dispatch={dispatch}
        onEdit={() => {
          setEditing(true);
        }}
      />
      <SidePanel
        state={state}
        panel={panel}
        dispatch={dispatch}
        onPanel={(next) => {
          setPanel(next);
          setEditing(false);
        }}
        onAdded={() => {
          setEditing(true);
        }}
        settingsButton={
          <button
            type="button"
            className="rail-button rail-edit"
            aria-pressed={editing}
            onClick={() => {
              setEditing(true);
            }}
          >
            <EditIcon />
            Edit
          </button>
        }
      />
      <Inspector
        state={state}
        addedFonts={addedFonts.filter(({ id }) => isFontLoaded(id))}
        dispatch={dispatch}
        onAddFont={(font) => {
          setAddedFonts((fonts) => [...fonts, font]);
        }}
      />
    </div>
  );
}
