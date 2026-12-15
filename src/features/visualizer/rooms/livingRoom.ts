import type {
  CameraView,
  PartitionMount,
  PartitionSize,
  PartitionWall,
  RoomDefinition,
  SurfaceDefinition,
  SurfaceId,
  Vec3,
} from '../../../types/visualizer';

/**
 * Living room modelled on the reference interiors: a tray ceiling with a warm
 * LED cove, fluted walnut columns either side of the feature wall, marble floor.
 * All sizes in metres.
 */
export const LIVING = {
  width: 6, // x
  /** z. Long enough to step back from the partition and see all of it. */
  depth: 7,
  /** z of the front (feature) wall. The room runs from here towards +z. */
  front: -2.5,
  height: 3, // recessed tray ceiling
  dropHeight: 2.8, // underside of the drop-ceiling border (selectable ceiling area); walls end here
  border: 0.55, // drop-ceiling border width
  column: 0.6, // fluted column width on the front wall
  ledGap: 0.04, // LED strip between column and feature wall
  /**
   * Partition standing on the floor, joined to a wall and standing straight out from it.
   * The customer picks its size (PartitionSize), the wall and where along it (PartitionMount).
   * frame: width of the walnut frame members; depth: thickness of the partition.
   */
  partition: { frame: 0.07, depth: 0.08 },
} as const;

const { width: W, depth: D, height: H, dropHeight: DH, border: B, column: C, ledGap: G, partition: P } = LIVING;

/** z of the front wall, the back wall and the middle of the room. */
export const ROOM_Z = { front: LIVING.front, back: LIVING.front + D, centre: LIVING.front + D / 2 } as const;
const { front: FZ, back: BZ, centre: CZ } = ROOM_Z;

/**
 * Outside size of the partition frame, metres. Width runs from its wall into the room;
 * height goes up to the underside of the drop ceiling.
 */
export const PARTITION_LIMITS = {
  width: { min: 0.6, max: 2.4 },
  height: { min: 1.8, max: DH },
} as const;

export const DEFAULT_PARTITION_SIZE: PartitionSize = { width: 1.1, height: 2.4 };

const clamp = (v: unknown, { min, max }: { min: number; max: number }, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

/** A size within the limits, rounded to whole centimetres. Saved rooms are checked with this. */
export function clampPartitionSize(size: unknown): PartitionSize {
  const s = (size ?? {}) as Partial<PartitionSize>;
  const cm = (v: number) => Math.round(v * 100) / 100;
  return {
    width: cm(clamp(s.width, PARTITION_LIMITS.width, DEFAULT_PARTITION_SIZE.width)),
    height: cm(clamp(s.height, PARTITION_LIMITS.height, DEFAULT_PARTITION_SIZE.height)),
  };
}

const FEATURE_W = W - 2 * C - 2 * G;

/** A piece of furniture: where it stands, and half the size of the floor area it covers (x, z), metres. */
export interface FurniturePlace {
  position: Vec3;
  rotationY: number;
  half: [number, number];
}

/**
 * Where the furniture stands (Furniture.tsx). The floor areas keep the partition out of it; the model
 * sizes were measured from the glTF bounds at the height each is shown. The rug is left out: the
 * partition can stand on it.
 */
export const FURNITURE = {
  // 2.5 m long, turned to run along the left wall; its back is against the wall.
  sofa: { position: [-W / 2 + 0.62, 0, 0.15], rotationY: Math.PI / 2, half: [0.51, 1.25] },
  armchair: { position: [W / 2 - 0.7, 0, 1.9], rotationY: -Math.PI / 2 - 0.35, half: [0.59, 0.6] },
  coffeeTable: { position: [-0.15, 0, 0.2], rotationY: 0, half: [0.56, 0.56] },
  floorLamp: { position: [W / 2 - 0.42, 0, FZ + 0.75], rotationY: 0, half: [0.24, 0.24] },
  sideTable: { position: [W / 2 - 0.4, 0, 1.05], rotationY: 0, half: [0.26, 0.26] },
  plant: { position: [-W / 2 + 0.5, 0, FZ + 0.55], rotationY: 0.6, half: [0.52, 0.52] },
  vaseTall: { position: [-W / 2 + 0.4, 0, 1.75], rotationY: 0, half: [0.1, 0.1] },
} satisfies Record<string, FurniturePlace>;

/** Space kept between the partition and any furniture. */
const FURNITURE_GAP = 0.05;

/** The partition keeps this far from a corner, so it does not run into the next wall. */
const CORNER_CLEARANCE = 0.3;

/**
 * How far along each wall the partition can stand (PartitionMount.along), metres. On the front
 * wall it stays on the feature wall, clear of the fluted columns at either end.
 */
export const PARTITION_ALONG_LIMITS: Record<PartitionWall, { min: number; max: number }> = {
  left: { min: CORNER_CLEARANCE, max: D - CORNER_CLEARANCE },
  right: { min: CORNER_CLEARANCE, max: D - CORNER_CLEARANCE },
  front: { min: W / 2 - FEATURE_W / 2 + 0.15, max: W / 2 + FEATURE_W / 2 - 0.15 },
  back: { min: CORNER_CLEARANCE, max: W - CORNER_CLEARANCE },
};

/**
 * Where the partition goes when it is moved onto a wall: clear of the furniture along it
 * (on the left wall, past the sofa and the tall vase).
 */
export const PARTITION_DEFAULT_ALONG: Record<PartitionWall, number> = { right: 2.15, left: 5.2, front: 1.2, back: 3 };

export const PARTITION_WALLS: PartitionWall[] = ['right', 'left', 'front', 'back'];

export const DEFAULT_PARTITION_MOUNT: PartitionMount = { wall: 'right', along: PARTITION_DEFAULT_ALONG.right };

/**
 * Stretches of the wall (PartitionMount.along, from..to) where a partition of this size would stand
 * in a piece of furniture. Rounded outwards to whole centimetres, so a rounded position never ends up inside.
 */
export function blockedPartitionAlong(size: PartitionSize, wall: PartitionWall): [number, number][] {
  const g = FURNITURE_GAP;
  const t = P.depth / 2 + g;
  const sideWall = wall === 'left' || wall === 'right';
  // Floor the partition covers across the room, from its wall.
  const across: [number, number] = {
    right: [W / 2 - size.width, W / 2],
    left: [-W / 2, -W / 2 + size.width],
    front: [FZ, FZ + size.width],
    back: [BZ - size.width, BZ],
  }[wall] as [number, number];
  const blocked: [number, number][] = [];
  for (const { position: [x, , z], half: [hx, hz] } of Object.values(FURNITURE)) {
    const [a0, a1] = sideWall ? [x - hx, x + hx] : [z - hz, z + hz];
    if (a1 <= across[0] - g || a0 >= across[1] + g) continue; // not in the partition's way
    const [l0, l1] = sideWall ? [z - hz - FZ, z + hz - FZ] : [x - hx + W / 2, x + hx + W / 2];
    blocked.push([Math.floor((l0 - t) * 100) / 100, Math.ceil((l1 + t) * 100) / 100]);
  }
  return blocked;
}

/** The position on the wall nearest `along` that is within the limits and clear of the furniture. */
function nearestFreeAlong(along: number, wall: PartitionWall, size: PartitionSize): number {
  const { min, max } = PARTITION_ALONG_LIMITS[wall];
  const blocked = blockedPartitionAlong(size, wall);
  const free = (v: number) => v >= min && v <= max && blocked.every(([a, b]) => v <= a || v >= b);
  const wanted = Math.round(Math.min(max, Math.max(min, along)) * 100) / 100;
  if (free(wanted)) return wanted;
  // Up against the nearest piece of furniture, or at the end of the wall.
  const options = [min, max, ...blocked.flat()].filter(free);
  if (options.length === 0) return wanted; // nowhere is clear: cannot happen in this room
  return options.reduce((best, v) => (Math.abs(v - wanted) < Math.abs(best - wanted) ? v : best));
}

/**
 * A wall and position on it within the limits and clear of the furniture for a partition of this size,
 * in whole centimetres. A position in a piece of furniture moves to the nearest clear one.
 * Saved rooms are checked with this.
 */
export function clampPartitionMount(mount: unknown, size: PartitionSize = DEFAULT_PARTITION_SIZE): PartitionMount {
  const m = (mount ?? {}) as Partial<PartitionMount>;
  const wall = PARTITION_WALLS.includes(m.wall as PartitionWall) ? (m.wall as PartitionWall) : DEFAULT_PARTITION_MOUNT.wall;
  const along = clamp(m.along, PARTITION_ALONG_LIMITS[wall], PARTITION_DEFAULT_ALONG[wall]);
  return { wall, along: nearestFreeAlong(along, wall, size) };
}

export interface PartitionPlacement {
  /** Centre of the partition. */
  position: Vec3;
  /** Turns the partition's local +x towards its wall and its faces across the room. */
  rotation: Vec3;
  opening: { width: number; height: number };
  /** Direction from the wall into the room, along the width of the partition. */
  intoRoom: Vec3;
}

/** Where a partition of this size stands: one stile against its wall, standing straight out into the room. */
export function partitionPlacement(size: PartitionSize, mount: PartitionMount = DEFAULT_PARTITION_MOUNT): PartitionPlacement {
  const { width: w, height: h } = size;
  const y = h / 2;
  const sideZ = FZ + mount.along;
  const endX = -W / 2 + mount.along;
  const opening = { width: w - 2 * P.frame, height: h - 2 * P.frame };
  switch (mount.wall) {
    case 'right':
      return { position: [W / 2 - w / 2, y, sideZ], rotation: [0, 0, 0], opening, intoRoom: [-1, 0, 0] };
    case 'left':
      return { position: [-W / 2 + w / 2, y, sideZ], rotation: [0, Math.PI, 0], opening, intoRoom: [1, 0, 0] };
    case 'front':
      return { position: [endX, y, FZ + w / 2], rotation: [0, Math.PI / 2, 0], opening, intoRoom: [0, 0, 1] };
    case 'back':
      return { position: [endX, y, BZ - w / 2], rotation: [0, -Math.PI / 2, 0], opening, intoRoom: [0, 0, -1] };
  }
}

/** Vertical field of view of the room camera, degrees. */
export const CAMERA_FOV = 55;

/** Share of the view height the partition fills in its camera view, leaving a margin around it. */
const PARTITION_FILL = 0.72;

/** The camera stays this far inside the walls. */
const CAMERA_WALL_GAP = 0.3;

const CAMERA_BOX = {
  x: [-W / 2 + CAMERA_WALL_GAP, W / 2 - CAMERA_WALL_GAP],
  z: [FZ + CAMERA_WALL_GAP, BZ - CAMERA_WALL_GAP],
};
/**
 * Box the camera and its look-at point must stay in, so orbiting never leaves the room.
 * Vertically it stops below the drop ceiling and above the floor.
 */
export const CAMERA_BOUNDS = {
  min: [CAMERA_BOX.x[0], 0.3, CAMERA_BOX.z[0]],
  max: [CAMERA_BOX.x[1], DH - 0.25, CAMERA_BOX.z[1]],
} as const;

/** A partition on the front or back wall faces along x; on a side wall, along z. */
const facesX = (mount: PartitionMount) => mount.wall === 'front' || mount.wall === 'back';

/** One face of the partition: +1 looks towards +x or +z, -1 the other way. */
export type PartitionFace = 1 | -1;

/** The face of the partition that `point` is in front of. */
export function partitionFaceAt(size: PartitionSize, mount: PartitionMount, point: Vec3): PartitionFace {
  const [x, , z] = partitionPlacement(size, mount).position;
  return (facesX(mount) ? point[0] - x : point[2] - z) >= 0 ? 1 : -1;
}

/** At most this far round from straight in front, so the face is never seen edge-on. */
const MAX_VIEW_ANGLE = (45 * Math.PI) / 180;

/**
 * View of one face of the partition (by default the one with more room in front of it), a little
 * off to the room side so the joint with the wall shows. It looks at the middle of the partition,
 * so orbiting goes round it and shows both faces.
 */
export function partitionCameraView(
  size: PartitionSize,
  mount: PartitionMount = DEFAULT_PARTITION_MOUNT,
  face?: PartitionFace,
): CameraView {
  const { position: c, intoRoom: u } = partitionPlacement(size, mount);
  const [x, y, z] = c;
  const box = CAMERA_BOX;
  // Far enough back that the whole partition, frame included, fits with a margin.
  const want = Math.max(2.6, size.height / PARTITION_FILL / 2 / Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180));
  const alongX = facesX(mount);
  const [lo, hi] = alongX ? box.x : box.z;
  const centre = alongX ? x : z;
  const side = face ?? (hi - centre >= centre - lo ? 1 : -1);
  const room = Math.max(0.1, side > 0 ? hi - centre : centre - lo);
  // About 20° off the front; further round to the room side when the room in front is short.
  // A face close to a wall cannot be seen whole: it is then seen from nearer, not edge-on.
  const a = Math.min(want * 0.94, room);
  const b = Math.min(Math.sqrt(want * want - a * a), a * Math.tan(MAX_VIEW_ANGLE));
  const n = alongX ? [side, 0] : [0, side];
  const clampTo = (v: number, [min, max]: number[]) => Math.min(max, Math.max(min, v));
  return {
    position: [clampTo(x + a * n[0] + b * u[0], box.x), y, clampTo(z + a * n[1] + b * u[2], box.z)],
    target: c,
  };
}
const EYE = 1.55;
const CEILING_GAP = 0.003;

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
    position: [0, DH / 2, FZ],
    rotation: [0, 0, 0],
    defaultPaint: 'taupe',
    paintLightLevel: { high: 0.73, low: 0.73 },
    cameraView: { position: [0, EYE, FZ + 4.5], target: [0, EYE - 0.2, FZ + INSET] },
  },
  {
    id: 'left-wall',
    label: 'Left Wall',
    type: 'wall',
    size: { width: D, height: DH },
    position: [-W / 2, DH / 2, CZ],
    rotation: [0, Math.PI / 2, 0],
    defaultPaint: 'greige',
    paintLightLevel: { high: 0.55, low: 0.55 },
    cameraView: { position: [2.5, EYE, CZ + 0.2], target: [-W / 2 + INSET, EYE - 0.2, CZ] },
  },
  {
    id: 'right-wall',
    label: 'Right Wall',
    type: 'wall',
    size: { width: D, height: DH },
    position: [W / 2, DH / 2, CZ],
    rotation: [0, -Math.PI / 2, 0],
    defaultPaint: 'greige',
    paintLightLevel: { high: 0.33, low: 0.31 },
    cameraView: { position: [-2.5, EYE, CZ + 0.2], target: [W / 2 - INSET, EYE - 0.2, CZ] },
  },
  {
    id: 'back-wall',
    label: 'Back Wall',
    type: 'wall',
    size: { width: W, height: DH },
    position: [0, DH / 2, BZ],
    rotation: [0, Math.PI, 0],
    defaultPaint: 'greige',
    paintLightLevel: { high: 0.38, low: 0.37 },
    cameraView: { position: [0, EYE, BZ - 4.5], target: [0, EYE - 0.2, BZ - INSET] },
  },
  {
    id: 'ceiling',
    label: 'Ceiling',
    type: 'ceiling',
    // The underside of the drop-ceiling border, where the downlights sit. The tray is the hole.
    size: { width: W, height: D },
    hole: { width: W - 2 * B, height: D - 2 * B },
    // Just below the border boxes so the two faces do not z-fight.
    position: [0, DH - CEILING_GAP, CZ],
    rotation: [Math.PI / 2, 0, 0],
    defaultPaint: 'ivory',
    paintLightLevel: { high: 0.16, low: 0.17 },
    cameraView: { position: [0, 1.05, CZ + 2.05], target: [0, H - 0.6, CZ - 0.3] },
  },
  {
    id: 'partition',
    label: 'Partition',
    type: 'partition',
    // At the default size and place. What the customer picks is in the store (partitionSize,
    // partitionMount); PartitionMesh and the camera use partitionPlacement / partitionCameraView with it.
    size: partitionPlacement(DEFAULT_PARTITION_SIZE).opening,
    position: partitionPlacement(DEFAULT_PARTITION_SIZE).position,
    rotation: partitionPlacement(DEFAULT_PARTITION_SIZE).rotation,
    defaultPaint: 'ivory',
    paintLightLevel: { high: 0.65, low: 0.64 },
    cameraView: partitionCameraView(DEFAULT_PARTITION_SIZE),
  },
];

export const livingRoom: RoomDefinition = {
  id: 'living-room',
  name: 'Living Room',
  dimensions: { width: W, depth: D, height: H },
  surfaces,
  // Far enough back that the partition is in the first view, not at the edge.
  defaultCamera: { position: [0.45, 1.6, 3.2], target: [0, 1.3, -1.2] },
};

export const SURFACE_IDS: SurfaceId[] = surfaces.map((s) => s.id);

export function getSurface(id: SurfaceId): SurfaceDefinition {
  const s = surfaces.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown surface ${id}`);
  return s;
}
