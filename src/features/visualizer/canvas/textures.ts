import { NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';

/** Anisotropic filtering for textures seen at grazing angles (floor, walls, frames). three.js caps it at the GPU's limit. */
export const ANISOTROPY = 8;

/**
 * Settings shared by every copy of a tiled photo. three.js keeps one GPU texture per photo
 * and per set of these settings, and drei uploads the original as soon as it loads. Giving
 * the original the same settings as its copies makes that upload the one they all use,
 * instead of a second upload of the same photo.
 */
export function setTiling(texture: Texture, srgb: boolean): Texture {
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = ANISOTROPY;
  texture.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  return texture;
}

const each = (srgb: boolean) => (t: Texture | Texture[]) => {
  for (const x of Array.isArray(t) ? t : [t]) setTiling(x, srgb);
};

/** `useTexture(url, tiledColour)`: a tiled colour photo. Stable, so drei runs it once per load. */
export const tiledColour = each(true);
/** `useTexture(url, tiledData)`: a tiled non-colour map (roughness, normals, alpha). */
export const tiledData = each(false);

/** A copy of a loaded photo that can take its own repeat and rotation. */
export function tiledCopy(source: Texture, srgb: boolean): Texture {
  const t = setTiling(source.clone(), srgb);
  t.needsUpdate = true;
  return t;
}
