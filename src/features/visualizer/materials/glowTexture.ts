import { DataTexture, LinearFilter, RGBAFormat, type Texture } from 'three';

const cache = new Map<string, Texture>();
const MAX_CACHED = 64;

function remember(key: string, tex: Texture): Texture {
  cache.set(key, tex);
  if (cache.size > MAX_CACHED) {
    const oldest = cache.keys().next().value as string;
    cache.get(oldest)?.dispose();
    cache.delete(oldest);
  }
  return tex;
}

const q = (v: number) => Math.round(v * 20) / 20; // 5 cm steps keep the cache small

function build(widthM: number, heightM: number, value: (x: number, y: number) => number): Texture {
  const nx = 128;
  const ny = Math.max(16, Math.min(256, Math.round((nx * heightM) / widthM)));
  const data = new Uint8Array(nx * ny * 4);
  for (let j = 0; j < ny; j++) {
    const y = ((j + 0.5) / ny - 0.5) * heightM;
    for (let i = 0; i < nx; i++) {
      const x = ((i + 0.5) / nx - 0.5) * widthM;
      const v = Math.round(Math.min(1, Math.max(0, value(x, y))) * 255);
      const k = (j * nx + i) * 4;
      data[k] = data[k + 1] = data[k + 2] = v;
      data[k + 3] = 255;
    }
  }
  const tex = new DataTexture(data, nx, ny, RGBAFormat);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Light from an LED strip mounted behind a panel: bright behind the panel,
 * strongest near its edges, fading softly onto the wall around it.
 * The texture covers (inner + 2·spread) in each direction.
 */
export function getBacklightTexture(innerW: number, innerH: number, spread: number): Texture {
  const [iw, ih, s] = [q(innerW), q(innerH), q(spread)];
  const key = `back:${iw}:${ih}:${s}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const tex = build(iw + 2 * s, ih + 2 * s, (x, y) => {
    const dx = Math.abs(x) - iw / 2;
    const dy = Math.abs(y) - ih / 2;
    if (dx <= 0 && dy <= 0) {
      const toEdge = -Math.max(dx, dy); // 0 at the edge
      return 0.72 + 0.28 * Math.exp(-toEdge / 0.12);
    }
    const d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
    return Math.exp(-((d / s) ** 2) * 3.2);
  });
  return remember(key, tex);
}

/** Cove light: brightest along all four edges of a surface, fading towards the centre. */
export function getEdgeGlowTexture(width: number, height: number, spread: number): Texture {
  const [w, h, s] = [q(width), q(height), q(spread)];
  const key = `edge:${w}:${h}:${s}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const tex = build(w, h, (x, y) => {
    const d = Math.min(w / 2 - Math.abs(x), h / 2 - Math.abs(y));
    return Math.exp(-((d / s) ** 2) * 2.5);
  });
  return remember(key, tex);
}
