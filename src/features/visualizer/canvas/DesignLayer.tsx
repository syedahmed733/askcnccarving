import { useTexture } from '@react-three/drei';
import { CompileGate } from '../../../components/three/CompileGate';
import type { DesignTexture } from '../../../types/catalogue';
import { GrillDesign } from './designs/GrillDesign';
import { ReliefDesign } from './designs/ReliefDesign';
import type { DesignProps } from './designs/types';
import { designUrls } from './designs/useDesignTextures';

export function preloadDesign(design: DesignTexture | null | undefined): void {
  if (!design) return;
  useTexture.preload(Object.values(designUrls(design, false)) as string[]);
}

/** Draws one design on one surface, once its shaders are compiled (so applying it never freezes the page). */
export function DesignLayer(props: DesignProps) {
  return (
    <CompileGate offscreen>
      {props.design.kind === 'grill' ? <GrillDesign {...props} /> : <ReliefDesign {...props} />}
    </CompileGate>
  );
}
