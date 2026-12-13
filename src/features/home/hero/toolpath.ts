/**
 * A tiny CNC "program": the strokes of a design turned into timed machine moves.
 *
 * Coordinates are board coordinates in scene units: x left→right, y back→front,
 * z = height of the bit tip above the board surface (negative = inside the board).
 */
export type Vec2 = readonly [number, number];
export type Vec3 = readonly [number, number, number];
export type Stroke = readonly Vec2[];

export interface Move {
  from: Vec3;
  to: Vec3;
  /** True while the bit is in the material and the move leaves a groove. */
  cut: boolean;
  t0: number;
  t1: number;
}

export interface Program {
  moves: Move[];
  duration: number;
}

export interface ProgramOptions {
  /** Running time in seconds. Feed rates are scaled so every design takes this long. */
  duration: number;
  /** Bit height for travel moves between strokes. */
  safeZ: number;
  /** Bit height while cutting. */
  cutZ: number;
  /** Start and park position. */
  home: Vec2;
  /** Natural speeds before scaling: cutting feed, travel speed (units/s), plunge time (s). */
  feed?: number;
  rapid?: number;
  plunge?: number;
}

const dist = (a: Vec3, b: Vec3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

export function buildProgram(strokes: readonly Stroke[], o: ProgramOptions): Program {
  const feed = o.feed ?? 0.5;
  const rapid = o.rapid ?? 2;
  const plunge = o.plunge ?? 0.12;
  const raw: { from: Vec3; to: Vec3; cut: boolean; time: number }[] = [];
  let cur: Vec3 = [o.home[0], o.home[1], o.safeZ];
  const push = (to: Vec3, cut: boolean, time?: number) => {
    const d = dist(cur, to);
    if (d === 0) return;
    raw.push({ from: cur, to, cut, time: time ?? d / (cut ? feed : rapid) });
    cur = to;
  };

  for (const s of strokes) {
    if (s.length < 2) continue;
    push([s[0][0], s[0][1], o.safeZ], false);
    push([s[0][0], s[0][1], o.cutZ], false, plunge);
    for (let i = 1; i < s.length; i++) push([s[i][0], s[i][1], o.cutZ], true);
    push([cur[0], cur[1], o.safeZ], false, plunge);
  }
  push([o.home[0], o.home[1], o.safeZ], false);

  const total = raw.reduce((n, m) => n + m.time, 0);
  const k = total > 0 ? o.duration / total : 0;
  let t = 0;
  const moves = raw.map((m) => {
    const t0 = t;
    t += m.time * k;
    return { from: m.from, to: m.to, cut: m.cut, t0, t1: t };
  });
  if (moves.length) moves[moves.length - 1].t1 = o.duration;
  return { moves, duration: o.duration };
}

/** Index of the move running at time t (the first move that ends at or after t). */
export function moveIndexAt(p: Program, t: number): number {
  let lo = 0;
  let hi = p.moves.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (p.moves[mid].t1 < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function pointOn(m: Move, t: number): Vec3 {
  const span = m.t1 - m.t0;
  const a = span > 0 ? Math.min(1, Math.max(0, (t - m.t0) / span)) : 1;
  return [m.from[0] + (m.to[0] - m.from[0]) * a, m.from[1] + (m.to[1] - m.from[1]) * a, m.from[2] + (m.to[2] - m.from[2]) * a];
}

/** Where the bit tip is at time t, and whether it is cutting. */
export function positionAt(p: Program, t: number): { pos: Vec3; cutting: boolean } {
  if (!p.moves.length) return { pos: [0, 0, 0], cutting: false };
  const m = p.moves[moveIndexAt(p, t)];
  return { pos: pointOn(m, t), cutting: m.cut && t > m.t0 && t < m.t1 };
}

/** Calls `cb` for every piece of groove cut between times ta and tb. */
export function forEachCut(p: Program, ta: number, tb: number, cb: (a: Vec2, b: Vec2) => void): void {
  if (tb <= ta || !p.moves.length) return;
  const last = moveIndexAt(p, tb);
  for (let i = moveIndexAt(p, ta); i <= last; i++) {
    const m = p.moves[i];
    if (!m.cut) continue;
    const s = Math.max(ta, m.t0);
    const e = Math.min(tb, m.t1);
    if (e <= s) continue;
    const a = pointOn(m, s);
    const b = pointOn(m, e);
    cb([a[0], a[1]], [b[0], b[1]]);
  }
}
