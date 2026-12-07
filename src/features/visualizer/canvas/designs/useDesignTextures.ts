import { useEffect, useLayoutEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import type { DesignTexture } from '../../../../types/catalogue';
import type { TextureTransform } from '../../materials/textureTransform';

export const WALNUT_URL = '/assets/textures/smoked_walnut_veneer/diffuse.jpg';

type Key = 'map' | 'alphaMap' | 'normalMap' | 'wood';
export type DesignTextures = Partial<Record<Key, Texture>>;

export function designUrls(design: DesignTexture, wood: boolean): Partial<Record<Key, string>> {
  const urls: Partial<Record<Key, string>> = {};
  if (design.color) urls.map = design.color;
  if (design.alpha) urls.alphaMap = design.alpha;
  if (design.normal) urls.normalMap = design.normal;
  if (wood) urls.wood = WALNUT_URL;
  return urls;
}

/**
 * Loads a design's textures (shared through drei's cache) and returns clones
 * owned by one surface, so repeat/rotation on this surface never change another.
 */
export function useDesignTextures(
  design: DesignTexture,
  wood: boolean,
  transform: TextureTransform,
  woodRepeat: [number, number],
): DesignTextures {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  // Stable input object: drei re-keys its result whenever the input identity changes.
  const urls = useMemo(() => designUrls(design, wood) as Record<string, string>, [design, wood]);
  const loaded = useTexture(urls) as DesignTextures;

  const textures = useMemo(() => {
    const anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const out: DesignTextures = {};
    for (const [key, source] of Object.entries(loaded) as [Key, Texture][]) {
      const t = source.clone();
      t.wrapS = t.wrapT = RepeatWrapping;
      t.center.set(0.5, 0.5);
      t.anisotropy = anisotropy;
      t.colorSpace = key === 'map' || key === 'wood' ? SRGBColorSpace : NoColorSpace;
      t.needsUpdate = true;
      out[key] = t;
    }
    return out;
  }, [loaded, gl]);

  useEffect(() => () => Object.values(textures).forEach((t) => t.dispose()), [textures]);

  const [wx, wy] = woodRepeat;
  useLayoutEffect(() => {
    for (const [key, t] of Object.entries(textures) as [Key, Texture][]) {
      if (key === 'wood') {
        t.repeat.set(wx, wy);
        t.rotation = 0;
      } else {
        t.repeat.set(transform.repeatX, transform.repeatY);
        t.rotation = transform.rotation;
      }
    }
    invalidate();
  }, [textures, transform.repeatX, transform.repeatY, transform.rotation, wx, wy, invalidate]);

  return textures;
}
