import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import type { Side } from 'three';
import type { PaintLightLevel } from '../../../types/visualizer';
import { createPaintMaterial, setPaint } from '../materials/paint';
import { useQuality } from './quality';

/** A paint material that shows `hex` exactly at the surface's usual light level. */
export function usePaintMaterial(hex: string, lightLevel: PaintLightLevel, side?: Side) {
  const quality = useQuality((s) => s.quality);
  const invalidate = useThree((s) => s.invalidate);
  const level = lightLevel[quality];
  // Created once; colour changes only update uniforms, so the shader is not recompiled.
  const material = useMemo(() => createPaintMaterial(hex, level, side), [side]);
  useEffect(() => {
    setPaint(material, hex, level);
    invalidate();
  }, [material, hex, level, invalidate]);
  useEffect(() => () => material.dispose(), [material]);
  return material;
}
