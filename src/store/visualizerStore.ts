import { create, type StateCreator } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { clampScale } from '../features/visualizer/materials/textureTransform';
import {
  clampPartitionMount,
  clampPartitionSize,
  DEFAULT_PARTITION_MOUNT,
  DEFAULT_PARTITION_SIZE,
  PARTITION_DEFAULT_ALONG,
} from '../features/visualizer/rooms/livingRoom';
import type {
  AppliedDesign,
  DesignConfiguration,
  DesignOptions,
  PartitionMount,
  PartitionSize,
  RoomId,
  SurfaceDesigns,
  SurfaceId,
  SurfacePaints,
  WallPaint,
} from '../types/visualizer';

export type DesignPatch = Partial<Omit<AppliedDesign, 'productId'>>;

export interface VisualizerState {
  roomId: RoomId;
  selectedSurfaceId: SurfaceId | null;
  hoveredSurfaceId: SurfaceId | null;
  surfaces: SurfaceDesigns;
  /** Wall/ceiling paint, independent of the design on that surface. */
  paints: SurfacePaints;
  /** Outside size of the partition frame, metres. */
  partitionSize: PartitionSize;
  /** Wall the partition is joined to and where along it. */
  partitionMount: PartitionMount;

  selectSurface(id: SurfaceId | null): void;
  hoverSurface(id: SurfaceId | null): void;
  /** Applies a design, or replaces the design already on that surface. */
  applyDesign(surfaceId: SurfaceId, productId: string, options: DesignOptions): void;
  updateDesign(surfaceId: SurfaceId, patch: DesignPatch): void;
  removeDesign(surfaceId: SurfaceId): void;
  /** A preset paint or a custom `#rrggbb` colour. */
  setPaint(surfaceId: SurfaceId, paint: WallPaint): void;
  /** Kept within PARTITION_LIMITS. */
  setPartitionSize(size: Partial<PartitionSize>): void;
  /** Kept within PARTITION_ALONG_LIMITS. Moving to another wall without long puts it in that wall's default place. */
  setPartitionMount(mount: Partial<PartitionMount>): void;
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

/** `next`, or `current` when they are the same place, so the camera does not move for nothing. */
const sameMount = (current: PartitionMount, next: PartitionMount) =>
  current.wall === next.wall && current.along === next.along ? current : next;

export const createVisualizerState: StateCreator<VisualizerState> = (set) => ({
  roomId: 'living-room',
  selectedSurfaceId: 'front-wall',
  hoveredSurfaceId: null,
  surfaces: {},
  paints: {},
  partitionSize: DEFAULT_PARTITION_SIZE,
  partitionMount: DEFAULT_PARTITION_MOUNT,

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

  // A wider partition could reach into furniture: it then moves along its wall until it is clear.
  setPartitionSize: (size) =>
    set((s) => {
      const partitionSize = clampPartitionSize({ ...s.partitionSize, ...size });
      return { partitionSize, partitionMount: sameMount(s.partitionMount, clampPartitionMount(s.partitionMount, partitionSize)) };
    }),

  setPartitionMount: (mount) =>
    set((s) => {
      const next = mount.wall ?? s.partitionMount.wall;
      const at = mount.along ?? (next === s.partitionMount.wall ? s.partitionMount.along : PARTITION_DEFAULT_ALONG[next]);
      return { partitionMount: sameMount(s.partitionMount, clampPartitionMount({ wall: next, along: at }, s.partitionSize)) };
    }),

  resetAll: () =>
    set({
      surfaces: {},
      paints: {},
      partitionSize: DEFAULT_PARTITION_SIZE,
      partitionMount: DEFAULT_PARTITION_MOUNT,
      selectedSurfaceId: 'front-wall',
    }),

  loadConfiguration: (config) =>
    set({
      roomId: config.roomId,
      surfaces: { ...config.surfaces },
      paints: { ...config.paints },
      partitionSize: clampPartitionSize(config.partitionSize),
      partitionMount: clampPartitionMount(config.partitionMount, clampPartitionSize(config.partitionSize)),
    }),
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
    partialize: (s) => ({
      roomId: s.roomId,
      surfaces: s.surfaces,
      paints: s.paints,
      partitionSize: s.partitionSize,
      partitionMount: s.partitionMount,
    }),
    migrate: (persisted, version) => migratePersisted(persisted, version) as VisualizerState,
    // Nothing saved yet: start from the showcase room.
    // Rooms saved before the partition could be sized or moved get the default size and place.
    merge: (persisted, current) => {
      if (!persisted) return { ...current, ...SHOWCASE };
      const p = persisted as Partial<VisualizerState>;
      return {
        ...current,
        ...p,
        partitionSize: clampPartitionSize(p.partitionSize),
        partitionMount: clampPartitionMount(p.partitionMount, clampPartitionSize(p.partitionSize)),
      };
    },
  }),
);

export function toConfiguration(
  s: Pick<VisualizerState, 'roomId' | 'surfaces' | 'paints' | 'partitionSize' | 'partitionMount'>,
): DesignConfiguration {
  return {
    version: 2,
    roomId: s.roomId,
    surfaces: s.surfaces,
    paints: s.paints,
    partitionSize: s.partitionSize,
    partitionMount: s.partitionMount,
  };
}
