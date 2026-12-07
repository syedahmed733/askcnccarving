import { useMemo } from 'react';
import { AdditiveBlending, Color } from 'three';
import { LED_COLOR } from '../materials/finishes';
import { getBacklightTexture, getEdgeGlowTexture } from '../materials/glowTexture';
import type { Size2 } from '../materials/textureTransform';

interface GlowProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  intensity?: number;
  color?: string;
}

function GlowPlane({ size, map, position, rotation, intensity = 1, color = LED_COLOR }: GlowProps & {
  size: Size2;
  map: ReturnType<typeof getBacklightTexture>;
}) {
  const c = useMemo(() => new Color(color).multiplyScalar(intensity), [color, intensity]);
  return (
    <mesh position={position} rotation={rotation} renderOrder={1} raycast={() => null}>
      <planeGeometry args={[size.width, size.height]} />
      <meshBasicMaterial
        map={map}
        color={c}
        transparent
        blending={AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/** Warm light on the wall from an LED strip hidden behind a panel. */
export function BacklightGlow({ inner, spread = 0.32, ...rest }: GlowProps & { inner: Size2; spread?: number }) {
  const map = getBacklightTexture(inner.width, inner.height, spread);
  return <GlowPlane size={{ width: inner.width + 2 * spread, height: inner.height + 2 * spread }} map={map} {...rest} />;
}

/** Light washing in from all edges of a surface (cove lighting). */
export function EdgeGlow({ size, spread = 0.45, ...rest }: GlowProps & { size: Size2; spread?: number }) {
  const map = getEdgeGlowTexture(size.width, size.height, spread);
  return <GlowPlane size={size} map={map} {...rest} />;
}
