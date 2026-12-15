import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import {
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  ExtrudeGeometry,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  Vector3,
  type Group,
  type InstancedMesh,
  type Mesh,
} from 'three';
import { machineLook } from './look';

/** Height of the floor under the machine stand. The spoilboard top is y = 0. */
export const FLOOR_Y = -0.55;
/** Distance from the gantry centre line to the spindle axis (spindle hangs in front of the beam). */
export const SPINDLE_OFFSET = 0.23;

const BED_Z = -0.1;
const BED_DEPTH = 1.72;
const BED_TOP = -0.025;
const RAIL_X = 0.96;
const PLATE_X = 1.0;
const BEAM = { y: 0.64, h: 0.13, d: 0.15 } as const;

export interface MachineRig {
  /** Moves along z (the machine Y axis). */
  gantry: RefObject<Group | null>;
  /** Moves along x on the beam. */
  carriage: RefObject<Group | null>;
  /** Moves up and down; its origin is the bit tip. */
  spindle: RefObject<Group | null>;
  bit: RefObject<Group | null>;
  /** Status ring on the spindle that lights up while it runs. */
  ring: RefObject<Mesh | null>;
}

/** Spoilboard: MDF skimmed flat by the machine, with vacuum-zone grooves and old cut marks. */
function spoilboardTexture(): CanvasTexture {
  const w = 1024;
  const h = 832;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = machineLook.spoilboard;
  ctx.fillRect(0, 0, w, h);
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Surfacing passes: faint bands across the board.
  for (let y = 0; y < h; y += 14) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,235,200' : '60,40,20'},${0.025 + rand() * 0.03})`;
    ctx.fillRect(0, y, w, 7);
  }
  // Old through-cuts from earlier jobs.
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = `rgba(70,45,22,${0.12 + rand() * 0.18})`;
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    const x = rand() * w;
    const y = rand() * h;
    if (rand() > 0.5) ctx.arc(x, y, 20 + rand() * 160, rand() * 6, rand() * 6 + 2 + rand() * 3);
    else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 500, y + (rand() - 0.5) * 60);
    }
    ctx.stroke();
  }
  // Vacuum zone grooves.
  ctx.strokeStyle = 'rgba(45,28,14,0.55)';
  ctx.lineWidth = 3;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo((i * w) / 4, 0);
    ctx.lineTo((i * w) / 4, h);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
  for (let i = 0; i < w * h * 0.02; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,235,205,0.08)' : 'rgba(50,30,15,0.08)';
    ctx.fillRect(rand() * w, rand() * h, 1.5, 1.5);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Tooth pattern for the gear racks along the Y axis. */
function rackTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 4;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 16, 4);
  ctx.fillStyle = '#000000';
  ctx.fillRect(10, 0, 6, 4);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(BED_DEPTH / 0.008, 1);
  return t;
}

function useMaterials() {
  const m = useMemo(() => {
    const rack = rackTexture();
    return {
      // Powder-coated steel: a dielectric with a thin satin clear coat.
      frame: new MeshPhysicalMaterial({ color: machineLook.frame, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.45 }),
      // Anodised aluminium in the brand colour, sealed.
      accent: new MeshPhysicalMaterial({ color: machineLook.accent, metalness: 0.55, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.25 }),
      aluminium: new MeshStandardMaterial({ color: machineLook.aluminium, metalness: 0.75, roughness: 0.38 }),
      steel: new MeshStandardMaterial({ color: machineLook.steel, metalness: 1, roughness: 0.2 }),
      rack: new MeshStandardMaterial({ color: '#6d7278', metalness: 1, roughness: 0.4, bumpMap: rack, bumpScale: 2 }),
      black: new MeshStandardMaterial({ color: machineLook.black, metalness: 0.2, roughness: 0.5 }),
      chain: new MeshStandardMaterial({ color: machineLook.black, roughness: 0.62 }),
      spindle: new MeshStandardMaterial({ color: machineLook.spindle, metalness: 1, roughness: 0.22 }),
      carbide: new MeshStandardMaterial({ color: machineLook.carbide, metalness: 1, roughness: 0.3 }),
      hose: new MeshPhysicalMaterial({ color: machineLook.hose, roughness: 0.35, clearcoat: 0.6 }),
      rubber: new MeshStandardMaterial({ color: '#202124', roughness: 0.85 }),
      spoil: new MeshStandardMaterial({ map: spoilboardTexture(), roughness: 0.92 }),
      ring: new MeshStandardMaterial({ color: machineLook.accent, emissive: machineLook.accent, emissiveIntensity: 0 }),
    };
  }, []);
  useEffect(
    () => () =>
      Object.values(m).forEach((x) => {
        x.map?.dispose();
        x.bumpMap?.dispose();
        x.dispose();
      }),
    [m],
  );
  return m;
}

/** Rectangular aluminium extrusion with T-slots, extruded along x and centred on the origin. */
function useBeamGeometry(length: number) {
  const geometry = useMemo(() => {
    const hd = BEAM.d / 2;
    const hh = BEAM.h / 2;
    const slot = 0.012;
    const s = new Shape();
    s.moveTo(-hd, -hh);
    s.lineTo(hd, -hh);
    s.lineTo(hd, hh);
    // Two T-slots in the top face, one in the back face.
    for (const z of [0.035, -0.035]) {
      s.lineTo(z + slot / 2, hh);
      s.lineTo(z + slot / 2, hh - 0.006);
      s.lineTo(z - slot / 2, hh - 0.006);
      s.lineTo(z - slot / 2, hh);
    }
    s.lineTo(-hd, hh);
    s.lineTo(-hd, slot / 2);
    s.lineTo(-hd + 0.006, slot / 2);
    s.lineTo(-hd + 0.006, -slot / 2);
    s.lineTo(-hd, -slot / 2);
    s.lineTo(-hd, -hh);
    const g = new ExtrudeGeometry(s, { depth: length, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 });
    // Shape is in (z, y) with the back slot at -z; extrusion runs along local z. Turn it to run along x.
    g.translate(0, 0, -length / 2);
    g.rotateY(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }, [length]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

/** Trapezoid gantry side plate, in the (z, y) plane, extruded along x. */
function useSidePlateGeometry() {
  const geometry = useMemo(() => {
    const s = new Shape();
    const r = 0.02;
    const pts: [number, number][] = [
      [-0.19, 0.06],
      [0.19, 0.06],
      [0.1, BEAM.y + BEAM.h / 2 + 0.02],
      [-0.1, BEAM.y + BEAM.h / 2 + 0.02],
    ];
    s.moveTo(pts[0][0] + r, pts[0][1]);
    for (let i = 1; i <= pts.length; i++) {
      const [x, y] = pts[i % pts.length];
      const [nx, ny] = pts[(i + 1) % pts.length];
      const [px, py] = pts[i - 1];
      const inLen = Math.hypot(x - px, y - py);
      const outLen = Math.hypot(nx - x, ny - y);
      s.lineTo(x - ((x - px) / inLen) * r, y - ((y - py) / inLen) * r);
      s.quadraticCurveTo(x, y, x + ((nx - x) / outLen) * r, y + ((ny - y) / outLen) * r);
    }
    // Lightening hole.
    const hole = new Shape();
    hole.absarc(0, 0.36, 0.055, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 24 });
    g.translate(0, 0, -0.011);
    g.rotateY(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

function useHoseGeometry() {
  // Coolant hoses from the spindle's top fittings, looping up and back over the Z plate.
  return useMemo(
    () =>
      [-1, 1].map(
        (sx) =>
          new CatmullRomCurve3([
            new Vector3(sx * 0.03, 0.325, 0.045),
            new Vector3(sx * 0.04, 0.38, 0.07),
            new Vector3(sx * 0.05, 0.5, 0.05),
            new Vector3(sx * 0.055, 0.6, -0.02),
            new Vector3(sx * 0.05, 0.64, -0.1),
          ]),
      ),
    [],
  );
}

/** Servo motor with a gearbox; its shaft points along -y in local space. */
function Servo({ m, position, rotation, size = 0.07 }: { m: ReturnType<typeof useMaterials>; position: [number, number, number]; rotation?: [number, number, number]; size?: number }) {
  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[size, size * 1.6, size]} radius={0.006} smoothness={3} material={m.black} position={[0, size * 0.8, 0]} castShadow />
      <mesh material={m.aluminium} position={[0, size * 1.65, 0]}>
        <cylinderGeometry args={[size * 0.42, size * 0.42, size * 0.12, 24]} />
      </mesh>
      <mesh material={m.aluminium} position={[0, -size * 0.25, 0]} castShadow>
        <cylinderGeometry args={[size * 0.4, size * 0.45, size * 0.5, 24]} />
      </mesh>
      <mesh material={m.black} position={[size * 0.5, size * 1.25, 0]}>
        <boxGeometry args={[0.012, size * 0.35, size * 0.35]} />
      </mesh>
    </group>
  );
}

/**
 * Cable drag chain. One end is fixed at `fixed`, the other follows `moving()`
 * along the chain's axis (local x). The chain lies along the axis, rolls over
 * in a half loop, and comes back on top to the moving end.
 */
function DragChain({
  m,
  fixed,
  moving,
  length,
  radius = 0.04,
  links = 44,
  width = 0.045,
  position,
  rotation,
}: {
  m: ReturnType<typeof useMaterials>;
  fixed: number;
  moving: () => number;
  length: number;
  radius?: number;
  links?: number;
  width?: number;
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const ref = useRef<InstancedMesh>(null);
  const linkLen = length / links;
  const geometry = useMemo(() => new BoxGeometry(linkLen * 0.92, 0.024, width), [linkLen, width]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const tmp = useMemo(() => new Object3D(), []);

  const place = () => {
    const mesh = ref.current;
    if (!mesh) return;
    const mv = moving();
    const bottom = Math.max(0, (length - Math.PI * radius + mv - fixed) / 2);
    const loop = fixed + bottom;
    for (let i = 0; i < links; i++) {
      const u = (i + 0.5) * linkLen;
      let x: number;
      let y: number;
      let a: number;
      if (u < bottom) {
        x = fixed + u;
        y = 0;
        a = 0;
      } else if (u < bottom + Math.PI * radius) {
        const t = (u - bottom) / radius;
        x = loop + Math.sin(t) * radius;
        y = radius - Math.cos(t) * radius;
        a = t;
      } else {
        x = loop - (u - bottom - Math.PI * radius);
        y = 2 * radius;
        a = Math.PI;
      }
      tmp.position.set(x, y, 0);
      tmp.rotation.set(0, 0, a);
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(place);
  useFrame(place);

  return (
    <group position={position} rotation={rotation}>
      <instancedMesh ref={ref} args={[geometry, m.chain, links]} castShadow frustumCulled={false} />
    </group>
  );
}

/** An industrial gantry router: welded stand, vacuum bed, rack-driven gantry, water-cooled spindle. */
export function CncMachine({ rig }: { rig: MachineRig }) {
  const m = useMaterials();
  const beam = useBeamGeometry(PLATE_X * 2 - 0.025);
  const plate = useSidePlateGeometry();
  const hoses = useHoseGeometry();
  const legTop = BED_TOP - 0.12;
  const legH = legTop - (FLOOR_Y + 0.03);
  const legY = FLOOR_Y + 0.03 + legH / 2;
  const gantryZ = () => rig.gantry.current?.position.z ?? 0;
  const carriageX = () => rig.carriage.current?.position.x ?? 0;

  return (
    <group>
      {/* Stand: square steel tube, levelling feet */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <group key={`${sx}${sz}`} position={[sx * 0.9, 0, BED_Z + sz * 0.76]}>
            <RoundedBox args={[0.09, legH, 0.09]} radius={0.008} smoothness={3} material={m.frame} position={[0, legY, 0]} castShadow receiveShadow />
            <mesh material={m.steel} position={[0, FLOOR_Y + 0.02, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.04, 12]} />
            </mesh>
            <mesh material={m.rubber} position={[0, FLOOR_Y + 0.006, 0]} castShadow>
              <cylinderGeometry args={[0.035, 0.04, 0.012, 24]} />
            </mesh>
          </group>
        )),
      )}
      {[-1, 1].map((sz) => (
        <RoundedBox key={sz} args={[1.8, 0.06, 0.06]} radius={0.006} smoothness={3} material={m.frame} position={[0, FLOOR_Y + 0.13, BED_Z + sz * 0.76]} castShadow />
      ))}
      {[-1, 1].map((sx) => (
        <RoundedBox key={sx} args={[0.06, 0.06, 1.52]} radius={0.006} smoothness={3} material={m.frame} position={[sx * 0.9, FLOOR_Y + 0.13, BED_Z]} castShadow />
      ))}

      {/* Bed: steel frame, spoilboard, Y rails and gear racks */}
      <RoundedBox args={[2.0, 0.12, BED_DEPTH]} radius={0.01} smoothness={3} material={m.frame} position={[0, BED_TOP - 0.06, BED_Z]} castShadow receiveShadow />
      <mesh material={m.spoil} position={[0, BED_TOP / 2, BED_Z]} receiveShadow>
        <boxGeometry args={[1.86, -BED_TOP, 1.5]} />
      </mesh>
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh material={m.steel} position={[sx * RAIL_X, BED_TOP + 0.016, BED_Z]} castShadow receiveShadow>
            <boxGeometry args={[0.03, 0.032, BED_DEPTH - 0.02]} />
          </mesh>
          <mesh material={m.rack} position={[sx * (PLATE_X + 0.006), BED_TOP - 0.03, BED_Z]} rotation={[0, sx * (Math.PI / 2), 0]}>
            <boxGeometry args={[BED_DEPTH - 0.04, 0.03, 0.012]} />
          </mesh>
          {/* Hard stops at both ends of the rails */}
          {[-1, 1].map((sz) => (
            <mesh key={sz} material={m.rubber} position={[sx * RAIL_X, BED_TOP + 0.02, BED_Z + sz * (BED_DEPTH / 2 - 0.02)]}>
              <boxGeometry args={[0.05, 0.04, 0.03]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Y drag chain tray along the left side of the bed */}
      <mesh material={m.aluminium} position={[-(PLATE_X + 0.075), BED_TOP - 0.02, BED_Z]} castShadow>
        <boxGeometry args={[0.07, 0.006, BED_DEPTH]} />
      </mesh>
      <DragChain m={m} fixed={-0.25} moving={() => gantryZ() + 0.12} length={0.75 + Math.PI * 0.04} position={[-(PLATE_X + 0.075), BED_TOP - 0.005, 0]} rotation={[0, -Math.PI / 2, 0]} />

      {/* Gantry */}
      <group ref={rig.gantry}>
        {[-1, 1].map((sx) => (
          <group key={sx}>
            {/* Bearing blocks on the rail, foot plate, side plate */}
            {[-0.1, 0.1].map((z) => (
              <RoundedBox key={z} args={[0.05, 0.03, 0.08]} radius={0.004} smoothness={2} material={m.steel} position={[sx * RAIL_X, BED_TOP + 0.045, z]} castShadow />
            ))}
            <RoundedBox args={[0.11, 0.016, 0.38]} radius={0.004} smoothness={2} material={m.aluminium} position={[sx * (RAIL_X + 0.035), BED_TOP + 0.068, 0]} castShadow />
            <mesh geometry={plate} material={m.accent} position={[sx * PLATE_X, BED_TOP + 0.02, 0]} castShadow receiveShadow />
            {/* Rack-and-pinion drive on the outside of the plate */}
            <Servo m={m} position={[sx * (PLATE_X + 0.05), 0.04, -0.06]} size={0.065} />
          </group>
        ))}
        {/* Bracket for the moving end of the Y drag chain */}
        <mesh material={m.aluminium} position={[-(PLATE_X + 0.05), BED_TOP + 0.068, 0.12]} castShadow>
          <boxGeometry args={[0.07, 0.012, 0.05]} />
        </mesh>
        <mesh geometry={beam} material={m.aluminium} position={[0, BEAM.y, 0]} castShadow receiveShadow />
        {/* X rails on the front of the beam */}
        {[BEAM.y - 0.04, BEAM.y + 0.04].map((y) => (
          <mesh key={y} material={m.steel} position={[0, y, BEAM.d / 2 + 0.01]} castShadow>
            <boxGeometry args={[1.9, 0.022, 0.02]} />
          </mesh>
        ))}
        <mesh material={m.rack} position={[0, BEAM.y, BEAM.d / 2 + 0.004]}>
          <boxGeometry args={[1.9, 0.024, 0.008]} />
        </mesh>
        <DragChain m={m} fixed={-0.05} moving={() => carriageX() - 0.1} length={0.92 + Math.PI * 0.04} position={[0, BEAM.y + BEAM.h / 2 + 0.014, -0.01]} />

        <group ref={rig.carriage}>
          {/* X bearing blocks, carriage plate, Z servo and the chain bracket */}
          {[-0.06, 0.06].flatMap((x) =>
            [BEAM.y - 0.04, BEAM.y + 0.04].map((y) => (
              <RoundedBox key={`${x}${y}`} args={[0.07, 0.04, 0.025]} radius={0.004} smoothness={2} material={m.steel} position={[x, y, BEAM.d / 2 + 0.032]} />
            )),
          )}
          <RoundedBox args={[0.22, 0.3, 0.02]} radius={0.006} smoothness={3} material={m.accent} position={[0, BEAM.y + 0.02, BEAM.d / 2 + 0.055]} castShadow />
          <mesh material={m.aluminium} position={[0, BEAM.y + 0.175, SPINDLE_OFFSET - 0.06]} castShadow>
            <boxGeometry args={[0.12, 0.012, 0.1]} />
          </mesh>
          <Servo m={m} position={[0, BEAM.y + 0.205, SPINDLE_OFFSET - 0.06]} size={0.06} />
          <mesh material={m.aluminium} position={[-0.1, BEAM.y + BEAM.h / 2 + 0.094, 0.05]}>
            <boxGeometry args={[0.05, 0.008, 0.15]} />
          </mesh>

          <group ref={rig.spindle} position={[0, 0.06, SPINDLE_OFFSET]}>
            {/* Z plate and its rails */}
            <RoundedBox args={[0.18, 0.44, 0.016]} radius={0.004} smoothness={2} material={m.aluminium} position={[0, 0.36, -0.068]} castShadow />
            {[-0.06, 0.06].map((x) => (
              <mesh key={x} material={m.steel} position={[x, 0.36, -0.081]}>
                <boxGeometry args={[0.018, 0.42, 0.012]} />
              </mesh>
            ))}
            {/* Spindle clamp */}
            <RoundedBox args={[0.15, 0.1, 0.04]} radius={0.005} smoothness={2} material={m.accent} position={[0, 0.24, -0.042]} castShadow />
            <mesh material={m.accent} position={[0, 0.24, 0]} castShadow>
              <cylinderGeometry args={[0.058, 0.058, 0.1, 40]} />
            </mesh>
            {[-1, 1].map((sx) => (
              <mesh key={sx} material={m.black} position={[sx * 0.068, 0.24, 0.02]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.006, 0.006, 0.02, 12]} />
              </mesh>
            ))}
            {/* Water-cooled spindle: stainless body, black cap, connector and coolant fittings */}
            <mesh material={m.spindle} position={[0, 0.2, 0]} castShadow>
              <cylinderGeometry args={[0.05, 0.05, 0.25, 48]} />
            </mesh>
            {[0.11, 0.13, 0.15].map((y) => (
              <mesh key={y} material={m.steel} position={[0, y, 0]}>
                <torusGeometry args={[0.05, 0.0015, 6, 48]} />
              </mesh>
            ))}
            <mesh material={m.black} position={[0, 0.345, 0]} castShadow>
              <cylinderGeometry args={[0.046, 0.05, 0.04, 48]} />
            </mesh>
            <mesh material={m.black} position={[0, 0.37, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.03, 16]} />
            </mesh>
            {[-1, 1].map((sx) => (
              <mesh key={sx} material={m.aluminium} position={[sx * 0.03, 0.315, 0.045]}>
                <cylinderGeometry args={[0.006, 0.006, 0.02, 12]} />
              </mesh>
            ))}
            {hoses.map((curve, i) => (
              <mesh key={i} material={m.hose} castShadow>
                <tubeGeometry args={[curve, 32, 0.0055, 10, false]} />
              </mesh>
            ))}
            <mesh ref={rig.ring} material={m.ring} position={[0, 0.322, 0]}>
              <torusGeometry args={[0.0505, 0.0025, 8, 48]} />
            </mesh>
            {/* Nose, ER collet nut */}
            <mesh material={m.spindle} position={[0, 0.064, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.03, 0.022, 40]} />
            </mesh>
            <mesh material={m.steel} position={[0, 0.042, 0]} castShadow>
              <cylinderGeometry args={[0.022, 0.018, 0.022, 12]} />
            </mesh>
            {/* V-bit: carbide shank and fluted point. Rotates while the spindle runs. */}
            <group ref={rig.bit}>
              <mesh material={m.carbide} position={[0, 0.021, 0]} castShadow>
                <cylinderGeometry args={[0.003, 0.003, 0.022, 12]} />
              </mesh>
              <mesh material={m.carbide} position={[0, 0.005, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.0055, 0.01, 3]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
