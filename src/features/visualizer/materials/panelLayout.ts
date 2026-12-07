import type { PanelCount, PatternRotation } from '../../../types/visualizer';
import type { Size2 } from './textureTransform';

export interface PanelPlacement {
  /** Size of one panel as drawn in the catalogue (before rotation), metres. */
  width: number;
  height: number;
  /** Footprint on the surface after rotation. */
  footprint: Size2;
  /** Centre x of each panel, relative to the surface centre. */
  xs: number[];
  gap: number;
}

/** Space kept clear around feature panels, metres. */
export const PANEL_MARGIN = { side: 0.3, top: 0.35, bottom: 0.3 };

/**
 * Size and positions of 1–3 feature panels centred on a surface. The panel
 * keeps the design's aspect ratio and shrinks if the requested size would not fit.
 */
export function computePanelLayout(
  surface: Size2,
  tile: Size2,
  count: PanelCount,
  scale: number,
  rotation: PatternRotation,
): PanelPlacement {
  const aspect = tile.width / tile.height;
  const rotated = rotation === 90;

  // Footprint height (on the wall) before fitting.
  const maxH = surface.height - PANEL_MARGIN.top - PANEL_MARGIN.bottom;
  let fpH = Math.min(maxH, (rotated ? tile.width : tile.height) * scale);
  let fpW = rotated ? fpH / aspect : fpH * aspect;

  const gapFor = (w: number) => Math.max(0.12, w * 0.22);
  const totalWidth = (w: number) => count * w + (count - 1) * gapFor(w);
  const maxW = surface.width - 2 * PANEL_MARGIN.side;
  if (totalWidth(fpW) > maxW) {
    const k = maxW / totalWidth(fpW);
    fpW *= k;
    fpH *= k;
  }

  const gap = gapFor(fpW);
  const span = totalWidth(fpW);
  const xs = Array.from({ length: count }, (_, i) => -span / 2 + fpW / 2 + i * (fpW + gap));

  return {
    width: rotated ? fpH : fpW,
    height: rotated ? fpW : fpH,
    footprint: { width: fpW, height: fpH },
    xs,
    gap,
  };
}
