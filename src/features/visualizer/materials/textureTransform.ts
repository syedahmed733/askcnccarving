import type { PatternRotation } from '../../../types/visualizer';

export interface Size2 {
  width: number;
  height: number;
}

export interface TextureTransform {
  repeatX: number;
  repeatY: number;
  /** Radians, applied around the texture centre. */
  rotation: number;
}

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 2;

/**
 * How many times a design tile repeats across a surface so that it keeps its
 * real proportions. Surface UVs run 0..1 across the plane's width and height.
 *
 * Three.js applies texture rotation before repeat, so for a 90° pattern the
 * tile's width runs along the surface height and the repeats swap axes.
 */
export function computeTextureTransform(
  surface: Size2,
  tile: Size2,
  scale: number,
  rotation: PatternRotation,
): TextureTransform {
  const tw = tile.width * scale;
  const th = tile.height * scale;
  if (rotation === 90) {
    return { repeatX: surface.height / tw, repeatY: surface.width / th, rotation: Math.PI / 2 };
  }
  return { repeatX: surface.width / tw, repeatY: surface.height / th, rotation: 0 };
}

export function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1;
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}
