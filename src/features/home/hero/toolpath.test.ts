import { describe, expect, it } from 'vitest';
import { BOARD, clipStroke, FRAME_DESIGNS } from './designs';
import { buildProgram, forEachCut, positionAt, type Stroke } from './toolpath';

const opts = { duration: 10, safeZ: 0.05, cutZ: -0.002, home: [0, -0.6] as const };
const square: Stroke = [
  [0, 0],
  [0.2, 0],
  [0.2, 0.2],
  [0, 0.2],
  [0, 0],
];
const length = (s: Stroke) => s.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0);

describe('buildProgram', () => {
  it('fits the requested duration, starting and ending at home', () => {
    const p = buildProgram([square], opts);
    expect(p.duration).toBe(10);
    expect(p.moves.at(-1)!.t1).toBe(10);
    expect(positionAt(p, 0).pos).toEqual([0, -0.6, 0.05]);
    expect(positionAt(p, 10).pos).toEqual([0, -0.6, 0.05]);
  });

  it('cuts at cut depth and travels at safe height', () => {
    const p = buildProgram([square], opts);
    for (const m of p.moves) {
      if (m.cut) expect([m.from[2], m.to[2]]).toEqual([-0.002, -0.002]);
    }
    expect(p.moves.filter((m) => !m.cut && m.from[2] === 0.05 && m.to[2] === 0.05).length).toBe(2);
  });
});

describe('forEachCut', () => {
  it('covers each stroke exactly once, however the time is split into frames', () => {
    const p = buildProgram([square], opts);
    let total = 0;
    for (let t = 0; t < p.duration; t += 1 / 60) {
      forEachCut(p, t, Math.min(t + 1 / 60, p.duration), (a, b) => (total += Math.hypot(b[0] - a[0], b[1] - a[1])));
    }
    expect(total).toBeCloseTo(length(square), 6);
  });

  it('does nothing for an empty time span', () => {
    const p = buildProgram([square], opts);
    let calls = 0;
    forEachCut(p, 3, 3, () => calls++);
    expect(calls).toBe(0);
  });
});

describe('clipStroke', () => {
  const box = { x0: -1, x1: 1, y0: -1, y1: 1 };
  it('keeps strokes inside the box unchanged', () => {
    expect(clipStroke(square, box)).toEqual([square]);
  });
  it('trims the outside part of a line at the box edge', () => {
    const [piece] = clipStroke(
      [
        [0, 0],
        [2, 0],
      ],
      box,
    );
    expect(piece).toEqual([
      [0, 0],
      [1, 0],
    ]);
  });
  it('joins the two ends of a closed shape cut by the box into one piece', () => {
    const ring: Stroke = Array.from({ length: 33 }, (_, i) => [Math.cos((i / 32) * Math.PI * 2), Math.sin((i / 32) * Math.PI * 2)]);
    expect(clipStroke(ring, { x0: -2, x1: 0.5, y0: -2, y1: 2 })).toHaveLength(1);
  });
});

describe('FRAME_DESIGNS', () => {
  it('keeps every groove on the sheet, clear of the edges', () => {
    for (const d of FRAME_DESIGNS) {
      for (const s of d.strokes) {
        for (const [x, y] of s) {
          expect(Math.abs(x)).toBeLessThan(BOARD.width / 2 - 0.02);
          expect(Math.abs(y)).toBeLessThan(BOARD.depth / 2 - 0.02);
        }
      }
    }
  });
});
