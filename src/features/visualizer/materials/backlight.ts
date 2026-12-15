import { Color } from 'three';

/** Near-neutral warm white, so the wall keeps its own hue when lit. */
const LED_LIGHT = new Color('#fff0e0');
/** How much brighter the wall behind a panel is than the rest of the room when the LED is on. */
export const BACKLIGHT_EXPOSURE = 3;
/**
 * Brightest the lit wall may get. Light paints (greige, ivory) would otherwise turn near-white
 * behind a cream or white panel, so the cut-outs vanish into the face. Capped here, the paint
 * shows behind the pattern as a clear background on every wall and the ceiling, as it does
 * with the charcoal feature wall (which stays below the cap and is unchanged).
 */
export const MAX_BACKLIT_LUMINANCE = 0.3;

export const luminance = (c: Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;


/** Brightest cove light on the ceiling tray, which has no panel face in front of it to keep contrast with. */
export const MAX_COVE_LUMINANCE = 0.5;

/**
 * Cove light on a painted ceiling: the paint lit by the same warm white as the wall
 * backlight, so the colour reads even on dark paints and keeps its own hue.
 * Returned as `#rrggbb` (sRGB) for a glow material colour.
 */
export function ledLitPaint(paint: string): string {
  const c = new Color(paint).multiply(LED_LIGHT).multiplyScalar(BACKLIGHT_EXPOSURE);
  const l = luminance(c);
  if (l > MAX_COVE_LUMINANCE) c.multiplyScalar(MAX_COVE_LUMINANCE / l);
  return `#${c.getHexString()}`;
}

/**
 * Colour of the wall seen through a grill's cutouts with the LED strip on: the wall paint
 * lit by warm white light (linear RGB, for an unlit material).
 */
export function backlitWallColor(wall: string): Color {
  const c = new Color(wall).multiply(LED_LIGHT).multiplyScalar(BACKLIGHT_EXPOSURE);
  const l = luminance(c);
  if (l > MAX_BACKLIT_LUMINANCE) c.multiplyScalar(MAX_BACKLIT_LUMINANCE / l);
  return c;
}

/**
 * Glow on a partition board lit by the LED strip inside its frame, as an emissive
 * colour multiplied by the board's own colour (or wood texture). Warm, and kept low
 * so the finish still reads and the board stays below the bloom threshold.
 */
export const PARTITION_LED_GLOW = new Color(LED_LIGHT).multiply(new Color('#ffcf9a')).multiplyScalar(0.3);
