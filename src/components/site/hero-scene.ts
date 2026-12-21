/**
 * The homepage's 3D scene: thousands of fine points in the brand spectrum that gather into the
 * Striotype mark, its seven bars given depth, then flow in turn into the outlines of other kinds
 * of symbol: a linear barcode, a square matrix code, a stacked code and a bullseye code. Every
 * shape is decoration made from a fixed pseudo-random pattern; none of them encodes anything.
 *
 * - On arrival the points drift in from a loose cloud and settle into the mark.
 * - Hover: points near the pointer are pushed aside and spring back once it moves on, and the
 *   whole form turns gently towards the pointer.
 * - Click or tap: a pulse runs out through the points from where it landed.
 * - Scroll: the points loosen and drift as the hero leaves the screen, and gather again on return.
 *
 * People who prefer reduced motion get a single still frame of the gathered mark. The scene
 * pauses whenever it is off screen or the tab is hidden.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  PerspectiveCamera,
  Plane,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { MARK_BARS, MARK_SIZE } from '../../lib/brand';

/** World units per mark unit; the mark is 16 units square. */
const UNIT = 0.25;
/** How deep the bars are, in mark units. */
const DEPTH = 3;
const GAP = 1;
const RADIUS = 0.75;
const SPECTRUM = ['#20c9b5', '#6187f5', '#a578ea'].map((hex) => new Color(hex));

/** A small, fixed pseudo-random sequence, so the form is the same on every visit. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function spectrumAt(t: number): Color {
  const [a, b, c] = SPECTRUM as [Color, Color, Color];
  return t < 0.48 ? a.clone().lerp(b, t / 0.48) : b.clone().lerp(c, (t - 0.48) / 0.52);
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The seven bars of the mark, in world units, centred on the origin. */
function mark(): Box[] {
  const total = MARK_BARS.reduce((sum, bar) => sum + bar.width, 0) + GAP * (MARK_BARS.length - 1);
  let x = -total / 2;
  return MARK_BARS.map(({ width, height }) => {
    const box = {
      x: x * UNIT,
      y: (-height / 2) * UNIT,
      width: width * UNIT,
      height: height * UNIT,
    };
    x += width + GAP;
    return box;
  });
}

/** A run of bars and spaces, each one to three modules wide, between fixed guards. */
function linear(): Box[] {
  const next = random(31);
  const modules: number[] = [1, 1, 1];
  while (modules.length < 52) modules.push(1 + Math.floor(next() * 3));
  modules.push(1, 1, 1);
  const total = modules.reduce((sum, m) => sum + m, 0);
  const module = 4.4 / total;
  const boxes: Box[] = [];
  let x = -2.2;
  modules.forEach((m, i) => {
    const guard = i < 3 || i >= modules.length - 3;
    if (i % 2 === 0) {
      boxes.push({ x, y: guard ? -1.75 : -1.5, width: m * module, height: guard ? 3.25 : 3 });
    }
    x += m * module;
  });
  return boxes;
}

/** Dark cells of a square grid, as boxes; `dark` decides each cell. */
function grid(size: number, cell: number, dark: (column: number, row: number) => boolean): Box[] {
  const half = (size * cell) / 2;
  const boxes: Box[] = [];
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (!dark(column, row)) continue;
      boxes.push({
        x: column * cell - half,
        y: half - (row + 1) * cell,
        width: cell,
        height: cell,
      });
    }
  }
  return boxes;
}

/** A square matrix code: three corner squares and a scatter of cells. */
function matrix(): Box[] {
  const next = random(41);
  const size = 21;
  const finder = (c: number, r: number) => {
    const d = Math.max(Math.abs(c - 3), Math.abs(r - 3));
    return d === 3 || d <= 1;
  };
  return grid(size, 0.19, (c, r) => {
    if (c < 8 && r < 8) return c < 7 && r < 7 && finder(c, r);
    if (c >= size - 8 && r < 8) return c >= size - 7 && r < 7 && finder(c - (size - 7), r);
    if (c < 8 && r >= size - 8) return c < 7 && r >= size - 7 && finder(c, r - (size - 7));
    if (r === 6) return c % 2 === 0;
    if (c === 6) return r % 2 === 0;
    return next() < 0.5;
  });
}

/** A stacked code: rows of short bars between fixed start and stop patterns. */
function stacked(): Box[] {
  const next = random(53);
  const rows = 7;
  const rowHeight = 0.36;
  const gap = 0.06;
  const width = 4.6;
  const columns = 68;
  const module = width / columns;
  const top = (rows * (rowHeight + gap)) / 2;
  const boxes: Box[] = [];
  for (let row = 0; row < rows; row++) {
    const y = top - (row + 1) * (rowHeight + gap);
    const pattern = [8, 1, 1, 1, 1, 1, 1, 3];
    while (pattern.reduce((sum, m) => sum + m, 0) < columns - 9) {
      pattern.push(1 + Math.floor(next() * 3));
    }
    pattern.push(7);
    let x = -width / 2;
    pattern.forEach((m, i) => {
      if (i % 2 === 0) boxes.push({ x, y, width: m * module, height: rowHeight });
      x += m * module;
    });
  }
  return boxes;
}

/** A bullseye code: square rings at the centre, small corner marks, then a scatter of cells. */
function bullseye(): Box[] {
  const next = random(67);
  const size = 19;
  const middle = (size - 1) / 2;
  return grid(size, 0.21, (c, r) => {
    const d = Math.max(Math.abs(c - middle), Math.abs(r - middle));
    if (d <= 5) return d % 2 === 1 || d === 0;
    if (d === 6)
      return (c === middle - 6 && r === middle - 6) || (c === middle + 6 && r === middle - 6);
    return next() < 0.5;
  });
}

/**
 * Points spread over the surfaces of the boxes, in proportion to each face's area, so a shape
 * reads evenly. The front face gets more, as that is the face people see. Points are ordered from
 * left to right, so that between shapes each one travels a short way.
 */
function sample(boxes: Box[], depthUnits: number, count: number, seed: number): Float32Array {
  const next = random(seed);
  const depth = depthUnits * UNIT;
  const faces: { area: number; place: (u: number, v: number) => [number, number, number] }[] = [];
  for (const { x, y, width: w, height: h } of boxes) {
    const z0 = -depth / 2;
    const z1 = depth / 2;
    faces.push(
      { area: w * h * 1.6, place: (u, v) => [x + u * w, y + v * h, z1] },
      { area: w * h * 0.5, place: (u, v) => [x + u * w, y + v * h, z0] },
      { area: depth * h, place: (u, v) => [x, y + v * h, z0 + u * depth] },
      { area: depth * h, place: (u, v) => [x + w, y + v * h, z0 + u * depth] },
      { area: w * depth, place: (u, v) => [x + u * w, y + h, z0 + v * depth] },
      { area: w * depth, place: (u, v) => [x + u * w, y, z0 + v * depth] },
    );
  }
  // Cumulative areas, for a quick search when picking a face.
  const cumulative: number[] = [];
  let total = 0;
  for (const face of faces) cumulative.push((total += face.area));
  const placed: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const pick = next() * total;
    let low = 0;
    let high = cumulative.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if ((cumulative[mid] ?? 0) < pick) low = mid + 1;
      else high = mid;
    }
    const face = faces[low];
    if (face) placed.push(face.place(next(), next()));
  }
  placed.sort((a, b) => a[0] - b[0]);
  const out = new Float32Array(count * 3);
  placed.forEach((point, i) => {
    out.set(point, i * 3);
  });
  return out;
}

/** The colour of each point, by how far across its shape it sits. */
function tones(home: Float32Array, count: number): Float32Array {
  let left = Infinity;
  let right = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = home[i * 3] ?? 0;
    left = Math.min(left, x);
    right = Math.max(right, x);
  }
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const colour = spectrumAt(((home[i * 3] ?? 0) - left) / Math.max(0.001, right - left));
    out.set([colour.r, colour.g, colour.b], i * 3);
  }
  return out;
}

/** How long each shape holds, and how long points take to set off across the shape. */
const HOLD = 5200;
const SWEEP = 700;

const VERTEX = /* glsl */ `
  attribute vec3 tone;
  uniform float size;
  varying vec3 vTone;
  void main() {
    vTone = tone;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size / -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec3 vTone;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(vTone, smoothstep(0.5, 0.3, d));
  }
`;

export function startHeroScene(canvas: HTMLCanvasElement, still: boolean): () => void {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  const ratio = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(ratio);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 200);

  // Fewer points on smaller screens: the form still reads, and phones stay cool.
  const area = canvas.clientWidth * canvas.clientHeight;
  const count = Math.round(Math.min(9000, Math.max(3500, area / 45)));
  const shapes = [
    sample(mark(), DEPTH, count, 11),
    sample(linear(), 1.6, count, 12),
    sample(matrix(), 1.2, count, 13),
    sample(stacked(), 1.4, count, 14),
    sample(bullseye(), 1.2, count, 15),
  ];
  const first = shapes[0] ?? new Float32Array(count * 3);
  const home = first.slice();
  const tone = tones(first, count);
  const toneTarget = tone.slice();
  /** When each point leaves for the next shape; Infinity once it has. */
  const leave = new Float32Array(count).fill(Infinity);
  let shape = 0;
  let target = first;

  const next = random(23);
  const position = new Float32Array(count * 3);
  const velocity = new Float32Array(count * 3);
  const delay = new Float32Array(count);
  const drift = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // Start in a loose cloud around the mark.
    const theta = next() * Math.PI * 2;
    const phi = Math.acos(next() * 2 - 1);
    const reach = 3 + next() * 3;
    position[i * 3] = Math.sin(phi) * Math.cos(theta) * reach;
    position[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * reach * 0.8;
    position[i * 3 + 2] = Math.cos(phi) * reach;
    delay[i] = next() * 600;
    // Where each point wanders when the hero scrolls away.
    drift[i * 3] = (next() - 0.5) * 3;
    drift[i * 3 + 1] = next() * 2.5;
    drift[i * 3 + 2] = (next() - 0.5) * 3;
  }
  if (still) position.set(home);

  const geometry = new BufferGeometry();
  const attribute = new BufferAttribute(position, 3);
  geometry.setAttribute('position', attribute);
  const toneAttribute = new BufferAttribute(tone, 3);
  geometry.setAttribute('tone', toneAttribute);
  const size = { value: 0 };
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { size },
    transparent: true,
    depthWrite: false,
  });
  const points = new Points(geometry, material);
  points.rotation.set(-0.12, -0.38, 0);
  scene.add(points);

  const state = {
    pointer: null as Vector3 | null,
    tilt: new Vector2(),
    aim: new Vector2(),
    scroll: 0,
    pulses: [] as { at: Vector3; time: number }[],
    started: 0,
    previous: 0,
    /** Time spent visible, so shapes don't race ahead while the scene is paused. */
    clock: 0,
    changed: 0,
  };

  // The words sit over the canvas, so listen on the whole hero.
  const surface: HTMLElement = canvas.closest('section') ?? canvas;
  const raycaster = new Raycaster();
  const plane = new Plane();
  const hit = new Vector3();
  const normal = new Vector3();

  /** Where the pointer meets the mark's front, in the mark's own coordinates. */
  const project = (clientX: number, clientY: number): Vector3 | null => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
    points.updateMatrixWorld();
    normal.set(0, 0, 1).applyQuaternion(points.quaternion);
    plane.setFromNormalAndCoplanarPoint(normal, points.position);
    if (!raycaster.ray.intersectPlane(plane, hit)) return null;
    return points.worldToLocal(hit.clone());
  };

  const onMove = (event: PointerEvent) => {
    state.pointer = project(event.clientX, event.clientY);
    const rect = surface.getBoundingClientRect();
    state.aim.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      ((event.clientY - rect.top) / rect.height) * 2 - 1,
    );
  };
  const onDown = (event: PointerEvent) => {
    if (event.target instanceof Element && event.target.closest('a, button')) return;
    const at = project(event.clientX, event.clientY);
    if (at && Math.abs(at.x) < 4 && Math.abs(at.y) < 4) {
      state.pulses = [...state.pulses, { at, time: performance.now() }].slice(-3);
    }
  };
  const onLeave = () => {
    state.pointer = null;
    state.aim.set(0, 0);
  };
  const onScroll = () => {
    const rect = surface.getBoundingClientRect();
    state.scroll = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height)));
  };

  const update = (time: number) => {
    const elapsed = time - state.started;
    const step = Math.min(2, Math.max(0.5, (time - (state.previous || time - 16.7)) / 16.7));
    state.previous = time;
    const loose = state.scroll * state.scroll;
    const pointer = state.pointer;
    const now = performance.now();
    state.pulses = state.pulses.filter((pulse) => now - pulse.time < 1800);
    const damping = 0.88 ** step;

    // Move on to the next shape, with points setting off from left to right.
    state.clock += step * 16.7;
    if (state.clock - state.changed > HOLD + (shape === 0 ? 1200 : 0)) {
      state.changed = state.clock;
      shape = (shape + 1) % shapes.length;
      target = shapes[shape] ?? first;
      toneTarget.set(tones(target, count));
      for (let i = 0; i < count; i++) leave[i] = state.clock + (i / count) * SWEEP;
    }

    for (let i = 0; i < count; i++) {
      const j = i * 3;
      if (state.clock >= (leave[i] ?? Infinity)) {
        leave[i] = Infinity;
        home[j] = target[j] ?? 0;
        home[j + 1] = target[j + 1] ?? 0;
        home[j + 2] = target[j + 2] ?? 0;
      }
      const hx = (home[j] ?? 0) + (drift[j] ?? 0) * loose;
      const hy = (home[j + 1] ?? 0) + (drift[j + 1] ?? 0) * loose;
      const hz = (home[j + 2] ?? 0) + (drift[j + 2] ?? 0) * loose;
      const px = position[j] ?? 0;
      const py = position[j + 1] ?? 0;
      const pz = position[j + 2] ?? 0;
      let vx = velocity[j] ?? 0;
      let vy = velocity[j + 1] ?? 0;
      let vz = velocity[j + 2] ?? 0;

      // Spring home, held back until each point's turn on arrival.
      const spring = elapsed > (delay[i] ?? 0) ? 0.012 * step : 0;
      vx += (hx - px) * spring;
      vy += (hy - py) * spring;
      vz += (hz - pz) * spring;

      if (pointer) {
        const dx = px - pointer.x;
        const dy = py - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < RADIUS * RADIUS) {
          const d = Math.sqrt(d2) || 0.001;
          const push = (1 - d / RADIUS) ** 2 * 0.045 * step;
          vx += (dx / d) * push;
          vy += (dy / d) * push;
          vz += push * 1.2;
        }
      }

      for (const pulse of state.pulses) {
        const age = (now - pulse.time) / 1000;
        const dx = px - pulse.at.x;
        const dy = py - pulse.at.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        const front = Math.exp(-((d - age * 3.2) ** 2) / 0.08) * Math.max(0, 1 - age / 1.6);
        vx += (dx / d) * front * 0.02 * step;
        vy += (dy / d) * front * 0.02 * step;
        vz += front * 0.03 * step;
      }

      vx *= damping;
      vy *= damping;
      vz *= damping;
      position[j] = px + vx * step;
      position[j + 1] = py + vy * step;
      position[j + 2] = pz + vz * step;
      velocity[j] = vx;
      velocity[j + 1] = vy;
      velocity[j + 2] = vz;
    }
    attribute.needsUpdate = true;
    for (let k = 0; k < tone.length; k++) {
      const t = tone[k] ?? 0;
      tone[k] = t + ((toneTarget[k] ?? 0) - t) * 0.05 * step;
    }
    toneAttribute.needsUpdate = true;

    // Turn gently towards the pointer.
    state.tilt.lerp(state.aim, 0.04);
    points.rotation.y = -0.38 + state.tilt.x * 0.3;
    points.rotation.x = -0.12 + state.tilt.y * 0.16;
  };

  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    const span = 2 * Math.tan((camera.fov * Math.PI) / 360);
    const extent = MARK_SIZE * UNIT * 1.55;
    const distance = Math.max(extent / (span * camera.aspect), extent / span);
    camera.position.set(0, 0, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    // Point size in pixels at the camera's distance, scaled with the canvas.
    const pixels = Math.min(3.2, Math.max(2, clientHeight / 240));
    size.value = pixels * ratio * distance;
  };

  let frame = 0;
  let visible = true;
  const loop = (time: number) => {
    if (state.started === 0) state.started = time;
    update(time);
    renderer.render(scene, camera);
    frame = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
  };
  const resume = () => {
    if (!still && frame === 0 && visible && !document.hidden) {
      state.previous = 0;
      frame = requestAnimationFrame(loop);
    }
  };

  const observer = new ResizeObserver(() => {
    resize();
    if (still) renderer.render(scene, camera);
  });
  observer.observe(canvas);
  resize();

  const seen = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    resume();
  });

  if (still) {
    renderer.render(scene, camera);
  } else {
    surface.addEventListener('pointermove', onMove);
    surface.addEventListener('pointerdown', onDown);
    surface.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', resume);
    seen.observe(canvas);
    resume();
  }

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    seen.disconnect();
    surface.removeEventListener('pointermove', onMove);
    surface.removeEventListener('pointerdown', onDown);
    surface.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', resume);
    geometry.dispose();
    material.dispose();
    renderer.dispose();
  };
}
