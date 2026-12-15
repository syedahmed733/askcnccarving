import { describe, expect, it } from 'vitest';
import { FINISHES, isHexColor, paintColor, paintLabel, PAINTS, resolveFinish } from './finishes';

describe('custom colours', () => {
  it('accepts only #rrggbb', () => {
    expect(isHexColor('#a1B2c3')).toBe(true);
    for (const bad of ['a1b2c3', '#abc', '#a1b2c3ff', 'red', 'url(x)', '', null, 42]) {
      expect(isHexColor(bad)).toBe(false);
    }
  });

  it('paints a wall in a custom colour and labels it', () => {
    expect(paintColor('#123abc')).toBe('#123abc');
    expect(paintLabel('#123abc')).toBe('Custom #123ABC');
    expect(paintColor('sage')).toBe(PAINTS.find((p) => p.id === 'sage')?.color);
    expect(paintLabel('sage')).toBe('Sage');
  });

  it('falls back to the first paint for unknown saved values', () => {
    expect(paintColor('#zzzzzz' as never)).toBe(PAINTS[0].color);
    expect(paintColor('purple' as never)).toBe(PAINTS[0].color);
  });

  it('uses the picked colour for the custom finish on both design kinds', () => {
    for (const kind of ['grill', 'relief'] as const) {
      const f = resolveFinish(kind, 'custom', '#336699');
      expect(f).toMatchObject({ id: 'custom', color: '#336699', roughness: FINISHES.custom.roughness });
    }
    // The shared preset is not modified.
    expect(FINISHES.custom.color).not.toBe('#336699');
  });

  it('keeps preset finishes and falls back when a finish does not apply', () => {
    expect(resolveFinish('grill', 'gold', '#336699')).toBe(FINISHES.gold);
    expect(resolveFinish('grill', 'natural')).toBe(FINISHES.white);
    expect(resolveFinish('relief', 'walnut')).toBe(FINISHES.natural);
    expect(resolveFinish('grill', 'custom', 'not-a-colour').color).toBe(FINISHES.custom.color);
  });
});
