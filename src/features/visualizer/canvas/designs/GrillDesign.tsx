import { useEffect, useMemo } from 'react';
import { Color, FrontSide, MeshStandardMaterial, PlaneGeometry } from 'three';
import { FINISHES, isFinishAllowed, LED_COLOR } from '../../materials/finishes';
import { computePanelLayout, PANEL_MARGIN } from '../../materials/panelLayout';
import { computeTextureTransform } from '../../materials/textureTransform';
import { BacklightGlow } from '../Glow';
import { useQuality } from '../quality';
import type { DesignProps } from './types';
import { useDesignTextures } from './useDesignTextures';

/** 18 mm board, standard CNC MDF / Acrylic grill thickness. */
const THICKNESS = 0.022;
/** Front face standoff from the wall so warm 3000K cove light washes behind the cutouts. */
const STANDOFF_PANELS = 0.055;
const STANDOFF_FULL = 0.038;
const FRAME_THICKNESS = 0.022;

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

/**
 * Architectural CNC cut-out panel with 18–22mm physical depth, perimeter trim frame,
 * and a warm 3000K LED diffuser backing plate visible through the carved openings.
 */
export function GrillDesign({ design, applied, surfaceSize, surfaceType }: DesignProps) {
  const quality = useQuality((s) => s.quality);
  const finish = FINISHES[isFinishAllowed('grill', applied.finish) ? applied.finish : 'white'];
  const panels = applied.layout === 'panels';

  const placement = useMemo(
    () =>
      panels
        ? computePanelLayout(surfaceSize, design.tileSize, applied.panelCount, applied.scale, applied.rotation)
        : null,
    [panels, surfaceSize, design.tileSize, applied.panelCount, applied.scale, applied.rotation],
  );
  const transform = useMemo(
    () =>
      placement
        ? { repeatX: 1, repeatY: 1, rotation: 0 }
        : computeTextureTransform(surfaceSize, design.tileSize, applied.scale, applied.rotation),
    [placement, surfaceSize, design.tileSize, applied.scale, applied.rotation],
  );
  const sheet = placement ? { width: placement.width, height: placement.height } : surfaceSize;

  const tex = useDesignTextures(design, !!finish.wood, transform, [sheet.width / 1.2, sheet.height / 1.2]);

  const [front, edge, ledDiffuserMat, darkBackingMat] = useMemo(() => {
    const base = {
      alphaMap: tex.alphaMap ?? null,
      alphaTest: 0.48,
      side: FrontSide,
      roughness: Math.min(0.55, finish.roughness),
      metalness: finish.metalness,
      map: finish.wood ? (tex.wood ?? null) : null,
      normalMap: tex.normalMap ?? null,
    };
    const frontMat = new MeshStandardMaterial({ ...base, color: new Color(finish.color) });
    // Inner CNC cut walls are shaded darker to emphasize physical depth
    const edgeMat = new MeshStandardMaterial({ ...base, color: new Color(finish.color).multiplyScalar(0.52) });

    // Warm 3000K golden LED light sheet seen directly through the CNC cutout holes
    const ledMat = new MeshStandardMaterial({
      color: new Color('#ffd9a0'),
      emissive: new Color(LED_COLOR),
      emissiveIntensity: 1.85,
      roughness: 0.9,
      toneMapped: false,
    });

    // Architectural dark bronze/charcoal backing when backlight is turned off
    const backMat = new MeshStandardMaterial({
      color: new Color('#221f1d'),
      roughness: 0.85,
    });

    return [frontMat, edgeMat, ledMat, backMat];
  }, [tex, finish]);

  useEffect(
    () => () => [front, edge, ledDiffuserMat, darkBackingMat].forEach((m) => m.dispose()),
    [front, edge, ledDiffuserMat, darkBackingMat],
  );

  const geometry = useMemo(() => new PlaneGeometry(sheet.width, sheet.height), [sheet.width, sheet.height]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const layers = quality === 'high' ? 10 : 4;
  const board = (
    <>
      {Array.from({ length: layers }, (_, i) => (
        <mesh
          key={i}
          geometry={geometry}
          material={i === 0 ? front : edge}
          position={[0, 0, -(i * THICKNESS) / (layers - 1)]}
          raycast={() => null}
        />
      ))}
      {/* Glowing 3000K diffuser or dark shadow box directly behind the CNC holes */}
      <mesh
        geometry={geometry}
        material={applied.backlight ? ledDiffuserMat : darkBackingMat}
        position={[0, 0, -THICKNESS - 0.008]}
        raycast={() => null}
      />
      {placement && (
        <PanelFrame
          width={sheet.width}
          height={sheet.height}
          depth={THICKNESS + 0.014}
          color={finish.color}
        />
      )}
    </>
  );

  if (!placement) {
    return (
      <>
        {applied.backlight && (
          <BacklightGlow
            inner={{ width: surfaceSize.width - 0.3, height: surfaceSize.height - 0.3 }}
            spread={0.35}
            position={[0, 0, 0.004]}
            intensity={1.15}
          />
        )}
        <group position={[0, 0, STANDOFF_FULL]}>{board}</group>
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
            <BacklightGlow inner={placement.footprint} spread={0.32} position={[x, yc, 0.004]} intensity={1.35} />
          )}
          <group position={[x, yc, STANDOFF_PANELS]} rotation={[0, 0, rot]}>
            {board}
          </group>
        </group>
      ))}
    </>
  );
}