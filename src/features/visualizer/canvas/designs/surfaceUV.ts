import type { BufferGeometry } from 'three';
import type { Size2 } from '../../materials/textureTransform';

/**
 * Rewrites a board's UVs so its texture lines up as if every board were cut
 * from one sheet covering the whole surface. The board is centred at `offset`
 * on the surface; its geometry is in its own local x/y.
 */
export function mapToSurfaceUV(geometry: BufferGeometry, offset: { x: number; y: number }, surface: Size2): BufferGeometry {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + offset.x) / surface.width + 0.5, (pos.getY(i) + offset.y) / surface.height + 0.5);
  }
  uv.needsUpdate = true;
  return geometry;
}
