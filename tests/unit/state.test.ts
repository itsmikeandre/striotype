import { describe, expect, it } from 'vitest';
import {
  boxOf,
  createEditorState,
  editorReducer,
  selectedElement,
  type EditorAction,
  type EditorState,
} from '../../src/components/editor/state';
import { createDocument } from '../../src/lib/barcode/defaults';
import { createShape, createText, TEMPLATES } from '../../src/lib/design/templates';
import type { Content } from '../../src/lib/design/types';

const run = (state: EditorState, ...actions: EditorAction[]) =>
  actions.reduce(editorReducer, state);

const barcode = (data: string): Content => ({
  kind: 'barcode',
  document: createDocument('code128', data),
});

function fixedPage(...contents: Content[]): EditorState {
  const state = createEditorState();
  return run(
    state,
    { type: 'remove', id: state.selected ?? '' },
    { type: 'set-page', page: { width: 100, height: 100 } },
    ...contents.map((content): EditorAction => ({ type: 'add', content })),
  );
}

describe('editor state', () => {
  it('starts with one selected barcode on a page of its own size', () => {
    const state = createEditorState();
    const element = selectedElement(state);
    if (!element) throw new Error('Nothing selected.');
    expect(element.content.kind).toBe('barcode');
    const { width, height } = boxOf(element, state.previous);
    expect([state.design.width, state.design.height]).toEqual([width, height]);
  });

  it('resizes the page with a single barcode', () => {
    const state = createEditorState();
    const id = state.selected ?? '';
    const longer = run(state, {
      type: 'set-content',
      id,
      key: 'data',
      content: barcode('A LONGER VALUE'),
    });
    expect(longer.design.width).toBeGreaterThan(state.design.width);
  });

  it('keeps the last good artwork and size while data is invalid', () => {
    const state = createEditorState();
    const id = state.selected ?? '';
    const broken = run(state, { type: 'set-content', id, key: 'data', content: barcode('é') });
    expect(broken.previous[id]?.barcode?.encodedValue).toBe('ITEM-001');
    expect(broken.design.elements[0]).toBeDefined();
  });

  it('adds new items to the middle of the page, without hiding one behind another', () => {
    const state = fixedPage(createShape('rectangle'), createShape('rectangle'));
    const [first, second] = state.design.elements.slice(-2);
    expect(first).toMatchObject({ x: 35, y: 40 });
    expect(second).toMatchObject({ x: 35, y: 44 });
    expect(state.selected).toBe(second?.id);
  });

  it('adds below the barcode when the page follows its content', () => {
    const state = createEditorState();
    const next = run(state, { type: 'add', content: createText('Below') });
    expect(next.design.elements[1]?.y).toBeGreaterThan(state.design.height);
    expect(next.design.height).toBeGreaterThan(state.design.height);
  });

  it('undoes and redoes, joining one drag or run of typing into a single step', () => {
    const start = fixedPage(createText('A'));
    const id = start.selected ?? '';
    const typed = run(
      start,
      { type: 'set-content', id, key: 'text', content: createText('AB') },
      { type: 'set-content', id, key: 'text', content: createText('ABC') },
      { type: 'move', id, x: 1, y: 1 },
      { type: 'move', id, x: 2, y: 2 },
      { type: 'settle' },
      { type: 'move', id, x: 3, y: 3 },
    );
    const position = (state: EditorState) => selectedElement(state)?.x;
    const once = run(typed, { type: 'undo' });
    expect(position(once)).toBe(2);
    const twice = run(once, { type: 'undo' });
    expect(position(twice)).toBe(position(start));
    const thrice = run(twice, { type: 'undo' });
    expect(selectedElement(thrice)?.content).toMatchObject({ text: 'A' });
    const redone = run(thrice, { type: 'redo' }, { type: 'redo' }, { type: 'redo' });
    expect(redone.design).toEqual(typed.design);
  });

  it('can undo opening a template', () => {
    const state = createEditorState();
    const design = TEMPLATES[1]?.create();
    if (!design) throw new Error('No template.');
    const opened = run(state, { type: 'open', design });
    expect(opened.selected).toBeNull();
    expect(run(opened, { type: 'undo' }).design).toBe(state.design);
  });

  it('never lets an item leave the page completely', () => {
    const state = fixedPage(createShape('rectangle'));
    const id = state.selected ?? '';
    expect(selectedElement(run(state, { type: 'move', id, x: -999, y: 999 }))).toMatchObject({
      x: -28,
      y: 98,
    });
  });

  it('turns about the centre and returns after four turns', () => {
    const state = fixedPage(createShape('rectangle'));
    const id = state.selected ?? '';
    const turn: EditorAction = { type: 'rotate', id };
    const once = run(state, turn);
    const element = selectedElement(once);
    if (!element) throw new Error('Nothing selected.');
    expect(boxOf(element, once.previous)).toEqual({ x: 40, y: 35, width: 20, height: 30 });
    expect(selectedElement(run(once, turn, turn, turn))).toEqual(selectedElement(state));
  });

  it('reorders, duplicates and removes', () => {
    const state = fixedPage(createText('A'), createText('B'));
    const [a, b] = state.design.elements.map(({ id }) => id);
    const order = (next: EditorState) => next.design.elements.map(({ id }) => id);
    expect(order(run(state, { type: 'reorder', id: a ?? '', step: 1 }))).toEqual([b, a]);
    expect(run(state, { type: 'reorder', id: b ?? '', step: 1 })).toBe(state);

    const copied = run(state, { type: 'duplicate', id: a ?? '' });
    expect(copied.design.elements).toHaveLength(3);
    expect(new Set(order(copied)).size).toBe(3);
    expect(order(run(copied, { type: 'remove', id: copied.selected ?? '' }))).toEqual([a, b]);
  });
});
