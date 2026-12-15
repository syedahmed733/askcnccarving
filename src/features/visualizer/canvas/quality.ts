import { create } from 'zustand';

/**
 * Effects, as two sets:
 * high: ambient occlusion, multisampled anti-aliasing, floor reflections, 10 grill layers.
 * low:  the same room, lights and designs, without those (4 grill layers).
 * Both use the same lights, so moving between them never recompiles the room's shaders.
 */
export type Quality = 'high' | 'low';

/** One step of graphics quality: an effects set and a pixel ratio. */
export interface QualityLevel {
  quality: Quality;
  dpr: number;
}

/**
 * Steps from lightest to richest for a screen with this pixel ratio. Sharper pixels come
 * before effects on high-density screens, where a pixel ratio of 1 looks soft.
 */
export function qualityLevels(devicePixelRatio: number): QualityLevel[] {
  const max = Math.min(2, Math.max(1, devicePixelRatio));
  const mid = Math.min(1.5, max);
  const levels: QualityLevel[] = [{ quality: 'low', dpr: 1 }];
  if (mid > 1) levels.push({ quality: 'low', dpr: mid });
  levels.push({ quality: 'high', dpr: mid });
  if (max > mid) levels.push({ quality: 'high', dpr: max });
  return levels;
}

interface QualityState extends QualityLevel {
  levels: QualityLevel[];
  level: number;
  /** Set by a ?quality= URL parameter: no automatic changes (screenshots and testing). */
  locked: boolean;
  setLevel(level: number): void;
}

function initial(): Pick<QualityState, 'levels' | 'level' | 'locked'> {
  const levels = qualityLevels(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);
  const forced = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('quality');
  if (forced === 'high') return { levels, level: levels.length - 1, locked: true };
  if (forced === 'low') return { levels, level: 0, locked: true };
  // Every device starts light; QualityGovernor moves up while the frame rate allows it.
  return { levels, level: 0, locked: false };
}

const start = initial();

export const useQuality = create<QualityState>((set) => ({
  ...start,
  ...start.levels[start.level],
  setLevel: (level) =>
    set((s) => {
      const next = Math.max(0, Math.min(s.levels.length - 1, level));
      return s.locked || next === s.level ? s : { level: next, ...s.levels[next] };
    }),
}));
