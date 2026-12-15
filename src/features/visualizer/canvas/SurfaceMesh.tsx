import { Suspense, useEffect, useMemo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { DoubleSide, type BufferGeometry, Path, PlaneGeometry, Shape, ShapeGeometry } from 'three';
import { catalogueService } from '../../../services/catalogueService';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { SurfaceDefinition, SurfaceId } from '../../../types/visualizer';
import { paintColor } from '../materials/finishes';
import type { Size2 } from '../materials/textureTransform';
import { COLLIDER_FLAG } from './CameraRig';
import { DesignLayer } from './DesignLayer';
import { usePaintMaterial } from './usePaintMaterial';
import { SurfaceHighlight } from './SurfaceHighlight';

/** A pointer that moved further than this between down and up was a camera drag, not a click. */
const CLICK_MOVE_TOLERANCE_PX = 6;

/** The surface plane, or a rectangular frame when the surface has a hole in the middle. */
function surfaceGeometry(size: Size2, hole?: Size2): BufferGeometry {
  if (!hole) return new PlaneGeometry(size.width, size.height);
  const w = size.width / 2;
  const h = size.height / 2;
  const outer = new Shape().moveTo(-w, -h).lineTo(w, -h).lineTo(w, h).lineTo(-w, h).closePath();
  const hw = hole.width / 2;
  const hh = hole.height / 2;
  outer.holes.push(new Path().moveTo(-hw, -hh).lineTo(-hw, hh).lineTo(hw, hh).lineTo(hw, -hh).closePath());
  return new ShapeGeometry(outer);
}

/** Click to select, hover to highlight. Spread onto the mesh that stands for the surface. */
export function useSurfacePointer(id: SurfaceId) {
  const selectSurface = useVisualizerStore((s) => s.selectSurface);
  const hoverSurface = useVisualizerStore((s) => s.hoverSurface);
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (e.delta > CLICK_MOVE_TOLERANCE_PX) return;
      e.stopPropagation();
      selectSurface(id);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      hoverSurface(id);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      if (useVisualizerStore.getState().hoveredSurfaceId === id) hoverSurface(null);
      document.body.style.cursor = '';
    },
  };
}

export function SurfaceMesh({ surface }: { surface: SurfaceDefinition }) {
  // Each surface subscribes only to its own entries, so other surfaces do not re-render.
  const applied = useVisualizerStore((s) => s.surfaces[surface.id]);
  const paint = useVisualizerStore((s) => s.paints[surface.id]) ?? surface.defaultPaint;
  const selected = useVisualizerStore((s) => s.selectedSurfaceId === surface.id);
  const hovered = useVisualizerStore((s) => s.hoveredSurfaceId === surface.id);
  const pointer = useSurfacePointer(surface.id);

  const design = applied ? catalogueService.getProduct(applied.productId)?.design : undefined;
  const size = useMemo(
    () => ({ width: surface.size.width, height: surface.size.height }),
    [surface.size.width, surface.size.height],
  );
  const geometry = useMemo(() => surfaceGeometry(size, surface.hole), [size, surface.hole]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const material = usePaintMaterial(paintColor(paint), surface.paintLightLevel, DoubleSide);

  return (
    <group position={surface.position} rotation={surface.rotation}>
      <mesh geometry={geometry} userData={{ [COLLIDER_FLAG]: true, surfaceId: surface.id }} {...pointer}>
        <primitive object={material} attach="material" />
      </mesh>

      {applied && design && (
        // Own Suspense boundary: a texture loading on this surface never blanks the others.
        // Keyed by product so a new design always gets fresh meshes and materials.
        <Suspense fallback={null}>
          <DesignLayer
            key={applied.productId}
            design={design}
            applied={applied}
            surfaceSize={size}
            surfaceHole={surface.hole}
            surfaceType={surface.type}
            wallColor={paintColor(paint)}
          />
        </Suspense>
      )}

      {/* No outline on the ceiling: it hides the board edges and the cove. The side panel shows it is selected. */}
      {surface.type !== 'ceiling' && <SurfaceHighlight size={size} selected={selected} hovered={hovered} />}
    </group>
  );
}
