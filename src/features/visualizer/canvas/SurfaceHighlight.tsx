import { sceneTheme } from '../../../theme/scene';
import type { Size2 } from '../materials/textureTransform';

const HIGHLIGHT_COLOR = sceneTheme.highlight;
const BORDER = 0.035;
/** In front of the deepest design (relief panels reach 0.065 m), so the border is never hidden behind cut-outs. */
const OFFSET = 0.075;

interface Props {
  size: Size2;
  selected: boolean;
  hovered: boolean;
  /** Distance in front of the surface; defaults to just in front of the deepest design. */
  offset?: number;
}

/**
 * Border in front of the selected surface; tinted overlay on a hovered one. Not interactive.
 * The selected surface gets no tint, so its paint and finish show in their true colours.
 */
export function SurfaceHighlight({ size, selected, hovered, offset = OFFSET }: Props) {
  if (!selected && !hovered) return null;
  const { width: w, height: h } = size;

  const edges: { pos: [number, number, number]; dim: [number, number] }[] = [
    { pos: [0, h / 2 - BORDER / 2, 0], dim: [w, BORDER] },
    { pos: [0, -h / 2 + BORDER / 2, 0], dim: [w, BORDER] },
    { pos: [-w / 2 + BORDER / 2, 0, 0], dim: [BORDER, h] },
    { pos: [w / 2 - BORDER / 2, 0, 0], dim: [BORDER, h] },
  ];

  return (
    <group position={[0, 0, offset]} name="surface-highlight">
      {!selected && (
        <mesh renderOrder={2}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color={HIGHLIGHT_COLOR} transparent opacity={0.05} depthWrite={false} />
        </mesh>
      )}
      {selected &&
        edges.map((e, i) => (
          <mesh key={i} position={e.pos} renderOrder={3}>
            <planeGeometry args={e.dim} />
            <meshBasicMaterial color={HIGHLIGHT_COLOR} transparent opacity={0.9} depthWrite={false} />
          </mesh>
        ))}
    </group>
  );
}
