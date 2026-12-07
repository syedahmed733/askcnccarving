import { create } from 'zustand';

/**
 * high: ambient occlusion, floor reflections, all downlights, 6 grill layers.
 * low:  phones/tablets or slow GPUs. Same room and designs, fewer effects.
 */
export type Quality = 'high' | 'low';

function initialQuality(): Quality {
  if (typeof window === 'undefined') return 'high';
  const forced = new URLSearchParams(window.location.search).get('quality');
  if (forced === 'high' || forced === 'low') return forced;
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900 ? 'low' : 'high';
}

export const useQuality = create<{ quality: Quality; locked: boolean; setQuality(q: Quality): void }>((set) => ({
  quality: initialQuality(),
  // A ?quality= URL parameter turns off automatic downgrade (used for screenshots and testing).
  locked: typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('quality'),
  setQuality: (quality) => set((s) => (s.locked ? s : { quality })),
}));
