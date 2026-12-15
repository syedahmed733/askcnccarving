/**
 * Picks a graphics level from measured frame times. Level 0 is the lightest.
 *
 * Feed it the time between consecutive rendered frames. It looks at windows of frames:
 * - a fast window (close to the display refresh) moves one level up,
 * - slow windows in a row move one level down,
 * - anything in between keeps the level.
 *
 * A level that was too slow is not tried again for `retryAfterMs`, and that wait doubles
 * every time it fails again, so the level settles instead of flipping back and forth.
 * Gaps longer than `idleGapMs` are idle time (on-demand rendering), not slow frames.
 */
export interface GovernorOptions {
  /** Number of levels. */
  levels: number;
  /** Level to start at. */
  start: number;
  /** Frames per window. */
  windowFrames?: number;
  /** Frames ignored after a change while buffers resize and new shaders warm up. */
  settleFrames?: number;
  /** Longer gaps between frames are idle time. */
  idleGapMs?: number;
  /** Frame rate needed to try the next level up (capped at 90% of the display refresh). */
  upgradeFps?: number;
  /** Below this frame rate a window counts as slow. */
  downgradeFps?: number;
  /** Slow windows in a row needed to move down. */
  slowWindows?: number;
  retryAfterMs?: number;
  /** Total level changes allowed. */
  maxChanges?: number;
}

export class FrameGovernor {
  level: number;
  private readonly o: Required<GovernorOptions>;
  private samples: number[] = [];
  private settle = 0;
  private slow = 0;
  private changes = 0;
  /** Shortest frame seen: the display refresh interval. */
  private refreshMs = Infinity;
  /** Level -> time before which it is not tried again, and how often it failed. */
  private blocked = new Map<number, { until: number; failures: number }>();

  constructor(options: GovernorOptions) {
    this.o = {
      windowFrames: 30,
      settleFrames: 8,
      idleGapMs: 200,
      upgradeFps: 55,
      downgradeFps: 40,
      slowWindows: 2,
      retryAfterMs: 30_000,
      maxChanges: 8,
      ...options,
    };
    this.level = Math.max(0, Math.min(options.levels - 1, options.start));
  }

  get canUpgrade(): boolean {
    return this.level < this.o.levels - 1 && this.changes < this.o.maxChanges;
  }

  /** Average frame rate of the last full window, for diagnostics. */
  lastFps = 0;

  /**
   * One rendered frame, `intervalMs` after the previous one, at time `now`.
   * Returns the new level when it changes, otherwise null.
   */
  frame(intervalMs: number, now: number): number | null {
    if (!(intervalMs > 0) || intervalMs > this.o.idleGapMs) {
      this.samples = [];
      return null;
    }
    if (this.settle > 0) {
      this.settle--;
      return null;
    }
    this.refreshMs = Math.min(this.refreshMs, Math.max(intervalMs, 4));
    this.samples.push(intervalMs);
    if (this.samples.length < this.o.windowFrames) return null;

    const mean = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    this.samples = [];
    const fps = 1000 / mean;
    this.lastFps = Math.round(fps);
    const refreshFps = 1000 / this.refreshMs;

    if (fps < this.o.downgradeFps) {
      this.slow++;
      if (this.slow >= this.o.slowWindows && this.level > 0 && this.changes < this.o.maxChanges) {
        const failed = this.level;
        const prev = this.blocked.get(failed);
        const failures = (prev?.failures ?? 0) + 1;
        this.blocked.set(failed, { until: now + this.o.retryAfterMs * 2 ** (failures - 1), failures });
        return this.change(failed - 1);
      }
      return null;
    }
    this.slow = 0;

    const needed = Math.min(this.o.upgradeFps, refreshFps * 0.9);
    if (fps >= needed && this.canUpgrade) {
      const next = this.level + 1;
      const block = this.blocked.get(next);
      if (!block || now >= block.until) return this.change(next);
    }
    return null;
  }

  private change(level: number): number {
    this.level = level;
    this.changes++;
    this.settle = this.o.settleFrames;
    this.slow = 0;
    this.samples = [];
    return level;
  }
}
