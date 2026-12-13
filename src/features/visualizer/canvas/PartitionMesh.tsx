import { Suspense, useEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { Color, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { catalogueService } from '../../../services/catalogueService';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { PartitionSize, SurfaceDefinition } from '../../../types/visualizer';
import { LED_COLOR, paintColor } from '../materials/finishes';
import { LIVING, partitionPlacement } from '../rooms/livingRoom';
import { DesignLayer } from './DesignLayer';
import { WALNUT_URL } from './designs/useDesignTextures';
import { SurfaceHighlight } from './SurfaceHighlight';
import { useSurfacePointer } from './SurfaceMesh';
import { usePaintMaterial } from './usePaintMaterial';

const { frame: F, depth: PD } = LIVING.partition;
/** LED strips run in a groove on the inside of the frame, this far in from each face. */
const LED_INSET = 0.012;
const LED_SIZE = 0.008;

/** Size of one repeat of the walnut veneer photo on the frame, metres (as on the fluted columns). */
const WOOD_REPEAT = { across: 0.75, along: 2.3 };

/** Walnut veneer with the grain along a frame member of the given length. */
function useWalnut(length: number, horizontal: boolean): MeshStandardMaterial {
  const source = useTexture(WALNUT_URL);
  const material = useMemo(() => {
    const t = source.clone();
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = SRGBColorSpace;
    t.center.set(0.5, 0.5);
    t.rotation = horizontal ? Math.PI / 2 : 0;
    // Box UVs run 0..1 along each face; with the texture turned 90°, its axes swap.
    const across = F / WOOD_REPEAT.across;
    const along = length / WOOD_REPEAT.along;
    if (horizontal) t.repeat.set(along, across);
    else t.repeat.set(across, along);
    t.anisotropy = 8;
    t.needsUpdate = true;
    return new MeshStandardMaterial({ map: t, roughness: 0.5, color: '#ffffff' });
  }, [source, length, horizontal]);
  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
    },
    [material],
  );
  return material;
}

/** Solid walnut frame around the opening, like a joinery room divider. */
function PartitionFrame({ size }: { size: PartitionSize }) {
  const { width: PW, height: PH } = size;
  const inner = PW - 2 * F;
  const stile = useWalnut(PH, false);
  const rail = useWalnut(inner, true);
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={`s${s}`} position={[s * (PW / 2 - F / 2), 0, 0]} material={stile} raycast={() => null}>
          <boxGeometry args={[F, PH, PD]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`r${s}`} position={[0, s * (PH / 2 - F / 2), 0]} material={rail} raycast={() => null}>
          <boxGeometry args={[inner, F, PD]} />
        </mesh>
      ))}
    </group>
  );
}

/**
/** Warm LED strips along the inside of the frame, on both faces of the board. */
function PartitionLeds({ opening }: { opening: { width: number; height: number } }) {
  const color = useMemo(() => new Color(LED_COLOR).multiplyScalar(3), []);
  const { width: w, height: h } = opening;
  const z = PD / 2 - LED_INSET;
  const strips: { pos: [number, number, number]; size: [number, number, number] }[] = [];
  for (const side of [1, -1]) {
    strips.push(
      { pos: [0, h / 2 - LED_SIZE / 2, side * z], size: [w, LED_SIZE, LED_SIZE] },
      { pos: [0, -h / 2 + LED_SIZE / 2, side * z], size: [w, LED_SIZE, LED_SIZE] },
      { pos: [-w / 2 + LED_SIZE / 2, 0, side * z], size: [LED_SIZE, h, LED_SIZE] },
      { pos: [w / 2 - LED_SIZE / 2, 0, side * z], size: [LED_SIZE, h, LED_SIZE] },
    );
  }
  return (
    <>
      {strips.map((st, i) => (
        <mesh key={i} position={st.pos} raycast={() => null}>
          <boxGeometry args={st.size} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

/**
 * Partition joined to the wall the customer picks: a walnut frame of the size the customer picks, with a
 * carved board in the opening (seen from both sides), or a plain painted panel when no design
 * is applied. The cut-outs are always open, so the room behind shows through; the LED strip
 * inside the frame lights the board.
 */
export function PartitionMesh({ surface }: { surface: SurfaceDefinition }) {
  const applied = useVisualizerStore((s) => s.surfaces[surface.id]);
  const paint = useVisualizerStore((s) => s.paints[surface.id]) ?? surface.defaultPaint;
  const selected = useVisualizerStore((s) => s.selectedSurfaceId === surface.id);
  const hovered = useVisualizerStore((s) => s.hoveredSurfaceId === surface.id);
  const partitionSize = useVisualizerStore((s) => s.partitionSize);
  const partitionMount = useVisualizerStore((s) => s.partitionMount);
  const pointer = useSurfacePointer(surface.id);
  const panelPaint = usePaintMaterial(paintColor(paint), surface.paintLightLevel, DoubleSide);

  const design = applied ? catalogueService.getProduct(applied.productId)?.design : undefined;
  const { position, rotation, opening } = useMemo(
    () => partitionPlacement(partitionSize, partitionMount),
    [partitionSize, partitionMount],
  );
  const { width: PW, height: PH } = partitionSize;

  return (
    <group position={position} rotation={rotation}>
      {/* Click target for the whole partition, also through open cut-outs. Not drawn. It is not a camera
          collider: the partition camera orbits round its middle, and a see-through screen should not push
          the camera away when it passes behind it. */}
      <mesh visible={false} userData={{ surfaceId: surface.id }} {...pointer}>
        <boxGeometry args={[PW, PH, PD]} />
      </mesh>

      {!design && (
        <mesh material={panelPaint} raycast={() => null}>
          <planeGeometry args={[opening.width, opening.height]} />
        </mesh>
      )}

      <Suspense fallback={null}>
        <PartitionFrame size={partitionSize} />
      </Suspense>

      {applied && design && (
        <Suspense fallback={null}>
          <DesignLayer
            key={applied.productId}
            design={design}
            applied={applied}
            surfaceSize={opening}
            surfaceType={surface.type}
            wallColor={paintColor(paint)}
          />
        </Suspense>
      )}

      {applied?.backlight && design && <PartitionLeds opening={opening} />}

      <SurfaceHighlight size={{ width: PW, height: PH }} selected={selected} hovered={hovered} offset={PD / 2 + 0.006} />
    </group>
  );
}
