import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useQuality } from './quality';

/**
 * Linear brightness where bloom starts: above the brightest paint (white is about 1.24 at its
 * usual light level, see materials/paint.ts), so walls and the ceiling never glow and keep
 * their colour, while LED strips and downlights (2 and up) still do.
 */
const BLOOM_THRESHOLD = 1.3;

/**
 * Post-processing for the reference look:
 * - ambient occlusion: soft contact shading in corners, under furniture and behind panels
 * - bloom: glow around LED strips, backlit panels and downlights
 * - Khronos PBR Neutral tone mapping: leaves colours below the highlights unchanged,
 *   so wall paint can show the exact colour picked (materials/paint.ts inverts this curve)
 */
export function Effects() {
  const quality = useQuality((s) => s.quality);
  if (quality === 'high') {
    return (
      <EffectComposer multisampling={4}>
        <N8AO aoRadius={0.45} distanceFalloff={0.9} intensity={2.2} quality="medium" halfRes />
        <Bloom mipmapBlur luminanceThreshold={BLOOM_THRESHOLD} luminanceSmoothing={0.25} intensity={0.85} radius={0.7} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.35} darkness={0.45} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur luminanceThreshold={BLOOM_THRESHOLD} luminanceSmoothing={0.25} intensity={0.7} radius={0.6} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
    </EffectComposer>
  );
}
