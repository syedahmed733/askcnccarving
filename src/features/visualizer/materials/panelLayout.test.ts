import { describe, expect, it } from 'vitest';
import { BORDER_MARGIN, computeBorderBoards, computePanelLayout, MAX_BOARD_LENGTH, PANEL_MARGIN } from './panelLayout';

describe('computeBorderBoards', () => {
  const surface = { width: 6, height: 5 };
  const hole = { width: 4.9, height: 3.9 };
  const boards = computeBorderBoards(surface, hole);
  const box = (b: (typeof boards)[number]) => ({
    l: b.x - b.width / 2,
    r: b.x + b.width / 2,
    t: b.y - b.height / 2,
    btm: b.y + b.height / 2,
  });

  it('splits long bands into sheets no longer than a standard board', () => {
    expect(boards.length).toBe(10); // 3 + 3 along the width, 2 + 2 along the sides
    for (const b of boards) expect(Math.max(b.width, b.height)).toBeLessThanOrEqual(MAX_BOARD_LENGTH);
  });

  it('keeps every board on the border: inside the surface and out of the hole', () => {
    for (const b of boards) {
      const r = box(b);
      expect(r.l).toBeGreaterThanOrEqual(-surface.width / 2 + BORDER_MARGIN - 1e-9);
      expect(r.r).toBeLessThanOrEqual(surface.width / 2 - BORDER_MARGIN + 1e-9);
      expect(r.t).toBeGreaterThanOrEqual(-surface.height / 2 + BORDER_MARGIN - 1e-9);
      expect(r.btm).toBeLessThanOrEqual(surface.height / 2 - BORDER_MARGIN + 1e-9);
      const inHoleX = r.r > -hole.width / 2 && r.l < hole.width / 2;
      const inHoleY = r.btm > -hole.height / 2 && r.t < hole.height / 2;
      expect(inHoleX && inHoleY).toBe(false);
    }
  });

  it('never overlaps two boards', () => {
    for (let i = 0; i < boards.length; i++) {
      for (let j = i + 1; j < boards.length; j++) {
        const a = box(boards[i]);
        const b = box(boards[j]);
        const overlap = a.l < b.r - 1e-9 && b.l < a.r - 1e-9 && a.t < b.btm - 1e-9 && b.t < a.btm - 1e-9;
        expect(overlap).toBe(false);
      }
    }
  });
});

const wall = { width: 4.72, height: 2.8 };
const tall = { width: 1.2, height: 2.4 }; // catalogue grill panel, aspect 1:2

describe('computePanelLayout', () => {
  it('keeps the panel aspect ratio and fits inside the margins', () => {
    const p = computePanelLayout(wall, tall, 3, 1, 0);
    expect(p.width / p.height).toBeCloseTo(0.5);
    expect(p.height).toBeLessThanOrEqual(wall.height - PANEL_MARGIN.top - PANEL_MARGIN.bottom + 1e-9);
    const span = p.xs[2] - p.xs[0] + p.footprint.width;
    expect(span).toBeLessThanOrEqual(wall.width - 2 * PANEL_MARGIN.side + 1e-9);
  });

  it('centres panels on the surface', () => {
    for (const n of [1, 2, 3] as const) {
      const p = computePanelLayout(wall, tall, n, 1, 0);
      expect(p.xs).toHaveLength(n);
      expect(p.xs.reduce((a, b) => a + b, 0) / n).toBeCloseTo(0);
    }
  });

  it('shrinks panels that would not fit side by side', () => {
    const square = { width: 1.2, height: 1.2 };
    const p = computePanelLayout({ width: 3, height: 2.8 }, square, 3, 2, 0);
    expect(p.width).toBeCloseTo(p.height);
    expect(3 * p.width + 2 * p.gap).toBeCloseTo(3 - 2 * PANEL_MARGIN.side);
  });

  it('rotated panels swap their footprint', () => {
    const p = computePanelLayout(wall, tall, 1, 0.5, 90);
    expect(p.footprint.width).toBeCloseTo(p.height);
    expect(p.footprint.height).toBeCloseTo(p.width);
    expect(p.footprint.width).toBeGreaterThan(p.footprint.height);
  });
});
