import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { inverseNeutralToneMap, MAX_PAINT_PEAK, neutralToneMap, paintRadiance } from './paint';

const toHex = (rgb: [number, number, number]) => `#${new Color().setRGB(...rgb).getHexString()}`;
const linear = (hex: string): [number, number, number] => {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
};

describe('paint colour', () => {
  it('renders the picked colour exactly at the usual light level', () => {
    for (const hex of ['#edeebe', '#ece6dc', '#c2b8ab', '#7b7168', '#7f8a78', '#2c3646', '#3b3937', '#050505', '#000000', '#e85d5d']) {
      expect(toHex(neutralToneMap(inverseNeutralToneMap(linear(hex))))).toBe(hex);
    }
  });

  it('caps the brightest colours just below white instead of needing unbounded light', () => {
    const shown = neutralToneMap(inverseNeutralToneMap([1, 1, 1]));
    expect(Math.max(...shown)).toBeCloseTo(MAX_PAINT_PEAK, 3);
    expect(toHex(shown)).toBe('#f5f5f5');
  });

  it('keeps the light of every paint below the bloom threshold', () => {
    const c = paintRadiance('#ffffff');
    expect(Math.max(c.r, c.g, c.b)).toBeLessThan(1.3);
  });
});
