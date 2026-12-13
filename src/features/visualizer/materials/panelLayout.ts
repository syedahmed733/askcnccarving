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

/** One framed board on a border; centre relative to the surface centre, sizes of the carved sheet. */
export interface BorderBoard {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Border boards: sheet edge to wall / tray edge, and sheet to sheet. Leaves room
 * for the 22 mm trim frame plus a small shadow gap.
 */
export const BORDER_MARGIN = 0.06;
export const BORDER_GAP = 0.06;
/** Longest board, metres: a standard 8 ft CNC sheet. */
export const MAX_BOARD_LENGTH = 2.4;

/**
 * Framed boards covering a rectangular border around a hole (a drop-ceiling
 * border around its tray). The two long bands along the surface width run the
 * full length; the side bands fit between them. Each band is split into equal
 * boards no longer than a standard sheet.
 */
export function computeBorderBoards(surface: Size2, hole: Size2): BorderBoard[] {
  const m = BORDER_MARGIN;
  const g = BORDER_GAP;
  const boards: BorderBoard[] = [];

  const split = (length: number, place: (centre: number, each: number) => BorderBoard) => {
    if (length <= 0) return;
    const n = Math.max(1, Math.ceil((length + g) / (MAX_BOARD_LENGTH + g)));
    const each = (length - (n - 1) * g) / n;
    for (let i = 0; i < n; i++) boards.push(place(-length / 2 + each / 2 + i * (each + g), each));
  };

  // Bands along the width (top and bottom of the plane).
  const y0 = hole.height / 2 + m;
  const y1 = surface.height / 2 - m;
  if (y1 > y0) {
    for (const s of [1, -1]) {
      split(surface.width - 2 * m, (x, each) => ({ x, y: (s * (y0 + y1)) / 2, width: each, height: y1 - y0 }));
    }
  }

  // Side bands, stopping a gap short of the long bands.
  const x0 = hole.width / 2 + m;
  const x1 = surface.width / 2 - m;
  if (x1 > x0) {
    for (const s of [1, -1]) {
      split(2 * (y0 - g), (y, each) => ({ x: (s * (x0 + x1)) / 2, y, width: x1 - x0, height: each }));
    }
  }

  return boards;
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
