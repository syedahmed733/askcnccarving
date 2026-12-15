/** 'partition' is a freestanding framed screen; it takes cut-out (grill) designs. */
export type SurfaceType = 'wall' | 'ceiling' | 'partition';

export type CategoryId =
  | 'acrylic-grill-work'
  | 'mdf-wave-boards'
  | 'mdf-3d-boards'
  | 'mdf-grill-boards'
  | 'sandstone'
  | '3d-mirror-frames';

export interface Category {
  id: CategoryId;
  name: string;
  shortName: string;
  subTypes: string[];
  order: number;
}

/**
 * How a design is drawn on a room surface.
 * - grill:  cut-out board (alpha mask) with real thickness, mounted off the wall
 *           (MDF grill boards and acrylic grill work)
 * - relief: photo texture with a normal map for depth (3D, wave, sandstone)
 */
export type DesignKind = 'grill' | 'relief';

export interface DesignTexture {
  kind: DesignKind;
  color?: string;
  alpha?: string;
  normal?: string;
  /** Size of one pattern repeat in metres, used only for the preview. */
  tileSize: { width: number; height: number };
  /** 'preview-default' means the catalogue gives no size; the UI must say so. */
  tileSizeSource: 'catalogue' | 'preview-default';
}

export interface Product {
  id: string;
  code: string;
  name: string;
  categoryId: CategoryId;
  material: string | null;
  description: string | null;
  sizes: string[] | null;
  thickness: string[] | null;
  customizable: boolean | null;
  image: string;
  thumb: string;
  imageAspect: number;
  design: DesignTexture | null;
  /** Walls and/or ceiling, from the catalogue. Partitions are decided by design kind (catalogueService). */
  surfaces: SurfaceType[];
  verified: boolean;
  source: { catalogue: string; page: number };
}
