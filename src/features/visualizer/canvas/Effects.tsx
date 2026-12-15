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
 * - ambient occlusion (high quality): soft contact shading in corners, under furniture and behind panels
 * - bloom: glow around LED strips, backlit panels and downlights
 * - Khronos PBR Neutral tone mapping: leaves colours below the highlights unchanged,
 *   so wall paint can show the exact colour picked (materials/paint.ts inverts this curve)
 * - vignette
 *
 * Bloom, tone mapping and vignette are the same at both quality levels, so their combined
 * shader is compiled once and reused when the level changes.
 */
export function Effects() {
  const high = useQuality((s) => s.quality === 'high');
  return (
    <EffectComposer multisampling={high ? 4 : 0}>
      {high ? <N8AO aoRadius={0.45} distanceFalloff={0.9} intensity={2.2} quality="medium" halfRes /> : <></>}
      <Bloom mipmapBlur luminanceThreshold={BLOOM_THRESHOLD} luminanceSmoothing={0.25} intensity={high ? 0.85 : 0.7} radius={high ? 0.7 : 0.6} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <Vignette offset={0.35} darkness={0.45} />
    </EffectComposer>
  );
}
