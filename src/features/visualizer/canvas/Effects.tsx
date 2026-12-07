import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useQuality } from './quality';

/**
 * Post-processing for the reference look:
 * - ambient occlusion: soft contact shading in corners, under furniture and behind panels
 * - bloom: glow around LED strips, backlit panels and downlights
 */
export function Effects() {
  const quality = useQuality((s) => s.quality);
  if (quality === 'high') {
    return (
      <EffectComposer multisampling={4}>
        <N8AO aoRadius={0.45} distanceFalloff={0.9} intensity={2.2} quality="medium" halfRes />
        <Bloom mipmapBlur luminanceThreshold={0.82} luminanceSmoothing={0.25} intensity={0.85} radius={0.7} />
        <ToneMapping mode={ToneMappingMode.AGX} />
        <Vignette offset={0.35} darkness={0.45} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.25} intensity={0.7} radius={0.6} />
      <ToneMapping mode={ToneMappingMode.AGX} />
    </EffectComposer>
  );
}
