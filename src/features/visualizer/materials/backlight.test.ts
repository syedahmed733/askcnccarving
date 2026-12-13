import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { FINISHES } from './finishes';
import { backlitWallColor, ledLitPaint, luminance, MAX_BACKLIT_LUMINANCE, MAX_COVE_LUMINANCE } from './backlight';

describe('ledLitPaint', () => {
  it('keeps the hue of the paint instead of turning it orange', () => {
    const navy = new Color(ledLitPaint('#2c3646'));
    expect(navy.b).toBeGreaterThan(navy.r);
    const sage = new Color(ledLitPaint('#7f8a78'));
    expect(sage.g).toBeGreaterThan(sage.r);
  });

  it('stays below the cove cap on light paints', () => {
    for (const paint of ['#ffffff', '#ece6dc']) {
      expect(luminance(new Color(ledLitPaint(paint)))).toBeLessThanOrEqual(MAX_COVE_LUMINANCE + 0.01);
    }
  });
});

describe('backlitWallColor', () => {
  it('keeps the hue of the wall paint', () => {
    const navy = backlitWallColor('#2c3646');
    expect(navy.b).toBeGreaterThan(navy.g);
    expect(navy.g).toBeGreaterThan(navy.r);
    const sage = backlitWallColor('#7f8a78');
    expect(sage.g).toBeGreaterThan(sage.r);
  });

  it('is brighter than a dark wall paint itself', () => {
    for (const wall of ['#2c3646', '#3b3937', '#7b7168']) {
      expect(luminance(backlitWallColor(wall))).toBeGreaterThan(luminance(new Color(wall)));
    }
  });

  it('stays clearly darker than a cream or white panel face, so the background shows on light paints', () => {
    const face = Math.min(luminance(new Color(FINISHES.cream.color)), luminance(new Color(FINISHES.white.color)));
    for (const wall of ['#ffffff', '#ece6dc', '#c2b8ab']) {
      const l = luminance(backlitWallColor(wall));
      expect(l).toBeLessThanOrEqual(MAX_BACKLIT_LUMINANCE + 1e-9);
      expect(l).toBeLessThan(face * 0.5);
    }
  });

  it('leaves the charcoal feature wall as it was', () => {
    const c = new Color('#3b3937').multiplyScalar(3);
    expect(luminance(backlitWallColor('#3b3937'))).toBeLessThan(MAX_BACKLIT_LUMINANCE);
    expect(luminance(backlitWallColor('#3b3937'))).toBeGreaterThan(luminance(c) * 0.85);
  });
});
