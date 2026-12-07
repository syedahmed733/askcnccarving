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
}

/** Tinted overlay and border drawn just in front of a surface. Not interactive. */
export function SurfaceHighlight({ size, selected, hovered }: Props) {
  if (!selected && !hovered) return null;
  const { width: w, height: h } = size;
  const opacity = selected ? 0.05 : 0.05;

  const edges: { pos: [number, number, number]; dim: [number, number] }[] = [
    { pos: [0, h / 2 - BORDER / 2, 0], dim: [w, BORDER] },
    { pos: [0, -h / 2 + BORDER / 2, 0], dim: [w, BORDER] },
    { pos: [-w / 2 + BORDER / 2, 0, 0], dim: [BORDER, h] },
    { pos: [w / 2 - BORDER / 2, 0, 0], dim: [BORDER, h] },
  ];

  return (
    <group position={[0, 0, OFFSET]} name="surface-highlight">
      <mesh renderOrder={2}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color={HIGHLIGHT_COLOR} transparent opacity={opacity} depthWrite={false} />
      </mesh>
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
