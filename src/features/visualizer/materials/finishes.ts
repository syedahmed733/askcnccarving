import type { DesignKind } from '../../../types/catalogue';
import type { FinishId, HexColor, PaintId, WallPaint } from '../../../types/visualizer';

export interface Finish {
  id: FinishId;
  label: string;
  color: string;
  roughness: number;
  metalness: number;
  /** Use the walnut veneer texture on the face. */
  wood?: boolean;
  /** Show the catalogue photo as it is. */
  photo?: boolean;
}

/** Preview finishes. They show how a design could look; they are not product specifications. */
export const FINISHES: Record<FinishId, Finish> = {
  white: { id: 'white', label: 'Matte white', color: '#f3efe7', roughness: 0.7, metalness: 0 },
  cream: { id: 'cream', label: 'Cream', color: '#ead6ad', roughness: 0.6, metalness: 0 },
  walnut: { id: 'walnut', label: 'Walnut', color: '#a57b5a', roughness: 0.55, metalness: 0, wood: true },
  gold: { id: 'gold', label: 'Champagne gold', color: '#c8a465', roughness: 0.32, metalness: 0.75 },
  black: { id: 'black', label: 'Matte black', color: '#232120', roughness: 0.65, metalness: 0 },
  natural: { id: 'natural', label: 'As photographed', color: '#ffffff', roughness: 0.85, metalness: 0, photo: true },
  charcoal: { id: 'charcoal', label: 'Charcoal', color: '#4a4744', roughness: 0.8, metalness: 0 },
  // Satin paint in a colour the customer picks; `color` is the starting colour of the picker.
  custom: { id: 'custom', label: 'Custom colour', color: '#b08d6a', roughness: 0.6, metalness: 0 },
};

const FINISHES_BY_KIND: Record<DesignKind, FinishId[]> = {
  grill: ['white', 'cream', 'walnut', 'gold', 'black', 'custom'],
  relief: ['natural', 'white', 'cream', 'charcoal', 'custom'],
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** True for `#rrggbb`. Saved rooms and shared configurations are checked with this before use. */
export function isHexColor(value: unknown): value is HexColor {
  return typeof value === 'string' && HEX_COLOR.test(value);
}

/**
 * The finish to render for a design: falls back to the first finish of its kind
 * when the saved one does not apply, and uses the picked colour for 'custom'.
 */
export function resolveFinish(kind: DesignKind, finish: FinishId, finishColor?: string): Finish {
  const id = isFinishAllowed(kind, finish) ? finish : FINISHES_BY_KIND[kind][0];
  const base = FINISHES[id];
  return id === 'custom' && isHexColor(finishColor) ? { ...base, color: finishColor } : base;
}

export function finishesFor(kind: DesignKind): Finish[] {
  return FINISHES_BY_KIND[kind].map((id) => FINISHES[id]);
}

export function isFinishAllowed(kind: DesignKind, finish: FinishId): boolean {
  return FINISHES_BY_KIND[kind].includes(finish);
}

export interface Paint {
  id: PaintId;
  label: string;
  color: string;
}

export const PAINTS: Paint[] = [
  { id: 'taupe', label: 'Warm taupe', color: '#7b7168' },
  { id: 'charcoal', label: 'Charcoal', color: '#3b3937' },
  { id: 'greige', label: 'Greige', color: '#c2b8ab' },
  { id: 'ivory', label: 'Ivory', color: '#ece6dc' },
  { id: 'sage', label: 'Sage', color: '#7f8a78' },
  { id: 'navy', label: 'Deep navy', color: '#2c3646' },
];

export function paintColor(paint: WallPaint): string {
  if (isHexColor(paint)) return paint;
  return PAINTS.find((p) => p.id === paint)?.color ?? PAINTS[0].color;
}

export function paintLabel(paint: WallPaint): string {
  if (isHexColor(paint)) return `Custom ${paint.toUpperCase()}`;
  return PAINTS.find((p) => p.id === paint)?.label ?? PAINTS[0].label;
}

/** Warm white LED, about 3000 K. */
export const LED_COLOR = '#ffb46b';
