import type { SurfaceType } from './catalogue';

export type RoomId = 'living-room';

export type SurfaceId = 'front-wall' | 'left-wall' | 'right-wall' | 'back-wall' | 'ceiling' | 'partition';

export type Vec3 = [number, number, number];

export interface CameraView {
  position: Vec3;
  target: Vec3;
}

export interface SurfaceDefinition {
  id: SurfaceId;
  label: string;
  type: SurfaceType;
  /** Customizable area in metres (plane width × height). */
  size: { width: number; height: number };
  /**
   * Opening in the centre of the plane that is not part of the surface, e.g. the
   * recessed tray inside a drop-ceiling border. Designs and paint stay outside it.
   */
  hole?: { width: number; height: number };
  /** Centre of the plane. The plane's local +Z faces into the room. */
  position: Vec3;
  rotation: Vec3;
  defaultPaint: PaintId;
  /**
   * Typical diffuse light on this surface in each render quality (luminance of a white
   * surface, linear). Paint shows its exact colour at this light level; see materials/paint.ts.
   */
  paintLightLevel: PaintLightLevel;
  cameraView: CameraView;
}

/** Measured per surface; see "Calibrating" in materials/paint.ts. */
export interface PaintLightLevel {
  high: number;
  low: number;
}

export interface RoomDefinition {
  id: RoomId;
  name: string;
  dimensions: { width: number; depth: number; height: number };
  surfaces: SurfaceDefinition[];
  defaultCamera: CameraView;
}

export type PatternRotation = 0 | 90;

/** 'panels' = 1–3 feature panels centred on the surface; 'full' = covers the whole surface. */
export type DesignLayout = 'panels' | 'full';
export type PanelCount = 1 | 2 | 3;

/** 'custom' uses the colour in `DesignOptions.finishColor`. */
export type FinishId = 'white' | 'cream' | 'walnut' | 'gold' | 'black' | 'natural' | 'charcoal' | 'custom';

export type PaintId = 'taupe' | 'charcoal' | 'greige' | 'ivory' | 'sage' | 'navy';

/** A colour picked by the customer, as `#rrggbb`. */
export type HexColor = `#${string}`;

/** A preset paint, or a custom colour. */
export type WallPaint = PaintId | HexColor;

export interface DesignOptions {
  layout: DesignLayout;
  panelCount: PanelCount;
  finish: FinishId;
  /** Colour of the 'custom' finish. */
  finishColor?: HexColor;
  /** Warm LED strip behind the panels. */
  backlight: boolean;
}

export interface AppliedDesign extends DesignOptions {
  productId: string;
  /** 1 = preview size as defined for the design. */
  scale: number;
  rotation: PatternRotation;
}

export type SurfaceDesigns = Partial<Record<SurfaceId, AppliedDesign>>;
export type SurfacePaints = Partial<Record<SurfaceId, WallPaint>>;

/** Outside size of the partition frame, metres. */
export interface PartitionSize {
  width: number;
  height: number;
}

/** Wall the partition is joined to. */
export type PartitionWall = 'front' | 'back' | 'left' | 'right';

/** Where the partition stands: joined to a wall, standing straight out from it into the room. */
export interface PartitionMount {
  wall: PartitionWall;
  /**
   * Position of the partition along that wall, metres: distance from the front wall for
   * the left and right walls, from the left wall for the front and back walls.
   */
  along: number;
}

export interface DesignConfiguration {
  version: 2;
  roomId: RoomId;
  surfaces: SurfaceDesigns;
  paints: SurfacePaints;
  /** Missing in configurations made before the partition could be sized: default size. */
  partitionSize?: PartitionSize;
  /** Missing in configurations made before the partition could be moved: on the right wall. */
  partitionMount?: PartitionMount;
}
