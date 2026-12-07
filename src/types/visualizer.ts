import type { SurfaceType } from './catalogue';

export type RoomId = 'living-room';

export type SurfaceId = 'front-wall' | 'left-wall' | 'right-wall' | 'back-wall' | 'ceiling';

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
  /** Centre of the plane. The plane's local +Z faces into the room. */
  position: Vec3;
  rotation: Vec3;
  defaultPaint: PaintId;
  cameraView: CameraView;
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

export type FinishId = 'white' | 'cream' | 'walnut' | 'gold' | 'black' | 'natural' | 'charcoal';

export type PaintId = 'taupe' | 'charcoal' | 'greige' | 'ivory' | 'sage' | 'navy';

export interface DesignOptions {
  layout: DesignLayout;
  panelCount: PanelCount;
  finish: FinishId;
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
export type SurfacePaints = Partial<Record<SurfaceId, PaintId>>;

export interface DesignConfiguration {
  version: 2;
  roomId: RoomId;
  surfaces: SurfaceDesigns;
  paints: SurfacePaints;
}
