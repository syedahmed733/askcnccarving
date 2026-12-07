import type { DesignKind } from '../../../types/catalogue';
import type { FinishId, PaintId } from '../../../types/visualizer';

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
};

const FINISHES_BY_KIND: Record<DesignKind, FinishId[]> = {
  grill: ['white', 'cream', 'walnut', 'gold', 'black'],
  relief: ['natural', 'white', 'cream', 'charcoal'],
};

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

export function paintColor(id: PaintId): string {
  return PAINTS.find((p) => p.id === id)?.color ?? PAINTS[0].color;
}

/** Warm white LED, about 3000 K. */
export const LED_COLOR = '#ffb46b';
