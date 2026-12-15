import { useEffect, useMemo, useState } from 'react';
import { MeshReflectorMaterial, useTexture } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { BoxGeometry, Color, InstancedMesh, MeshStandardMaterial, Object3D, type Texture } from 'three';
import { CompileGate } from '../../../components/three/CompileGate';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { PaintLightLevel } from '../../../types/visualizer';
import { ledLitPaint } from '../materials/backlight';
import { LED_COLOR, paintColor } from '../materials/finishes';
import { getSurface, LIVING, ROOM_Z } from '../rooms/livingRoom';
import { COLLIDER_FLAG } from './CameraRig';
import { WALNUT_URL } from './designs/useDesignTextures';
import { BacklightGlow, EdgeGlow } from './Glow';
import { useQuality, type Quality } from './quality';
import { tiledColour, tiledCopy, tiledData } from './textures';
import { usePaintMaterial } from './usePaintMaterial';

const { width: W, depth: D, height: H, dropHeight: DH, border: B, column: C, ledGap: G } = LIVING;
const { front: FZ, back: BZ, centre: CZ } = ROOM_Z;
const FEATURE_W = W - 2 * C - 2 * G;

/** Fixed parts of the room swallow clicks so the wall behind is not selected by accident. */
const block = (e: ThreeEvent<PointerEvent | MouseEvent>) => e.stopPropagation();

function useRepeatTexture(url: string, repeat: [number, number], srgb = true): Texture {
  const source = useTexture(url, srgb ? tiledColour : tiledData);
  const [rx, ry] = repeat;
  const tex = useMemo(() => {
    const t = tiledCopy(source, srgb);
    t.repeat.set(rx, ry);
    return t;
  }, [source, rx, ry, srgb]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

export const MARBLE_URL = '/assets/textures/marble_01/diffuse.webp';
export const MARBLE_ROUGH_URL = '/assets/textures/marble_01/rough.webp';

function FloorMaterial({ quality, map, rough }: { quality: Quality; map: Texture; rough: Texture }) {
  return quality === 'high' ? (
    <MeshReflectorMaterial
      map={map}
      roughnessMap={rough}
      color="#f2ede6"
      roughness={0.35}
      metalness={0}
      blur={[400, 120]}
      resolution={512}
      mixBlur={1}
      mixStrength={0.55}
      mixContrast={1}
      depthScale={0.6}
      minDepthThreshold={0.6}
      maxDepthThreshold={1.3}
      mirror={0}
    />
  ) : (
    <meshStandardMaterial map={map} roughnessMap={rough} color="#f2ede6" roughness={0.3} />
  );
}

/**
 * Marble floor: reflective at high quality, plain at low. When the quality changes, the new
 * floor material is compiled out of sight while the old one stays on screen, then swapped in,
 * so the change never stalls a frame.
 */
function MarbleFloor() {
  const quality = useQuality((s) => s.quality);
  const [shown, setShown] = useState(quality);
  const map = useRepeatTexture(MARBLE_URL, [W / 1.6, D / 1.6]);
  const rough = useRepeatTexture(MARBLE_ROUGH_URL, [W / 1.6, D / 1.6], false);
  const floor = { rotation: [-Math.PI / 2, 0, 0] as [number, number, number], position: [0, 0, CZ] as [number, number, number] };
  return (
    <>
      <mesh {...floor} userData={{ [COLLIDER_FLAG]: true }}>
        <planeGeometry args={[W, D]} />
        <FloorMaterial quality={shown} map={map} rough={rough} />
      </mesh>
      {quality !== shown && (
        <CompileGate key={quality} offscreen onReady={() => setShown(quality)}>
          <mesh {...floor} raycast={() => null}>
            <planeGeometry args={[W, D]} />
            <FloorMaterial quality={quality} map={map} rough={rough} />
          </mesh>
        </CompileGate>
      )}
    </>
  );
}

const CEILING = getSurface('ceiling');

/** Usual light on the recessed tray and on the step faces around it (see SurfaceDefinition.paintLightLevel). */
const TRAY_PAINT_LIGHT_LEVEL: PaintLightLevel = { high: 0.17, low: 0.17 };
const STEP_PAINT_LIGHT_LEVEL: PaintLightLevel = { high: 0.49, low: 0.63 };

/**
 * Drop-ceiling border with a recessed tray, and warm LED cove.
 * The customizable ceiling surface is the underside of the border (SurfaceMesh);
 * the step and the tray take the same paint but no design.
 */
function TrayCeiling() {
  const inner = { width: W - 2 * B, height: D - 2 * B };
  const paint = useVisualizerStore((s) => s.paints.ceiling) ?? CEILING.defaultPaint;
  const trayPaint = usePaintMaterial(paintColor(paint), TRAY_PAINT_LIGHT_LEVEL);
  const stepPaint = usePaintMaterial(paintColor(paint), STEP_PAINT_LIGHT_LEVEL);
  const t = H - DH;
  const parts: { pos: [number, number, number]; size: [number, number, number] }[] = [
    { pos: [0, DH + t / 2, FZ + B / 2], size: [W, t, B] },
    { pos: [0, DH + t / 2, BZ - B / 2], size: [W, t, B] },
    { pos: [-W / 2 + B / 2, DH + t / 2, CZ], size: [B, t, D - 2 * B] },
    { pos: [W / 2 - B / 2, DH + t / 2, CZ], size: [B, t, D - 2 * B] },
  ];
  const strip = new Color(LED_COLOR).multiplyScalar(3.2);
  const ledLines: { pos: [number, number, number]; size: [number, number, number] }[] = [
    { pos: [0, H - 0.012, CZ - inner.height / 2 + 0.006], size: [inner.width, 0.012, 0.012] },
    { pos: [0, H - 0.012, CZ + inner.height / 2 - 0.006], size: [inner.width, 0.012, 0.012] },
    { pos: [-inner.width / 2 + 0.006, H - 0.012, CZ], size: [0.012, 0.012, inner.height] },
    { pos: [inner.width / 2 - 0.006, H - 0.012, CZ], size: [0.012, 0.012, inner.height] },
  ];
  return (
    <group onClick={block} onPointerOver={block}>
      <mesh position={[0, H, CZ]} rotation={[Math.PI / 2, 0, 0]} userData={{ [COLLIDER_FLAG]: true }} material={trayPaint}>
        <planeGeometry args={[inner.width, inner.height]} />
      </mesh>
      {parts.map((p, i) => (
        <mesh key={i} position={p.pos} userData={{ [COLLIDER_FLAG]: true }} material={stepPaint}>
          <boxGeometry args={p.size} />
        </mesh>
      ))}
      {ledLines.map((l, i) => (
        <mesh key={i} position={l.pos} raycast={() => null}>
          <boxGeometry args={l.size} />
          <meshBasicMaterial color={strip} toneMapped={false} />
        </mesh>
      ))}
      {/* Cove light washing the tray from its edges, in the paint's own hue (as the wall backlight). */}
      <EdgeGlow
        size={inner}
        spread={0.7}
        position={[0, H - 0.008, CZ]}
        rotation={[Math.PI / 2, 0, 0]}
        color={ledLitPaint(paintColor(paint))}
        intensity={1}
      />
    </group>
  );
}

/** Wall-wash light positions (Lighting.tsx). No fittings are drawn: the ceiling shows no lights. */
export const DOWNLIGHTS: { pos: [number, number, number]; aim: [number, number, number] }[] = [
  // Front (feature) wall
  { pos: [-1.6, DH - 0.005, FZ + 0.3], aim: [-1.6, 0.2, FZ] },
  { pos: [0, DH - 0.005, FZ + 0.3], aim: [0, 0.2, FZ] },
  { pos: [1.6, DH - 0.005, FZ + 0.3], aim: [1.6, 0.2, FZ] },
  // Side walls
  { pos: [-W / 2 + 0.3, DH - 0.005, -0.9], aim: [-W / 2, 0.2, -0.9] },
  { pos: [-W / 2 + 0.3, DH - 0.005, 1.0], aim: [-W / 2, 0.2, 1.0] },
  { pos: [-W / 2 + 0.3, DH - 0.005, 2.9], aim: [-W / 2, 0.2, 2.9] },
  { pos: [W / 2 - 0.3, DH - 0.005, -0.9], aim: [W / 2, 0.2, -0.9] },
  { pos: [W / 2 - 0.3, DH - 0.005, 1.0], aim: [W / 2, 0.2, 1.0] },
  { pos: [W / 2 - 0.3, DH - 0.005, 2.9], aim: [W / 2, 0.2, 2.9] },
  // Back wall
  { pos: [-1.6, DH - 0.005, BZ - 0.3], aim: [-1.6, 0.2, BZ] },
  { pos: [1.6, DH - 0.005, BZ - 0.3], aim: [1.6, 0.2, BZ] },
];

/** Fluted walnut columns either side of the feature wall, with vertical LED strips. */
function FlutedColumns() {
  const wood = useRepeatTexture(WALNUT_URL, [0.06, 1.2]);
  const slat = { w: 0.045, gap: 0.016, d: 0.04 };
  const count = Math.floor((C - slat.gap) / (slat.w + slat.gap));

  const [mesh, backing] = useMemo(() => {
    const geom = new BoxGeometry(slat.w, DH, slat.d);
    const mat = new MeshStandardMaterial({ map: wood, roughness: 0.55, color: '#ffffff' });
    const inst = new InstancedMesh(geom, mat, count * 2);
    const o = new Object3D();
    let k = 0;
    for (const side of [-1, 1]) {
      const x0 = side * (W / 2 - C / 2);
      const span = count * slat.w + (count - 1) * slat.gap;
      for (let i = 0; i < count; i++) {
        o.position.set(x0 - span / 2 + slat.w / 2 + i * (slat.w + slat.gap), DH / 2, FZ + 0.018 + slat.d / 2);
        o.updateMatrix();
        inst.setMatrixAt(k++, o.matrix);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    const back = new MeshStandardMaterial({ color: '#2a211b', roughness: 0.8 });
    return [inst, back];
  }, [wood, count, slat.w, slat.gap, slat.d]);
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as MeshStandardMaterial).dispose();
      backing.dispose();
    },
    [mesh, backing],
  );

  const led = new Color(LED_COLOR).multiplyScalar(3);
  const ledX = FEATURE_W / 2 + G / 2;

  return (
    <group onClick={block} onPointerOver={block}>
      <primitive object={mesh} raycast={() => null} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * (W / 2 - C / 2), DH / 2, FZ + 0.009]} material={backing}>
            <boxGeometry args={[C, DH, 0.018]} />
          </mesh>
          <mesh position={[side * ledX, DH / 2, FZ + 0.02]} raycast={() => null}>
            <boxGeometry args={[0.012, DH, 0.012]} />
            <meshBasicMaterial color={led} toneMapped={false} />
          </mesh>
          {/* LED light spilling onto the edge of the feature wall. */}
          <BacklightGlow
            inner={{ width: 0.02, height: DH - 0.2 }}
            spread={0.3}
            position={[side * ledX, DH / 2, FZ + 0.003]}
            intensity={0.7}
          />
        </group>
      ))}
    </group>
  );
}

/** Slim recessed skirting (shadow gap) along all walls. */
function ShadowGap() {
  const h = 0.06;
  const items: { pos: [number, number, number]; size: [number, number, number] }[] = [
    { pos: [0, h / 2, FZ + 0.006], size: [FEATURE_W, h, 0.012] },
    { pos: [0, h / 2, BZ - 0.006], size: [W, h, 0.012] },
    { pos: [-W / 2 + 0.006, h / 2, CZ], size: [0.012, h, D] },
    { pos: [W / 2 - 0.006, h / 2, CZ], size: [0.012, h, D] },
  ];
  return (
    <>
      {items.map((s, i) => (
        <mesh key={i} position={s.pos} raycast={() => null}>
          <boxGeometry args={s.size} />
          <meshStandardMaterial color="#26231f" roughness={0.6} />
        </mesh>
      ))}
    </>
  );
}

export function RoomShell() {
  return (
    <>
      <MarbleFloor />
      <TrayCeiling />
      <FlutedColumns />
      <ShadowGap />
    </>
  );
}
