/**
 * Interface colours used inside the 3D room.
 *
 * The selection outline reads --color-highlight from tokens/colors/highlight.css,
 * so the 3D room and the HTML controls always use the same highlight colour.
 * Room materials (paints, panel finishes, furniture, lights) are part of the
 * product preview, not the website theme; they live in features/visualizer.
 */
function cssColor(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

export const sceneTheme = {
  /** Outline and tint on the hovered/selected wall or ceiling. */
  highlight: cssColor('--color-highlight', '#2f8fe0'),
  /** Brand accent on the CNC machine in the home page hero (gantry sides, carriage). */
  accent: cssColor('--color-secondary', '#9a7646'),
  /** Behind the room, visible only while it loads. */
  backdrop: '#1d1b19',
};
