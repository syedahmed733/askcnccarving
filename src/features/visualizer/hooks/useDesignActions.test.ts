import { describe, expect, it } from 'vitest';
import { catalogueService } from '../../../services/catalogueService';
import type { PartitionWall } from '../../../types/visualizer';
import {
  blockedPartitionAlong,
  CAMERA_FOV,
  clampPartitionMount,
  FURNITURE,
  clampPartitionSize,
  DEFAULT_PARTITION_MOUNT,
  DEFAULT_PARTITION_SIZE,
  getSurface,
  LIVING,
  PARTITION_ALONG_LIMITS,
  PARTITION_DEFAULT_ALONG,
  PARTITION_LIMITS,
  PARTITION_WALLS,
  partitionCameraView,
  partitionFaceAt,
  partitionPlacement,
  ROOM_Z,
} from '../rooms/livingRoom';
import { defaultOptions } from './useDesignActions';

describe('partition', () => {
  it('starts a design as one walnut board filling the frame, lit from behind', () => {
    const product = catalogueService.getProduct('ASK-118')!;
    expect(defaultOptions(product, 'partition')).toEqual({ layout: 'full', panelCount: 1, finish: 'walnut', backlight: true });
  });

  it('is joined to the right wall and stands on the floor at any size', () => {
    expect(getSurface('partition').type).toBe('partition');
    const { frame } = LIVING.partition;
    for (const size of [DEFAULT_PARTITION_SIZE, { width: 0.6, height: 1.8 }, { width: 2.4, height: 2.8 }]) {
      const { position, opening } = partitionPlacement(size);
      expect(position[0] + size.width / 2).toBeCloseTo(LIVING.width / 2); // right stile against the wall
      expect(position[1] - size.height / 2).toBeCloseTo(0); // on the floor
      expect(opening).toEqual({ width: size.width - 2 * frame, height: size.height - 2 * frame });
    }
  });

  it('can be joined to any wall, with one stile against it and placed along it', () => {
    const size = { width: 1.5, height: 2.4 };
    const w = size.width / 2;
    const at = (wall: PartitionWall, along: number) => partitionPlacement(size, { wall, along }).position;
    expect(at('right', 2)).toEqual([LIVING.width / 2 - w, 1.2, ROOM_Z.front + 2]);
    expect(at('left', 2)).toEqual([-LIVING.width / 2 + w, 1.2, ROOM_Z.front + 2]);
    expect(at('front', 1)).toEqual([-LIVING.width / 2 + 1, 1.2, ROOM_Z.front + w]);
    expect(at('back', 1)).toEqual([-LIVING.width / 2 + 1, 1.2, ROOM_Z.back - w]);
    // On the front and back walls it is turned so its faces look along the room's width.
    expect(partitionPlacement(size, { wall: 'front', along: 1 }).rotation[1]).toBeCloseTo(Math.PI / 2);
  });

  it('keeps its place on the wall within the limits, and old saved rooms on the right wall', () => {
    expect(clampPartitionMount(undefined)).toEqual(DEFAULT_PARTITION_MOUNT);
    expect(clampPartitionMount({ wall: 'ceiling', along: 2 })).toEqual({ wall: 'right', along: 2 });
    expect(clampPartitionMount({ wall: 'back', along: 99 })).toEqual({ wall: 'back', along: PARTITION_ALONG_LIMITS.back.max });
    expect(clampPartitionMount({ wall: 'left', along: 'x' })).toEqual({ wall: 'left', along: PARTITION_DEFAULT_ALONG.left });
    expect(clampPartitionMount({ wall: 'front', along: 2.3456 })).toEqual({ wall: 'front', along: 2.35 });
  });

  it('never stands in a piece of furniture, wherever it is put and at any size', () => {
    const t = LIVING.partition.depth / 2;
    for (const wall of PARTITION_WALLS) {
      const { min, max } = PARTITION_ALONG_LIMITS[wall];
      for (const size of [DEFAULT_PARTITION_SIZE, { width: 2.4, height: 2.8 }, { width: 0.6, height: 1.8 }]) {
        for (let along = min - 0.5; along <= max + 0.5; along += 0.01) {
          const mount = clampPartitionMount({ wall, along }, size);
          expect(mount.along).toBeGreaterThanOrEqual(min);
          expect(mount.along).toBeLessThanOrEqual(max);
          // Floor area of the partition, from its centre and which way it faces.
          const [x, , z] = partitionPlacement(size, mount).position;
          const sideWall = wall === 'left' || wall === 'right';
          const [hx, hz] = sideWall ? [size.width / 2, t] : [t, size.width / 2];
          for (const [name, f] of Object.entries(FURNITURE)) {
            const [fx, , fz] = f.position;
            const overlaps = Math.abs(x - fx) < hx + f.half[0] && Math.abs(z - fz) < hz + f.half[1];
            expect(overlaps, `${wall} at ${along.toFixed(2)} m, ${size.width} m wide, hits the ${name}`).toBe(false);
          }
        }
      }
    }
  });

  it('slides up to a piece of furniture and stops', () => {
    // On the right wall, the floor lamp is about 0.5–1.0 m from the front wall.
    const lamp = FURNITURE.floorLamp.position[2] - ROOM_Z.front;
    const [lo, hi] = blockedPartitionAlong(DEFAULT_PARTITION_SIZE, 'right').find(([a, b]) => a < lamp && lamp < b)!;
    const middle = (lo + hi) / 2;
    expect(clampPartitionMount({ wall: 'right', along: middle - 0.01 }).along).toBe(lo);
    expect(clampPartitionMount({ wall: 'right', along: middle + 0.01 }).along).toBe(hi);
    // Every wall's default place is clear.
    for (const wall of PARTITION_WALLS) {
      expect(clampPartitionMount({ wall, along: PARTITION_DEFAULT_ALONG[wall] }).along).toBe(PARTITION_DEFAULT_ALONG[wall]);
    }
  });

  it('frames the whole partition from inside the room and orbits round its middle', () => {
    const tan = Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180);
    for (const wall of PARTITION_WALLS) {
      const { min, max } = PARTITION_ALONG_LIMITS[wall];
      for (const along of [min, PARTITION_DEFAULT_ALONG[wall], max]) {
        const size = { width: 2.4, height: 2.8 };
        const mount = { wall, along };
        const view = partitionCameraView(size, mount);
        expect(view.target).toEqual(partitionPlacement(size, mount).position);
        const [x, , z] = view.position;
        expect(Math.abs(x)).toBeLessThan(LIVING.width / 2);
        expect(z).toBeGreaterThan(ROOM_Z.front);
        expect(z).toBeLessThan(ROOM_Z.back);
        // Far enough away that the full height fits in the view.
        const d = Math.hypot(x - view.target[0], z - view.target[2]);
        expect(2 * d * tan).toBeGreaterThan(size.height);
      }
    }
  });

  it('can show either face, from in front of it and never edge-on', () => {
    const size = DEFAULT_PARTITION_SIZE;
    for (const mount of [DEFAULT_PARTITION_MOUNT, { wall: 'front' as const, along: 1.2 }, { wall: 'back' as const, along: 3 }]) {
      for (const face of [1, -1] as const) {
        const view = partitionCameraView(size, mount, face);
        expect(partitionFaceAt(size, mount, view.position)).toBe(face);
        const [dx, , dz] = view.position.map((v, i) => v - view.target[i]);
        const [normal, sideways] = mount.wall === 'front' || mount.wall === 'back' ? [dx, dz] : [dz, dx];
        // Stands back from the face (on the front wall at 1.2 m, the far face has only 0.9 m to the left wall).
        expect(Math.abs(normal)).toBeGreaterThan(0.85);
        expect(Math.atan2(Math.abs(sideways), Math.abs(normal))).toBeLessThanOrEqual((45 * Math.PI) / 180 + 1e-9);
      }
    }
  });

  it('keeps a custom size within the room and rounds it to centimetres', () => {
    expect(clampPartitionSize({ width: 9, height: 0.2 })).toEqual({
      width: PARTITION_LIMITS.width.max,
      height: PARTITION_LIMITS.height.min,
    });
    expect(clampPartitionSize({ width: 1.2345, height: 2.5 })).toEqual({ width: 1.23, height: 2.5 });
    expect(PARTITION_LIMITS.height.max).toBe(LIVING.dropHeight); // up to the ceiling, not through it
    // Missing or broken saved values fall back to the default size.
    expect(clampPartitionSize(undefined)).toEqual(DEFAULT_PARTITION_SIZE);
    expect(clampPartitionSize({ width: 'wide', height: NaN })).toEqual(DEFAULT_PARTITION_SIZE);
  });
});
