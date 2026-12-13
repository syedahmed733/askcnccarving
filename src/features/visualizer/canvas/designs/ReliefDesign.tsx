import { useEffect, useMemo } from 'react';
import { BoxGeometry, Color, type Material, MeshStandardMaterial, PlaneGeometry, Vector2 } from 'three';
import { LED_COLOR, resolveFinish } from '../../materials/finishes';
import { computeBorderBoards, computePanelLayout, PANEL_MARGIN, type BorderBoard } from '../../materials/panelLayout';
import { computeTextureTransform, type Size2 } from '../../materials/textureTransform';
import { BacklightGlow } from '../Glow';
import { useQuality } from '../quality';
import { mapToSurfaceUV } from './surfaceUV';
import type { DesignProps } from './types';
import { useDesignTextures } from './useDesignTextures';

const PANEL_DEPTH = 0.038;
const PANEL_STANDOFF = 0.036;
/** Distance from the surface to the front of a border board, including the carved relief. */
export const RELIEF_BORDER_DEPTH = PANEL_STANDOFF + PANEL_DEPTH + 0.02;

/** A relief board on a border, its pattern lined up with its neighbours. */
function BorderBoardMesh({ board, surfaceSize, materials, segsPerMetre, backlight, coveStripMat }: {
  board: BorderBoard;
  surfaceSize: Size2;
  materials: Material[];
  segsPerMetre: number;
  backlight: boolean;
  coveStripMat: Material;
}) {
  const geometry = useMemo(() => {
    const sx = Math.max(8, Math.round(board.width * segsPerMetre));
    const sy = Math.max(8, Math.round(board.height * segsPerMetre));
    return mapToSurfaceUV(new BoxGeometry(board.width, board.height, PANEL_DEPTH, sx, sy, 1), board, surfaceSize);
  }, [board, surfaceSize, segsPerMetre]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <group position={[board.x, board.y, 0]}>
      {backlight && (
        <>
          <BacklightGlow inner={board} spread={0.2} position={[0, 0, 0.004]} intensity={1.2} />
          <mesh position={[0, 0, PANEL_STANDOFF - 0.006]} material={coveStripMat} raycast={() => null}>
            <planeGeometry args={[board.width - 0.02, board.height - 0.02]} />
          </mesh>
        </>
      )}
      <mesh geometry={geometry} material={materials} position={[0, 0, PANEL_STANDOFF + PANEL_DEPTH / 2]} raycast={() => null} />
    </group>
  );
}

/**
 * 3D Wave Boards, MDF 3D Boards, and Sandstone Carvings with real vertex relief,
 * sculpted normal highlights, and warm 3000K perimeter cove lighting.
 */
export function ReliefDesign({ design, applied, surfaceSize, surfaceHole, surfaceType }: DesignProps) {
  const quality = useQuality((s) => s.quality);
  // Memoised so the materials below are rebuilt only when the finish or its colour changes.
  const finish = useMemo(
    () => resolveFinish('relief', applied.finish, applied.finishColor),
    [applied.finish, applied.finishColor],
  );

  const boards = useMemo(
    () => (surfaceHole ? computeBorderBoards(surfaceSize, surfaceHole) : null),
    [surfaceSize, surfaceHole],
  );
  const panels = !boards && applied.layout === 'panels';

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
  const tex = useDesignTextures(design, false, transform, [1, 1]);

  const [face, side, coveStripMat] = useMemo(() => {
    const photo = !!finish.photo;
    const heightSource = tex.normalMap ? null : (tex.map ?? null);
    const faceMat = new MeshStandardMaterial({
      map: photo ? (tex.map ?? null) : null,
      color: new Color(finish.color),
      normalMap: tex.normalMap ?? null,
      normalScale: new Vector2(photo ? 1.8 : 3.2, photo ? 1.8 : 3.2),
      bumpMap: heightSource,
      bumpScale: 0.025,
      displacementMap: tex.map ?? null,
      displacementScale: quality === 'high' ? 0.028 : 0.014,
      displacementBias: -0.01,
      roughness: Math.min(0.68, finish.roughness),
      metalness: finish.metalness,
    });
    const sideMat = new MeshStandardMaterial({
      color: new Color(photo ? '#c7baa8' : finish.color).multiplyScalar(0.72),
      roughness: 0.75,
    });
    const ledMat = new MeshStandardMaterial({
      color: new Color('#ffe0b2'),
      emissive: new Color(LED_COLOR),
      emissiveIntensity: 2.2,
      toneMapped: false,
    });
    return [faceMat, sideMat, ledMat];
  }, [tex, finish, quality]);

  useEffect(() => () => [face, side, coveStripMat].forEach((m) => m.dispose()), [face, side, coveStripMat]);

  const segs = quality === 'high' ? 96 : 32;
  const geometry = useMemo(
    () =>
      boards
        ? null
        : placement
          ? new BoxGeometry(placement.width, placement.height, PANEL_DEPTH, segs, segs, 1)
          : new PlaneGeometry(surfaceSize.width - 0.06, surfaceSize.height - 0.06, segs, segs),
    [boards, placement, surfaceSize, segs],
  );
  useEffect(() => () => geometry?.dispose(), [geometry]);

  // BoxGeometry material order: +x, -x, +y, -y, +z (carved face), -z.
  const materials = [side, side, side, side, face, side];

  if (boards) {
    return (
      <>
        {boards.map((b) => (
          <BorderBoardMesh
            key={`${b.x}:${b.y}`}
            board={b}
            surfaceSize={surfaceSize}
            materials={materials}
            segsPerMetre={quality === 'high' ? 60 : 20}
            backlight={applied.backlight}
            coveStripMat={coveStripMat}
          />
        ))}
      </>
    );
  }

  if (!placement) {
    return (
      <>
        {applied.backlight && (
          <BacklightGlow
            inner={{ width: surfaceSize.width - 0.14, height: surfaceSize.height - 0.14 }}
            spread={0.35}
            position={[0, 0, 0.004]}
            intensity={1.3}
          />
        )}
        <mesh geometry={geometry!} material={face} position={[0, 0, 0.024]} raycast={() => null} />
      </>
    );
  }

  const yc = surfaceType === 'wall' ? (PANEL_MARGIN.bottom - PANEL_MARGIN.top) / 2 : 0;
  const rot = applied.rotation === 90 ? Math.PI / 2 : 0;

  return (
    <>
      {placement.xs.map((x) => (
        <group key={x}>
          {applied.backlight && (
            <>
              <BacklightGlow inner={placement.footprint} spread={0.34} position={[x, yc, 0.004]} intensity={1.35} />
              {/* Recessed LED cove rim behind the 3D relief panel */}
              <mesh position={[x, yc, PANEL_STANDOFF - 0.006]} rotation={[0, 0, rot]} material={coveStripMat} raycast={() => null}>
                <planeGeometry args={[placement.width - 0.02, placement.height - 0.02]} />
              </mesh>
            </>
          )}
          <mesh
            geometry={geometry!}
            material={materials}
            position={[x, yc, PANEL_STANDOFF + PANEL_DEPTH / 2]}
            rotation={[0, 0, rot]}
            raycast={() => null}
          />
        </group>
      ))}
    </>
  );
}
