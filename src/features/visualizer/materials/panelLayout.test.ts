import { describe, expect, it } from 'vitest';
import { computePanelLayout, PANEL_MARGIN } from './panelLayout';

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
