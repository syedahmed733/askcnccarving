import { useEffect, useMemo } from 'react';
import { Color, DoubleSide, FrontSide, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, type BufferGeometry } from 'three';
import { backlitWallColor, PARTITION_LED_GLOW } from '../../materials/backlight';
import { resolveFinish } from '../../materials/finishes';
import { getBacklightTexture } from '../../materials/glowTexture';
import { computeBorderBoards, computePanelLayout, PANEL_MARGIN, type BorderBoard } from '../../materials/panelLayout';
import { computeTextureTransform, type Size2 } from '../../materials/textureTransform';
import { useQuality } from '../quality';
import { mapToSurfaceUV } from './surfaceUV';
import type { DesignProps } from './types';
import { useDesignTextures } from './useDesignTextures';

/** 18 mm board, standard CNC MDF / Acrylic grill thickness. */
const THICKNESS = 0.022;
/** Front face standoff from the wall so warm 3000K cove light washes behind the cutouts. */
const STANDOFF_PANELS = 0.055;
const STANDOFF_FULL = 0.038;
const FRAME_THICKNESS = 0.022;
/** Distance from the surface to the front of a framed border board. */
export const GRILL_BORDER_DEPTH = STANDOFF_PANELS;

function PanelFrame({ width, height, depth, color }: { width: number; height: number; depth: number; color: string }) {
  const mat = useMemo(
    () => new MeshStandardMaterial({ color: new Color(color).multiplyScalar(0.92), roughness: 0.35, metalness: 0.35 }),
    [color],
  );
  useEffect(() => () => mat.dispose(), [mat]);

  return (
    <group position={[0, 0, -depth / 2]}>
      {/* Top & Bottom Frame Rails */}
      <mesh position={[0, height / 2 + FRAME_THICKNESS / 2, 0]} material={mat} raycast={() => null}>
        <boxGeometry args={[width + FRAME_THICKNESS * 2, FRAME_THICKNESS, depth]} />
      </mesh>
      <mesh position={[0, -height / 2 - FRAME_THICKNESS / 2, 0]} material={mat} raycast={() => null}>
        <boxGeometry args={[width + FRAME_THICKNESS * 2, FRAME_THICKNESS, depth]} />
      </mesh>
      {/* Left & Right Frame Stiles */}
      <mesh position={[-width / 2 - FRAME_THICKNESS / 2, 0, 0]} material={mat} raycast={() => null}>
        <boxGeometry args={[FRAME_THICKNESS, height, depth]} />
      </mesh>
      <mesh position={[width / 2 + FRAME_THICKNESS / 2, 0, 0]} material={mat} raycast={() => null}>
        <boxGeometry args={[FRAME_THICKNESS, height, depth]} />
      </mesh>
    </group>
  );
}

interface SheetProps {
  geometry: BufferGeometry;
  size: Size2;
  front: MeshStandardMaterial;
  edge: MeshStandardMaterial;
  layers: number;
  /** Paint colour behind the board, lit by the LED strip; omitted when the LED is off. */
  litWallColor?: string;
  /** Trim frame colour; omitted for an unframed full-surface sheet. */
  frameColor?: string;
  /** Seen from both sides (a partition): the back is a finished face too. */
  twoSided?: boolean;
}

/**
 * One carved board: stacked layers give the cut-outs their depth, an optional
 * lit plate behind shows the LED-lit paint through the openings.
 */
function GrillSheet({ geometry, size, front, edge, layers, litWallColor, frameColor, twoSided }: SheetProps) {
  // LED on: the wall behind the panel, in its own paint colour, lit by the strip
  // (a little brighter towards the edges where the strip runs). LED off: no plate,
  // so the real wall shows through the cutouts.
  const litWallMat = useMemo(
    () =>
      litWallColor
        ? new MeshBasicMaterial({
            color: backlitWallColor(litWallColor),
            map: getBacklightTexture(size.width, size.height, 0),
            toneMapped: false,
          })
        : null,
    [litWallColor, size.width, size.height],
  );
  // The map comes from a shared cache, so only the material is disposed.
  useEffect(() => () => litWallMat?.dispose(), [litWallMat]);

  return (
    <>
      {Array.from({ length: layers }, (_, i) => (
        <mesh
          key={i}
          geometry={geometry}
          material={i === 0 || (twoSided && i === layers - 1) ? front : edge}
          position={[0, 0, -(i * THICKNESS) / (layers - 1)]}
          raycast={() => null}
        />
      ))}
      {litWallMat && (
        <mesh geometry={geometry} material={litWallMat} position={[0, 0, -THICKNESS - 0.008]} raycast={() => null} />
      )}
      {frameColor && <PanelFrame width={size.width} height={size.height} depth={THICKNESS + 0.014} color={frameColor} />}
    </>
  );
}

/** A framed board on a border, its pattern lined up with its neighbours. */
function BorderSheet({ board, surfaceSize, ...rest }: Omit<SheetProps, 'geometry' | 'size'> & {
  board: BorderBoard;
  surfaceSize: Size2;
}) {
  const geometry = useMemo(
    () => mapToSurfaceUV(new PlaneGeometry(board.width, board.height), board, surfaceSize),
    [board, surfaceSize],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group position={[board.x, board.y, STANDOFF_PANELS]}>
      <GrillSheet geometry={geometry} size={board} {...rest} />
    </group>
  );
}

/**
 * Architectural CNC cut-out panel with 18–22mm physical depth, perimeter trim frame,
 * and the wall paint visible through the carved openings (lit by the LED strip when it is on).
 */
export function GrillDesign({ design, applied, surfaceSize, surfaceHole, surfaceType, wallColor }: DesignProps) {
  const quality = useQuality((s) => s.quality);
  // Memoised so the materials below are rebuilt only when the finish or its colour changes.
  const finish = useMemo(
    () => resolveFinish('grill', applied.finish, applied.finishColor),
    [applied.finish, applied.finishColor],
  );

  const boards = useMemo(
    () => (surfaceHole ? computeBorderBoards(surfaceSize, surfaceHole) : null),
    [surfaceSize, surfaceHole],
  );
  // A partition always holds one board filling its frame.
  const partition = surfaceType === 'partition';
  const panels = !boards && !partition && applied.layout === 'panels';
  const ledGlow = partition && applied.backlight;

  const placement = useMemo(
    () =>
      panels
        ? computePanelLayout(surfaceSize, design.tileSize, applied.panelCount, applied.scale, applied.rotation)
        : null,
    [panels, surfaceSize, design.tileSize, applied.panelCount, applied.scale, applied.rotation],
  );
  // Full surface and border boards both map the pattern across the whole surface.
  const transform = useMemo(
    () =>
      placement
        ? { repeatX: 1, repeatY: 1, rotation: 0 }
        : computeTextureTransform(surfaceSize, design.tileSize, applied.scale, applied.rotation),
    [placement, surfaceSize, design.tileSize, applied.scale, applied.rotation],
  );
  const sheet = placement ? { width: placement.width, height: placement.height } : surfaceSize;

  const tex = useDesignTextures(design, !!finish.wood, transform, [sheet.width / 1.2, sheet.height / 1.2]);

  const [front, edge] = useMemo(() => {
    const base = {
      alphaMap: tex.alphaMap ?? null,
      alphaTest: 0.48,
      side: partition ? DoubleSide : FrontSide,
      roughness: Math.min(0.55, finish.roughness),
      metalness: finish.metalness,
      map: finish.wood ? (tex.wood ?? null) : null,
      normalMap: tex.normalMap ?? null,
    };
    const frontMat = new MeshStandardMaterial({ ...base, color: new Color(finish.color) });
    // Inner CNC cut walls are shaded darker to emphasize physical depth
    const edgeMat = new MeshStandardMaterial({ ...base, color: new Color(finish.color).multiplyScalar(0.52) });
    if (ledGlow) {
      // LED strip inside the partition frame: warm light on the board in its own colour (or wood grain).
      for (const [m, k] of [[frontMat, 1], [edgeMat, 0.6]] as const) {
        m.emissive = PARTITION_LED_GLOW.clone().multiplyScalar(k);
        if (finish.wood && tex.wood) m.emissiveMap = tex.wood;
        else m.emissive.multiply(new Color(finish.color));
      }
    }
    return [frontMat, edgeMat];
  }, [tex, finish, partition, ledGlow]);

  useEffect(() => () => [front, edge].forEach((m) => m.dispose()), [front, edge]);

  const geometry = useMemo(() => new PlaneGeometry(sheet.width, sheet.height), [sheet.width, sheet.height]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const layers = quality === 'high' ? 10 : 4;
  // On a partition the cut-outs stay open, so the room behind shows through even with the LED on.
  const shared = { front, edge, layers, litWallColor: applied.backlight && !partition ? wallColor : undefined };

  // Backlight is shown only through the CNC cutouts (lit wall plate);
  // no halo is painted on the wall around the panel.
  if (boards) {
    return (
      <>
        {boards.map((b) => (
          <BorderSheet key={`${b.x}:${b.y}`} board={b} surfaceSize={surfaceSize} frameColor={finish.color} {...shared} />
        ))}
      </>
    );
  }

  if (!placement) {
    // On a partition the board sits in the middle of the frame depth.
    return (
      <group position={[0, 0, partition ? THICKNESS / 2 : STANDOFF_FULL]}>
        <GrillSheet geometry={geometry} size={sheet} twoSided={partition} {...shared} />
      </group>
    );
  }

  const yc = surfaceType === 'wall' ? (PANEL_MARGIN.bottom - PANEL_MARGIN.top) / 2 : 0;
  const rot = applied.rotation === 90 ? Math.PI / 2 : 0;

  return (
    <>
      {placement.xs.map((x) => (
        <group key={x} position={[x, yc, STANDOFF_PANELS]} rotation={[0, 0, rot]}>
          <GrillSheet geometry={geometry} size={sheet} frameColor={finish.color} {...shared} />
        </group>
      ))}
    </>
  );
}
