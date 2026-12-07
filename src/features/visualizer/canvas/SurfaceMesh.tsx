import { Suspense, useMemo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { DoubleSide } from 'three';
import { catalogueService } from '../../../services/catalogueService';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { SurfaceDefinition } from '../../../types/visualizer';
import { paintColor } from '../materials/finishes';
import { COLLIDER_FLAG } from './CameraRig';
import { DesignLayer } from './DesignLayer';
import { SurfaceHighlight } from './SurfaceHighlight';

/** A pointer that moved further than this between down and up was a camera drag, not a click. */
const CLICK_MOVE_TOLERANCE_PX = 6;

export function SurfaceMesh({ surface }: { surface: SurfaceDefinition }) {
  // Each surface subscribes only to its own entries, so other surfaces do not re-render.
  const applied = useVisualizerStore((s) => s.surfaces[surface.id]);
  const paint = useVisualizerStore((s) => s.paints[surface.id]) ?? surface.defaultPaint;
  const selected = useVisualizerStore((s) => s.selectedSurfaceId === surface.id);
  const hovered = useVisualizerStore((s) => s.hoveredSurfaceId === surface.id);
  const selectSurface = useVisualizerStore((s) => s.selectSurface);
  const hoverSurface = useVisualizerStore((s) => s.hoverSurface);

  const design = applied ? catalogueService.getProduct(applied.productId)?.design : undefined;
  const size = useMemo(
    () => ({ width: surface.size.width, height: surface.size.height }),
    [surface.size.width, surface.size.height],
  );

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > CLICK_MOVE_TOLERANCE_PX) return;
    e.stopPropagation();
    selectSurface(surface.id);
  };

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hoverSurface(surface.id);
    document.body.style.cursor = 'pointer';
  };

  const onOut = () => {
    if (useVisualizerStore.getState().hoveredSurfaceId === surface.id) hoverSurface(null);
    document.body.style.cursor = '';
  };

  return (
    <group position={surface.position} rotation={surface.rotation}>
      <mesh
        userData={{ [COLLIDER_FLAG]: true, surfaceId: surface.id }}
        onClick={onClick}
        onPointerOver={onOver}
        onPointerOut={onOut}
      >
        <planeGeometry args={[size.width, size.height]} />
        <meshStandardMaterial color={paintColor(paint)} roughness={0.93} side={DoubleSide} />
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
            surfaceType={surface.type}
          />
        </Suspense>
      )}

      <SurfaceHighlight size={size} selected={selected} hovered={hovered} />
    </group>
  );
}
