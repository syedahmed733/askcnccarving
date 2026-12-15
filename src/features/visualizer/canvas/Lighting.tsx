import { useMemo } from 'react';
import { Environment } from '@react-three/drei';
import { Object3D } from 'three';
import { DOWNLIGHTS } from './RoomShell';

const WARM = '#ffe2c2'; // about 3500 K

/** Recessed downlight aimed at the wall below it (wall washing), as in the reference interiors. */
function Downlight({ pos, aim }: { pos: [number, number, number]; aim: [number, number, number] }) {
  const target = useMemo(() => {
    const o = new Object3D();
    o.position.set(...aim);
    return o;
  }, [aim]);
  return (
    <>
      <primitive object={target} />
      <spotLight
        position={pos}
        target={target}
        color={WARM}
        intensity={6}
        angle={0.62}
        penumbra={0.85}
        distance={6}
        decay={2}
      />
    </>
  );
}

/**
 * The same lights at every quality level. Shaders are built for the number of lights in the
 * scene, so adding or removing lights would recompile every material in the room.
 */
export function Lighting() {
  return (
    <>
      {/* Indoor HDRI (CC0, Poly Haven) for soft fill light and reflections on metal and marble, at 512 px (scripts/optimize_assets.mjs). */}
      <Environment files="/assets/hdri/lythwood_lounge_512.hdr" environmentIntensity={0.32} />
      {/* Ground colour stands in for warm light bounced off the floor, so ceiling designs are not left dark. */}
      <hemisphereLight args={['#fff4e6', '#cdb79c', 0.55]} />
      {DOWNLIGHTS.map((d, i) => (
        <Downlight key={i} pos={d.pos} aim={d.aim} />
      ))}
    </>
  );
}
