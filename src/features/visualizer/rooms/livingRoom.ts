import type { RoomDefinition, SurfaceDefinition, SurfaceId } from '../../../types/visualizer';

/**
 * Living room modelled on the reference interiors: a tray ceiling with a warm
 * LED cove, fluted walnut columns either side of the feature wall, marble floor.
 * All sizes in metres.
 */
export const LIVING = {
  width: 6, // x
  depth: 5, // z
  height: 3, // tray ceiling (selectable ceiling area)
  dropHeight: 2.8, // underside of the drop-ceiling border; walls end here
  border: 0.55, // drop-ceiling border width
  column: 0.6, // fluted column width on the front wall
  ledGap: 0.04, // LED strip between column and feature wall
} as const;

const { width: W, depth: D, height: H, dropHeight: DH, border: B, column: C, ledGap: G } = LIVING;
const FEATURE_W = W - 2 * C - 2 * G;
const EYE = 1.55;

/**
 * Camera targets stay inside the room, never on a surface plane: a target on
 * the plane makes the camera collision test pull the camera onto the surface.
 */
const INSET = 0.6;

const surfaces: SurfaceDefinition[] = [
  {
    id: 'front-wall',
    label: 'Front Wall',
    type: 'wall',
    size: { width: FEATURE_W, height: DH },
    position: [0, DH / 2, -D / 2],
    rotation: [0, 0, 0],
    defaultPaint: 'taupe',
    cameraView: { position: [0, EYE, 2.0], target: [0, EYE - 0.2, -D / 2 + INSET] },
  },
  {
    id: 'left-wall',
    label: 'Left Wall',
    type: 'wall',
    size: { width: D, height: DH },
    position: [-W / 2, DH / 2, 0],
    rotation: [0, Math.PI / 2, 0],
    defaultPaint: 'greige',
    cameraView: { position: [2.5, EYE, 0.2], target: [-W / 2 + INSET, EYE - 0.2, 0] },
  },
  {
    id: 'right-wall',
    label: 'Right Wall',
    type: 'wall',
    size: { width: D, height: DH },
    position: [W / 2, DH / 2, 0],
    rotation: [0, -Math.PI / 2, 0],
    defaultPaint: 'greige',
    cameraView: { position: [-2.5, EYE, 0.2], target: [W / 2 - INSET, EYE - 0.2, 0] },
  },
  {
    id: 'back-wall',
    label: 'Back Wall',
    type: 'wall',
    size: { width: W, height: DH },
    position: [0, DH / 2, D / 2],
    rotation: [0, Math.PI, 0],
    defaultPaint: 'greige',
    cameraView: { position: [0, EYE, -2.0], target: [0, EYE - 0.2, D / 2 - INSET] },
  },
  {
    id: 'ceiling',
    label: 'Ceiling',
    type: 'ceiling',
    size: { width: W - 2 * B, height: D - 2 * B },
    position: [0, H, 0],
    rotation: [Math.PI / 2, 0, 0],
    defaultPaint: 'ivory',
    cameraView: { position: [0, 1.05, 2.05], target: [0, H - 0.6, -0.3] },
  },
];

export const livingRoom: RoomDefinition = {
  id: 'living-room',
  name: 'Living Room',
  dimensions: { width: W, depth: D, height: H },
  surfaces,
  defaultCamera: { position: [0.45, 1.6, 2.25], target: [0, 1.3, -1.2] },
};

export const SURFACE_IDS: SurfaceId[] = surfaces.map((s) => s.id);

export function getSurface(id: SurfaceId): SurfaceDefinition {
  const s = surfaces.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown surface ${id}`);
  return s;
}
