import { catalogueService } from '../../services/catalogueService';
import type {
  AppliedDesign,
  DesignConfiguration,
  FinishId,
  PaintId,
  PartitionMount,
  PartitionSize,
  PartitionWall,
  SurfaceDesigns,
  SurfaceId,
  SurfacePaints,
} from '../../types/visualizer';
import { FINISHES, isHexColor, PAINTS } from '../visualizer/materials/finishes';
import { clampScale } from '../visualizer/materials/textureTransform';
import { getSurface, SURFACE_IDS } from '../visualizer/rooms/livingRoom';

/** Query parameter that carries a room configuration in a shared link. */
export const CONFIG_PARAM = 'design';

/** Longer codes are not read: a real room is well under this. */
const MAX_CODE_LENGTH = 12_000;

/*
 * Short room code, so the link in the WhatsApp message stays a single short line.
 * Tokens joined by "_", using only letters, digits and "-" so chat apps keep the whole link clickable:
 *
 *   F001-p3xedeebel   design on a surface: surface letter, product number, "-", then
 *                     layout (p = panels, f = full) + panel count, finish letter (x = custom
 *                     colour, optionally followed by its hex), l = LED backlight on,
 *                     r = horizontal, s85 = pattern size 85% (left out at 100%)
 *   KFn / KLedeebe    paint: K, surface letter, preset paint letter or a hex colour
 *   Zl200x280a400     partition: Z, wall letter, width x height and position along the wall, cm
 *
 * Example: F001-p1xedeebel_L4007-f3x386b68l_KFn_Zl200x280a400
 */

const SURFACE_CODE: Record<SurfaceId, string> = {
  'front-wall': 'F',
  'left-wall': 'L',
  'right-wall': 'R',
  'back-wall': 'B',
  ceiling: 'C',
  partition: 'P',
};

const FINISH_CODE: Record<FinishId, string> = {
  white: 'w',
  cream: 'c',
  walnut: 'n',
  gold: 'g',
  black: 'k',
  natural: 'a',
  charcoal: 'h',
  custom: 'x',
};

const PAINT_CODE: Record<PaintId, string> = {
  taupe: 't',
  charcoal: 'h',
  greige: 'g',
  ivory: 'i',
  sage: 's',
  navy: 'n',
};

const WALL_CODE: Record<PartitionWall, string> = { front: 'f', back: 'b', left: 'l', right: 'r' };

const invert = <K extends string>(map: Record<K, string>) =>
  Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k])) as Record<string, K>;

const SURFACE_BY_CODE = invert(SURFACE_CODE);
const FINISH_BY_CODE = invert(FINISH_CODE);
const PAINT_BY_CODE = invert(PAINT_CODE);
const WALL_BY_CODE = invert(WALL_CODE);

/** Catalogue IDs are "ASK-" and a number. */
const PRODUCT_PREFIX = 'ASK-';

const hex = (color: string) => color.slice(1).toLowerCase();

function designToken(surfaceId: SurfaceId, d: AppliedDesign): string | null {
  if (!d.productId.startsWith(PRODUCT_PREFIX)) return null;
  let flags = `${d.layout === 'panels' ? 'p' : 'f'}${d.panelCount}${FINISH_CODE[d.finish] ?? 'w'}`;
  if (d.finish === 'custom' && isHexColor(d.finishColor)) flags += hex(d.finishColor);
  if (d.backlight) flags += 'l';
  if (d.rotation === 90) flags += 'r';
  const pct = Math.round(d.scale * 100);
  if (pct !== 100) flags += `s${pct}`;
  return `${SURFACE_CODE[surfaceId]}${d.productId.slice(PRODUCT_PREFIX.length)}-${flags}`;
}

/** The room as a short URL-safe code. */
export function encodeConfiguration(config: DesignConfiguration): string {
  const tokens: string[] = [];
  for (const id of SURFACE_IDS) {
    const d = config.surfaces[id];
    const token = d && designToken(id, d);
    if (token) tokens.push(token);
  }
  for (const id of SURFACE_IDS) {
    const paint = config.paints[id];
    if (!paint) continue;
    const code = isHexColor(paint) ? hex(paint) : PAINT_CODE[paint as PaintId];
    if (code) tokens.push(`K${SURFACE_CODE[id]}${code}`);
  }
  const { partitionSize: size, partitionMount: mount } = config;
  if (size && mount) {
    const cm = (m: number) => Math.round(m * 100);
    tokens.push(`Z${WALL_CODE[mount.wall]}${cm(size.width)}x${cm(size.height)}a${cm(mount.along)}`);
  }
  return tokens.join('_');
}

const DESIGN_TOKEN = /^([FLRBCP])(\d{1,6})-([pf])([1-3])([a-z])([0-9a-f]{6})?(l)?(r)?(?:s(\d{1,3}))?$/;
const PAINT_TOKEN = /^K([FLRBCP])([a-z]|[0-9a-f]{6})$/;
const PARTITION_TOKEN = /^Z([fblr])(\d{1,4})x(\d{1,4})a(\d{1,4})$/;

/**
 * Turns a short code back into the plain shape of a configuration. Values are not trusted
 * yet; sanitize() checks them like any other configuration from a link.
 */
function decodeShort(code: string): unknown {
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return null;
  const surfaces: Record<string, unknown> = {};
  const paints: Record<string, unknown> = {};
  let partitionSize: unknown;
  let partitionMount: unknown;
  for (const token of code.split('_')) {
    let m: RegExpMatchArray | null;
    if ((m = token.match(DESIGN_TOKEN))) {
      const [, s, number, layout, panels, finish, color, light, turned, scale] = m;
      surfaces[SURFACE_BY_CODE[s]] = {
        productId: PRODUCT_PREFIX + number,
        layout: layout === 'p' ? 'panels' : 'full',
        panelCount: Number(panels),
        finish: FINISH_BY_CODE[finish],
        finishColor: color ? `#${color}` : undefined,
        backlight: !!light,
        rotation: turned ? 90 : 0,
        scale: scale ? Number(scale) / 100 : 1,
      };
    } else if ((m = token.match(PAINT_TOKEN))) {
      const [, s, paint] = m;
      paints[SURFACE_BY_CODE[s]] = paint.length === 6 ? `#${paint}` : PAINT_BY_CODE[paint];
    } else if ((m = token.match(PARTITION_TOKEN))) {
      const [, wall, w, h, along] = m;
      partitionSize = { width: Number(w) / 100, height: Number(h) / 100 };
      partitionMount = { wall: WALL_BY_CODE[wall], along: Number(along) / 100 };
    } else {
      return null;
    }
  }
  return { roomId: 'living-room', surfaces, paints, partitionSize, partitionMount };
}

/** Links made before the short code: base64url JSON, which always starts with "eyJ" ('{"'). */
function decodeLegacy(code: string): unknown {
  const base64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
}

/** Where shared links point: VITE_SITE_URL when set (the public website), otherwise this page. */
export function linkBase(siteUrl: string | undefined, location: { origin: string; pathname: string }): string {
  if (siteUrl) {
    try {
      const url = new URL(siteUrl);
      if (url.protocol === 'https:' || url.protocol === 'http:') return `${url.origin}${url.pathname}`;
    } catch {
      // Not a URL: fall back to this page.
    }
  }
  return `${location.origin}${location.pathname}`;
}

/** Link that opens the visualizer with this room. */
export function configurationLink(config: DesignConfiguration, base: string): string {
  return `${base}?${CONFIG_PARAM}=${encodeConfiguration(config)}#visualizer`;
}

/** A design from a shared link, or null when its product is unknown or does not fit the surface. */
function readDesign(surfaceId: SurfaceId, value: unknown): AppliedDesign | null {
  if (!value || typeof value !== 'object') return null;
  const d = value as Record<string, unknown>;
  if (typeof d.productId !== 'string' || !catalogueService.isCompatible(d.productId, getSurface(surfaceId).type)) return null;
  const design: AppliedDesign = {
    productId: d.productId,
    layout: d.layout === 'panels' ? 'panels' : 'full',
    panelCount: d.panelCount === 1 || d.panelCount === 2 ? d.panelCount : 3,
    finish: typeof d.finish === 'string' && Object.hasOwn(FINISHES, d.finish) ? (d.finish as FinishId) : 'white',
    backlight: d.backlight === true,
    scale: typeof d.scale === 'number' && Number.isFinite(d.scale) ? clampScale(d.scale) : 1,
    rotation: d.rotation === 90 ? 90 : 0,
  };
  if (isHexColor(d.finishColor)) design.finishColor = d.finishColor;
  return design;
}

/** Keeps only known surfaces, catalogue products and option values. */
function sanitize(raw: unknown): DesignConfiguration | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.roomId !== 'living-room') return null;

  const rawSurfaces = (r.surfaces && typeof r.surfaces === 'object' ? r.surfaces : {}) as Record<string, unknown>;
  const rawPaints = (r.paints && typeof r.paints === 'object' ? r.paints : {}) as Record<string, unknown>;
  const surfaces: SurfaceDesigns = {};
  const paints: SurfacePaints = {};
  for (const id of SURFACE_IDS) {
    const design = readDesign(id, rawSurfaces[id]);
    if (design) surfaces[id] = design;
    const paint = rawPaints[id];
    if (isHexColor(paint) || PAINTS.some((p) => p.id === paint)) paints[id] = paint as SurfacePaints[SurfaceId];
  }

  return {
    version: 2,
    roomId: 'living-room',
    surfaces,
    paints,
    // loadConfiguration keeps these within the limits and clear of the furniture.
    partitionSize: r.partitionSize as PartitionSize | undefined,
    partitionMount: r.partitionMount as PartitionMount | undefined,
  };
}

/**
 * Reads a configuration code from a shared link, short or legacy. The link comes from outside
 * the site, so only known surfaces, catalogue products and option values are kept.
 * Null when it cannot be read.
 */
export function parseConfiguration(code: string): DesignConfiguration | null {
  if (!code || code.length > MAX_CODE_LENGTH) return null;
  try {
    return sanitize(code.startsWith('eyJ') ? decodeLegacy(code) : decodeShort(code));
  } catch {
    return null;
  }
}

/**
 * Opens the room in a shared link (`?design=...`), then takes the code out of the address,
 * so reloading the page keeps any changes made after opening it.
 */
export function openSharedConfiguration(load: (config: DesignConfiguration) => void): void {
  const url = new URL(window.location.href);
  const code = url.searchParams.get(CONFIG_PARAM);
  if (code === null) return;
  const config = parseConfiguration(code);
  if (config) load(config);
  url.searchParams.delete(CONFIG_PARAM);
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
}
