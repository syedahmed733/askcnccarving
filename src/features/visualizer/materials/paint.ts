import { Color, MeshStandardMaterial, type Side } from 'three';

/*
 * Paint that renders as the colour the customer picked.
 *
 * A normal material shows paint × light, so under the warm downlights every wall drifts
 * towards orange and comes out darker than the swatch. The paint material keeps only the
 * brightness of the light (pools under the downlights, falloff towards the floor) and
 * applies it to the exact colour. Where the light is at the surface's `lightLevel`, the
 * screen shows the picked `#rrggbb`.
 *
 * The scene is tone mapped with Khronos PBR Neutral (Effects.tsx), so the colour is
 * passed through the inverse of that curve first.
 *
 * Calibrating: `lightLevel` comes from SurfaceDefinition.paintLightLevel (and the tray
 * constants in RoomShell.tsx). To re-measure after changing lights or effects, set the level
 * to 1, paint the surface #808080, and read the median screen colour over the middle of the
 * surface from its own camera view. The new level is the luminance of that colour, inverse
 * tone mapped, divided by the luminance of paintRadiance('#808080').
 */

const START_COMPRESSION = 0.8 - 0.04;
const DESATURATION = 0.15;
const D = 1 - START_COMPRESSION;

/**
 * Brightest peak the paint is allowed to reach after tone mapping (linear). Matching pure
 * white exactly needs an unbounded light level, which would make the whole wall bloom, so
 * colours above this are scaled down slightly: #ffffff shows as about #f5f5f5.
 */
export const MAX_PAINT_PEAK = 0.915;

type RGB = [number, number, number];

/** Khronos PBR Neutral tone mapping, as three.js `NeutralToneMapping` (linear in, linear out). */
export function neutralToneMap([r, g, b]: RGB): RGB {
  const x = Math.min(r, g, b);
  const offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  let c: RGB = [r - offset, g - offset, b - offset];
  const peak = Math.max(...c);
  if (peak < START_COMPRESSION) return c;
  const newPeak = 1 - (D * D) / (peak + D - START_COMPRESSION);
  c = c.map((v) => (v * newPeak) / peak) as RGB;
  const k = 1 - 1 / (DESATURATION * (peak - newPeak) + 1);
  return c.map((v) => v * (1 - k) + newPeak * k) as RGB;
}

/** The light (linear) that `neutralToneMap` turns into `target`. */
export function inverseNeutralToneMap(target: RGB): RGB {
  let y = target.map((v) => Math.min(Math.max(v, 0), 1)) as RGB;
  const top = Math.max(...y);
  if (top > MAX_PAINT_PEAK) y = y.map((v) => (v * MAX_PAINT_PEAK) / top) as RGB;

  let c = y;
  const newPeak = Math.max(...y);
  if (newPeak >= START_COMPRESSION) {
    const peak = (D * D) / (1 - newPeak) - D + START_COMPRESSION;
    const k = 1 - 1 / (DESATURATION * (peak - newPeak) + 1);
    c = y.map((v) => Math.max(0, ((v - newPeak * k) / (1 - k)) * (peak / newPeak))) as RGB;
  }
  // Undo the toe: below 0.08 the offset is x - 6.25x², which leaves 6.25x² on the darkest channel.
  const m = Math.min(...c);
  const offset = m < 0.04 ? 0.4 * Math.sqrt(m) - m : 0.04;
  return c.map((v) => v + offset) as RGB;
}

/** Linear light the paint material emits at its reference light level, for a `#rrggbb` paint. */
export function paintRadiance(hex: string, out = new Color()): Color {
  const c = new Color(hex);
  const [r, g, b] = inverseNeutralToneMap([c.r, c.g, c.b]);
  return out.setRGB(r, g, b);
}

export interface PaintMaterial extends MeshStandardMaterial {
  userData: { paint: { value: Color }; lightLevel: { value: number } };
}

/**
 * Matte paint showing `hex` exactly where the diffuse light on it (luminance, white
 * surface) equals `lightLevel`; brighter and darker elsewhere in proportion.
 */
export function createPaintMaterial(hex: string, lightLevel: number, side?: Side): PaintMaterial {
  const material = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.93, metalness: 0 }) as PaintMaterial;
  // Set only when given: three.js warns about parameters passed as undefined.
  if (side !== undefined) material.side = side;
  material.userData = { paint: { value: paintRadiance(hex) }, lightLevel: { value: lightLevel } };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.paintRadiance = material.userData.paint;
    shader.uniforms.paintLightLevel = material.userData.lightLevel;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 paintRadiance;\nuniform float paintLightLevel;')
      .replace(
        '#include <opaque_fragment>',
        `// Paint: the picked colour, scaled by how bright the (white-surface) diffuse light is here.
        float paintShade = dot( totalDiffuse, vec3( 0.2126, 0.7152, 0.0722 ) ) / paintLightLevel;
        outgoingLight = paintRadiance * paintShade;
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => 'paint';
  return material;
}

export function setPaint(material: PaintMaterial, hex: string, lightLevel: number): void {
  paintRadiance(hex, material.userData.paint.value);
  material.userData.lightLevel.value = lightLevel;
}
