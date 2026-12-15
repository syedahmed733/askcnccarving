import { describe, expect, it } from 'vitest';
import { qualityLevels } from './quality';

describe('qualityLevels', () => {
  it('standard screens: effects off, then on, at pixel ratio 1', () => {
    expect(qualityLevels(1)).toEqual([
      { quality: 'low', dpr: 1 },
      { quality: 'high', dpr: 1 },
    ]);
  });

  it('high-density screens: sharper pixels first, then effects, then full sharpness (at most 2)', () => {
    const expected = [
      { quality: 'low', dpr: 1 },
      { quality: 'low', dpr: 1.5 },
      { quality: 'high', dpr: 1.5 },
      { quality: 'high', dpr: 2 },
    ];
    expect(qualityLevels(2)).toEqual(expected);
    expect(qualityLevels(3)).toEqual(expected);
  });

  it('in-between pixel ratios never go above the screen', () => {
    expect(qualityLevels(1.25)).toEqual([
      { quality: 'low', dpr: 1 },
      { quality: 'low', dpr: 1.25 },
      { quality: 'high', dpr: 1.25 },
    ]);
  });

  it('always starts with the lightest level', () => {
    for (const dpr of [0.5, 1, 1.5, 2, 3]) expect(qualityLevels(dpr)[0]).toEqual({ quality: 'low', dpr: 1 });
  });
});
