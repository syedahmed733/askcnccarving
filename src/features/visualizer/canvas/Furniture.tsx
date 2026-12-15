import { useEffect, useMemo } from 'react';
import { RoundedBox, useGLTF, useTexture } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { Box3, Color, Group, MeshPhysicalMaterial, Vector2, Vector3 } from 'three';
import { FURNITURE } from '../rooms/livingRoom';
import { tiledCopy, tiledData } from './textures';

const F = FURNITURE;
const BRASS = { color: '#c49a55', metalness: 0.85, roughness: 0.3 } as const;

/** Furniture swallows clicks and hover so walls behind it are not selected by accident. */
const block = (e: ThreeEvent<PointerEvent | MouseEvent>) => e.stopPropagation();

/** Built by scripts/optimize_assets.mjs: meshopt-compressed meshes, WebP textures. */
const MODELS = {
  coffeeTable: '/assets/models/coffee_table_round_01.glb',
  plant: '/assets/models/potted_plant_02.glb',
  smallPlant: '/assets/models/potted_plant_04.glb',
  vaseWhite: '/assets/models/ceramic_vase_01.glb',
  vaseTall: '/assets/models/ceramic_vase_03.glb',
  vaseBrass: '/assets/models/brass_vase_01.glb',
};
/** No Draco: the models use meshopt, whose decoder is bundled (Draco's would come from a CDN). */
const USE_DRACO = false;
Object.values(MODELS).forEach((u) => useGLTF.preload(u, USE_DRACO));

/** Poly Haven model scaled to a real height and placed with its base on the floor. */
function Model({ url, height, position, rotationY = 0 }: {
  url: string;
  height: number;
  position: [number, number, number];
  rotationY?: number;
}) {
  const { scene } = useGLTF(url, USE_DRACO);
  const object = useMemo(() => {
    const clone = scene.clone(true);
    const box = new Box3().setFromObject(clone);
    const size = box.getSize(new Vector3());
    clone.scale.setScalar(height / size.y);
    box.setFromObject(clone);
    const c = box.getCenter(new Vector3());
    clone.position.set(-c.x, -box.min.y, -c.z);
    const g = new Group();
    g.add(clone);
    return g;
  }, [scene, height]);
  return <primitive object={object} position={position} rotation={[0, rotationY, 0]} />;
}

/** Solid fabric colour with the weave from a CC0 normal map (the photo colours are not used). */
function useFabric(normalUrl: string, color: string, repeat: number, sheen = 0.5) {
  const normal = useTexture(normalUrl, tiledData);
  const material = useMemo(() => {
    const n = tiledCopy(normal, false);
    n.repeat.set(repeat, repeat);
    return new MeshPhysicalMaterial({
      normalMap: n,
      normalScale: new Vector2(1, 1),
      color: new Color(color),
      roughness: 0.95,
      sheen,
      sheenRoughness: 0.8,
      sheenColor: new Color('#ffffff'),
    });
  }, [normal, color, repeat, sheen]);
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

const BOUCLE = '/assets/textures/wool_boucle/nor_gl.webp';
const HERRINGBONE = '/assets/textures/poly_wool_herringbone/nor_gl.webp';

/** Low modern sofa in cream boucle with navy and woven cushions. */
function Sofa({ position, rotationY }: { position: [number, number, number]; rotationY: number }) {
  const boucle = useFabric(BOUCLE, '#ebe3d6', 2.5);
  const navy = useMemo(
    () => new MeshPhysicalMaterial({ color: '#27304a', roughness: 0.7, sheen: 1, sheenColor: new Color('#6b7aa6'), sheenRoughness: 0.5 }),
    [],
  );
  const woven = useFabric(HERRINGBONE, '#c9b9a2', 3);
  useEffect(() => () => navy.dispose(), [navy]);
  const L = 2.5;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <RoundedBox args={[L, 0.4, 1.0]} radius={0.08} smoothness={4} position={[0, 0.22, 0]} material={boucle} />
      <RoundedBox args={[L, 0.46, 0.26]} radius={0.11} smoothness={4} position={[0, 0.62, -0.38]} material={boucle} />
      {[-1, 1].map((s) => (
        <RoundedBox key={s} args={[0.26, 0.6, 1.0]} radius={0.12} smoothness={4} position={[s * (L / 2 - 0.13), 0.32, 0]} material={boucle} />
      ))}
      {[-0.66, 0, 0.66].map((x) => (
        <RoundedBox key={x} args={[0.66, 0.16, 0.74]} radius={0.07} smoothness={4} position={[x, 0.49, 0.08]} material={boucle} />
      ))}
      {([
        [-0.86, navy],
        [-0.42, woven],
        [0.42, woven],
        [0.86, navy],
      ] as const).map(([x, m]) => (
        <RoundedBox key={x} args={[0.46, 0.44, 0.13]} radius={0.06} smoothness={4} position={[x, 0.78, -0.2]} rotation={[-0.22, 0, 0]} material={m} />
      ))}
    </group>
  );
}

function Armchair({ position, rotationY }: { position: [number, number, number]; rotationY: number }) {
  const boucle = useFabric(BOUCLE, '#e8dfd1', 2.5);
  const navy = useMemo(() => new MeshPhysicalMaterial({ color: '#27304a', roughness: 0.7, sheen: 1, sheenColor: new Color('#6b7aa6') }), []);
  useEffect(() => () => navy.dispose(), [navy]);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <RoundedBox args={[0.95, 0.4, 0.9]} radius={0.1} smoothness={4} position={[0, 0.22, 0]} material={boucle} />
      <RoundedBox args={[0.95, 0.42, 0.24]} radius={0.11} smoothness={4} position={[0, 0.62, -0.33]} material={boucle} />
      {[-1, 1].map((s) => (
        <RoundedBox key={s} args={[0.2, 0.56, 0.9]} radius={0.09} smoothness={4} position={[s * 0.375, 0.3, 0]} material={boucle} />
      ))}
      <RoundedBox args={[0.42, 0.4, 0.12]} radius={0.06} smoothness={4} position={[0, 0.72, -0.18]} rotation={[-0.2, 0, 0]} material={navy} />
    </group>
  );
}

function Rug() {
  const woven = useFabric(HERRINGBONE, '#bfb3a3', 6, 0.3);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.1, 0.006, 0.15]} material={woven} raycast={() => null}>
      <planeGeometry args={[3.2, 2.4]} />
    </mesh>
  );
}

/** Brass tripod floor lamp with a linen drum shade, like the reference room. */
function FloorLamp({ position }: { position: [number, number, number] }) {
  const legs = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
  const shade = new Color('#fff3df');
  return (
    <group position={position}>
      {legs.map((a) => (
        <mesh key={a} position={[Math.cos(a) * 0.12, 0.66, Math.sin(a) * 0.12]} rotation={[Math.sin(a) * 0.17, 0, -Math.cos(a) * 0.17]}>
          <cylinderGeometry args={[0.008, 0.008, 1.34, 8]} />
          <meshStandardMaterial {...BRASS} />
        </mesh>
      ))}
      <mesh position={[0, 1.42, 0]}>
        <cylinderGeometry args={[0.21, 0.23, 0.32, 40, 1, true]} />
        {/* Bright enough to pass the bloom threshold (Effects.tsx), so the shade glows. */}
        <meshStandardMaterial color={shade} emissive={shade} emissiveIntensity={1.6} side={2} roughness={1} />
      </mesh>
      <pointLight position={[0, 1.35, 0]} intensity={1.6} distance={3.5} decay={2} color="#ffc98a" />
    </group>
  );
}

function SideTable({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.52, 16]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      <mesh position={[0, 0.015, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.03, 32]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      <mesh position={[0, 0.545, 0]}>
        <cylinderGeometry args={[0.26, 0.26, 0.03, 48]} />
        <meshStandardMaterial color="#f1ece5" roughness={0.15} />
      </mesh>
    </group>
  );
}

export function Furniture() {
  return (
    <group onClick={block} onPointerOver={block}>
      <Rug />
      <Sofa position={F.sofa.position} rotationY={F.sofa.rotationY} />
      {/* Positions and floor areas are in FURNITURE, which keeps the partition out of the furniture. */}
      <Armchair position={F.armchair.position} rotationY={F.armchair.rotationY} />
      <Model url={MODELS.coffeeTable} height={0.42} position={F.coffeeTable.position} />
      <Model url={MODELS.vaseWhite} height={0.3} position={[-0.25, 0.42, 0.12]} />
      <Model url={MODELS.vaseBrass} height={0.22} position={[0.02, 0.42, 0.3]} />
      <FloorLamp position={F.floorLamp.position} />
      <SideTable position={F.sideTable.position} />
      <Model url={MODELS.smallPlant} height={0.28} position={[F.sideTable.position[0], 0.56, F.sideTable.position[2]]} />
      <Model url={MODELS.plant} height={1.25} position={F.plant.position} rotationY={F.plant.rotationY} />
      <Model url={MODELS.vaseTall} height={0.7} position={F.vaseTall.position} />
    </group>
  );
}
