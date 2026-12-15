import type { Stroke, Vec2 } from './toolpath';

/** The MDF sheet on the machine bed, in scene units (1 unit ≈ 1 m). */
export const BOARD = { width: 1.6, depth: 1.0, thickness: 0.03 } as const;

export interface FrameDesign {
  id: string;
  name: string;
  /** Groove centre lines in board coordinates (x: ±width/2, y: ±depth/2). */
  strokes: Stroke[];
  /** Oval mirror set into the finished frame when it is shown to the viewer. */
  mirror?: { rx: number; ry: number };
}

const TAU = Math.PI * 2;

function ellipse(cx: number, cy: number, rx: number, ry: number, n = 96, wave?: (a: number) => number): Stroke {
  const pts: Vec2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const m = wave ? wave(a) : 1;
    pts.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
  }
  return pts;
}

const circle = (cx: number, cy: number, r: number, n = 40) => ellipse(cx, cy, r, r, n);

/** Rose curve r = cos(kθ): k petals when k is odd, 2k when k is even. */
function rose(cx: number, cy: number, r: number, k: number, rotation = 0, n = 140): Stroke {
  const span = k % 2 ? Math.PI : TAU;
  const pts: Vec2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * span;
    const rr = r * Math.cos(k * a);
    pts.push([cx + rr * Math.cos(a + rotation), cy + rr * Math.sin(a + rotation)]);
  }
  return pts;
}

function roundedRect(w: number, h: number, r: number, n = 10): Stroke {
  const hw = w / 2 - r;
  const hh = h / 2 - r;
  const corners: [number, number, number][] = [
    [hw, hh, 0],
    [-hw, hh, Math.PI / 2],
    [-hw, -hh, Math.PI],
    [hw, -hh, Math.PI * 1.5],
  ];
  const pts: Vec2[] = [];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  pts.push(pts[0]);
  return pts;
}

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Liang–Barsky: the part of segment a→b inside the box, or null. */
function clipSegment(a: Vec2, b: Vec2, box: Box): [Vec2, Vec2] | null {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, a[0] - box.x0],
    [dx, box.x1 - a[0]],
    [-dy, a[1] - box.y0],
    [dy, box.y1 - a[1]],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  const at = (t: number): Vec2 => (t === 0 ? a : t === 1 ? b : [a[0] + dx * t, a[1] + dy * t]);
  return [at(t0), at(t1)];
}

const same = (p: Vec2, q: Vec2) => Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) < 1e-9;

/** Keeps only the parts of a stroke inside the box, split into separate strokes. */
export function clipStroke(s: Stroke, box: Box): Stroke[] {
  const out: Vec2[][] = [];
  let cur: Vec2[] | null = null;
  for (let i = 1; i < s.length; i++) {
    const seg = clipSegment(s[i - 1], s[i], box);
    if (!seg || same(seg[0], seg[1])) {
      cur = null;
      continue;
    }
    if (cur && same(cur[cur.length - 1], seg[0])) cur.push(seg[1]);
    else {
      cur = [seg[0], seg[1]];
      out.push(cur);
    }
  }
  // A closed shape cut by the box: join the last piece to the first one.
  if (out.length > 1 && same(out[out.length - 1].at(-1)!, out[0][0])) {
    const tail = out.pop()!;
    out[0] = [...tail, ...out[0].slice(1)];
  }
  return out;
}

/** Oval mirror frame, as in the 3D Mirror Frames range. */
function mirrorFrame(): FrameDesign {
  const strokes: Stroke[] = [
    ellipse(0, 0, 0.46, 0.28, 120),
    ellipse(0, 0, 0.555, 0.355, 260, (a) => 1 + 0.03 * Math.cos(22 * a)),
    ellipse(0, 0, 0.67, 0.43, 140),
  ];
  const beads = 30;
  for (let i = 0; i < beads; i++) {
    const a = (i / beads) * TAU;
    strokes.push(circle(Math.cos(a) * 0.615, Math.sin(a) * 0.395, 0.013, 20));
  }
  for (const [sx, sy] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const cx = sx * 0.625;
    const cy = sy * 0.355;
    strokes.push(rose(cx, cy, 0.065, 2, Math.PI / 4), circle(cx, cy, 0.012, 16));
  }
  strokes.push(roundedRect(1.48, 0.88, 0.06));
  return { id: 'mirror-frame', name: 'Oval Mirror Frame', strokes, mirror: { rx: 0.452, ry: 0.272 } };
}

/** Interlocking-circle jali, as in the MDF Grill Boards range. */
function jaliPanel(): FrameDesign {
  const s = 0.18;
  const cols = 7;
  const rows = 4;
  const box: Box = { x0: (-cols * s) / 2, x1: (cols * s) / 2, y0: (-rows * s) / 2, y1: (rows * s) / 2 };
  const r = s / 2;
  const strokes: Stroke[] = [roundedRect(box.x1 * 2, box.y1 * 2, 0.001, 1)];
  for (let j = 0; j <= rows; j++) {
    // Serpentine order keeps travel moves short.
    const row: Vec2[] = [];
    for (let i = 0; i <= cols; i++) row.push([box.x0 + i * s, box.y0 + j * s]);
    if (j < rows) for (let i = cols - 1; i >= 0; i--) row.push([box.x0 + (i + 0.5) * s, box.y0 + (j + 0.5) * s]);
    for (const [cx, cy] of j % 2 ? row.reverse() : row) strokes.push(...clipStroke(circle(cx, cy, r, 48), box));
  }
  strokes.push(roundedRect(box.x1 * 2 + 0.08, box.y1 * 2 + 0.08, 0.02), roundedRect(1.48, 0.88, 0.06));
  return { id: 'jali-panel', name: 'Jali Grill Panel', strokes };
}

export const FRAME_DESIGNS: FrameDesign[] = [mirrorFrame(), jaliPanel()];
