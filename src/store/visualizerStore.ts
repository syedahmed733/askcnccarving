import { create, type StateCreator } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { clampScale } from '../features/visualizer/materials/textureTransform';
import type {
  AppliedDesign,
  DesignConfiguration,
  DesignOptions,
  PaintId,
  RoomId,
  SurfaceDesigns,
  SurfaceId,
  SurfacePaints,
} from '../types/visualizer';

export type DesignPatch = Partial<Omit<AppliedDesign, 'productId'>>;

export interface VisualizerState {
  roomId: RoomId;
  selectedSurfaceId: SurfaceId | null;
  hoveredSurfaceId: SurfaceId | null;
  surfaces: SurfaceDesigns;
  /** Wall/ceiling paint, independent of the design on that surface. */
  paints: SurfacePaints;

  selectSurface(id: SurfaceId | null): void;
  hoverSurface(id: SurfaceId | null): void;
  /** Applies a design, or replaces the design already on that surface. */
  applyDesign(surfaceId: SurfaceId, productId: string, options: DesignOptions): void;
  updateDesign(surfaceId: SurfaceId, patch: DesignPatch): void;
  removeDesign(surfaceId: SurfaceId): void;
  setPaint(surfaceId: SurfaceId, paint: PaintId): void;
  resetAll(): void;
  loadConfiguration(config: DesignConfiguration): void;
}

/** First visit: a feature wall similar to the reference rooms, so the room never starts empty. */
export const SHOWCASE: Pick<VisualizerState, 'surfaces' | 'paints'> = {
  surfaces: {
    'front-wall': {
      productId: 'ASK-118',
      scale: 1,
      rotation: 0,
      layout: 'panels',
      panelCount: 3,
      finish: 'cream',
      backlight: true,
    },
  },
  paints: { 'front-wall': 'charcoal' },
};

export const createVisualizerState: StateCreator<VisualizerState> = (set) => ({
  roomId: 'living-room',
  selectedSurfaceId: 'front-wall',
  hoveredSurfaceId: null,
  surfaces: {},
  paints: {},

  selectSurface: (id) => set({ selectedSurfaceId: id }),

  hoverSurface: (id) => set((s) => (s.hoveredSurfaceId === id ? s : { hoveredSurfaceId: id })),

  applyDesign: (surfaceId, productId, options) =>
    set((s) => ({
      selectedSurfaceId: surfaceId,
      surfaces: { ...s.surfaces, [surfaceId]: { productId, scale: 1, rotation: 0, ...options } },
    })),

  // Copies `surfaces` with only this surface changed; other surfaces keep the same object.
  updateDesign: (surfaceId, patch) =>
    set((s) => {
      const current = s.surfaces[surfaceId];
      if (!current) return s;
      const next: AppliedDesign = { ...current, ...patch };
      if (patch.scale !== undefined) next.scale = clampScale(patch.scale);
      return { surfaces: { ...s.surfaces, [surfaceId]: next } };
    }),

  removeDesign: (surfaceId) =>
    set((s) => {
      if (!s.surfaces[surfaceId]) return s;
      const surfaces = { ...s.surfaces };
      delete surfaces[surfaceId];
      return { surfaces };
    }),

  setPaint: (surfaceId, paint) => set((s) => ({ paints: { ...s.paints, [surfaceId]: paint } })),

  resetAll: () => set({ surfaces: {}, paints: {}, selectedSurfaceId: 'front-wall' }),

  loadConfiguration: (config) =>
    set({ roomId: config.roomId, surfaces: { ...config.surfaces }, paints: { ...config.paints } }),
});

const V1_DEFAULTS: DesignOptions = { layout: 'full', panelCount: 3, finish: 'white', backlight: false };

/** Product codes changed from "UA-067" to "ASK-067" in version 3. */
const renameCode = (productId: string) => productId.replace(/^UA-/, 'ASK-');

/** Brings a room saved by an older version of the site up to the current format. */
export function migratePersisted(persisted: unknown, version: number): Partial<VisualizerState> {
  const p = (persisted ?? {}) as Partial<VisualizerState>;
  const surfaces: SurfaceDesigns = {};
  for (const [id, d] of Object.entries(p.surfaces ?? {})) {
    if (!d) continue;
    const design = version < 2 ? { ...V1_DEFAULTS, ...d } : d;
    surfaces[id as SurfaceId] = version < 3 ? { ...design, productId: renameCode(design.productId) } : design;
  }
  return { ...p, surfaces, paints: version < 2 ? {} : p.paints };
}

export const useVisualizerStore = create<VisualizerState>()(
  persist(createVisualizerState, {
    name: 'ua-visualizer',
    version: 3,
    storage: createJSONStorage(() => localStorage),
    partialize: (s) => ({ roomId: s.roomId, surfaces: s.surfaces, paints: s.paints }),
    migrate: (persisted, version) => migratePersisted(persisted, version) as VisualizerState,
    // Nothing saved yet: start from the showcase room.
    merge: (persisted, current) =>
      persisted ? { ...current, ...(persisted as Partial<VisualizerState>) } : { ...current, ...SHOWCASE },
  }),
);

export function toConfiguration(
  s: Pick<VisualizerState, 'roomId' | 'surfaces' | 'paints'>,
): DesignConfiguration {
  return { version: 2, roomId: s.roomId, surfaces: s.surfaces, paints: s.paints };
}
