import { describe, expect, it } from 'vitest';
import { FrameGovernor } from './frameGovernor';

/** Feeds `frames` frames of `ms` each; returns every level change. */
function run(g: FrameGovernor, pattern: number | number[], frames: number, clock: { t: number }): number[] {
  const changes: number[] = [];
  const times = Array.isArray(pattern) ? pattern : [pattern];
  for (let i = 0; i < frames; i++) {
    const ms = times[i % times.length];
    clock.t += ms;
    const c = g.frame(ms, clock.t);
    if (c !== null) changes.push(c);
  }
  return changes;
}

describe('FrameGovernor', () => {
  it('starts at the requested level, clamped to the range', () => {
    expect(new FrameGovernor({ levels: 3, start: 1 }).level).toBe(1);
    expect(new FrameGovernor({ levels: 3, start: 9 }).level).toBe(2);
  });

  it('climbs one level per fast window up to the top', () => {
    const g = new FrameGovernor({ levels: 4, start: 0, windowFrames: 10, settleFrames: 2 });
    const changes = run(g, 16.7, 200, { t: 0 });
    expect(changes).toEqual([1, 2, 3]);
    expect(g.level).toBe(3);
  });

  it('uses the display refresh: a 30 Hz screen running at 30 fps still counts as fast', () => {
    const g = new FrameGovernor({ levels: 2, start: 0, windowFrames: 10, downgradeFps: 20 });
    expect(run(g, 33.3, 40, { t: 0 })).toEqual([1]);
  });

  it('steps down only after slow windows in a row', () => {
    const g = new FrameGovernor({ levels: 3, start: 2, windowFrames: 10, slowWindows: 2 });
    const clock = { t: 0 };
    expect(run(g, 30, 10, clock)).toEqual([]); // one slow window (33 fps): not yet
    expect(run(g, 30, 10, clock)).toEqual([1]); // second in a row
  });

  it('keeps the level in the band between the two thresholds', () => {
    const g = new FrameGovernor({ levels: 3, start: 1, windowFrames: 10 });
    // On a 60 Hz screen frames take one or two refreshes: here 45 fps on average.
    expect(run(g, [16.7, 16.7, 33.3], 300, { t: 0 })).toEqual([]);
    expect(g.level).toBe(1);
  });

  it('does not retry a level that was too slow until its wait is over, and doubles the wait', () => {
    const g = new FrameGovernor({ levels: 2, start: 1, windowFrames: 10, slowWindows: 1, settleFrames: 0, retryAfterMs: 1000 });
    const clock = { t: 0 };
    expect(run(g, 40, 10, clock)).toEqual([0]); // too slow at level 1
    expect(run(g, 16.7, 50, clock)).toEqual([]); // fast again, but level 1 is blocked for 1 s
    clock.t += 1000;
    expect(run(g, 16.7, 10, clock)).toEqual([1]); // wait over: try again
    expect(run(g, 40, 10, clock)).toEqual([0]); // fails again
    clock.t += 1000;
    expect(run(g, 16.7, 20, clock)).toEqual([]); // now blocked for 2 s
    clock.t += 1000;
    expect(run(g, 16.7, 10, clock)).toEqual([1]);
  });

  it('treats long gaps as idle time, not as slow frames', () => {
    const g = new FrameGovernor({ levels: 2, start: 1, windowFrames: 10, slowWindows: 1 });
    const clock = { t: 0 };
    const changes: number[] = [];
    for (let i = 0; i < 50; i++) {
      clock.t += 1500;
      const c = g.frame(1500, clock.t); // one frame every 1.5 s while idle
      if (c !== null) changes.push(c);
    }
    expect(changes).toEqual([]);
    expect(g.level).toBe(1);
  });

  it('stops changing after the change budget', () => {
    const g = new FrameGovernor({ levels: 2, start: 0, windowFrames: 5, settleFrames: 0, slowWindows: 1, retryAfterMs: 0, maxChanges: 3 });
    const clock = { t: 0 };
    const changes = [...run(g, 16.7, 5, clock), ...run(g, 40, 5, clock), ...run(g, 16.7, 5, clock), ...run(g, 40, 5, clock), ...run(g, 16.7, 5, clock)];
    expect(changes).toEqual([1, 0, 1]);
  });
});
