import { describe, expect, it } from 'vitest';
import { clampScale, computeTextureTransform } from './textureTransform';

const wall = { width: 6, height: 3 };
const tile = { width: 1.2, height: 2.4 };

describe('computeTextureTransform', () => {
  it('repeats the tile at its real proportions', () => {
    const t = computeTextureTransform(wall, tile, 1, 0);
    expect(t.repeatX).toBeCloseTo(5);
    expect(t.repeatY).toBeCloseTo(1.25);
    expect(t.rotation).toBe(0);
    // One repeat covers 1.2 m × 2.4 m on the wall, the same aspect as the tile.
    expect(wall.width / t.repeatX / (wall.height / t.repeatY)).toBeCloseTo(tile.width / tile.height);
  });

  it('keeps proportions on surfaces of different sizes', () => {
    const side = computeTextureTransform({ width: 5, height: 3 }, tile, 1, 0);
    expect(5 / side.repeatX).toBeCloseTo(1.2);
    expect(3 / side.repeatY).toBeCloseTo(2.4);
  });

  it('scale makes the pattern larger', () => {
    const t = computeTextureTransform(wall, tile, 2, 0);
    expect(t.repeatX).toBeCloseTo(2.5);
    expect(t.repeatY).toBeCloseTo(0.625);
  });

  it('90° rotation lays the tile width along the surface height', () => {
    const t = computeTextureTransform(wall, tile, 1, 90);
    expect(t.rotation).toBeCloseTo(Math.PI / 2);
    expect(t.repeatX).toBeCloseTo(3 / 1.2);
    expect(t.repeatY).toBeCloseTo(6 / 2.4);
  });
});

describe('clampScale', () => {
  it('limits scale to 0.5–2 and handles bad input', () => {
    expect(clampScale(3)).toBe(2);
    expect(clampScale(0.1)).toBe(0.5);
    expect(clampScale(Number.NaN)).toBe(1);
  });
});
