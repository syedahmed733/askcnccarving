import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { CompileGate } from '../../../components/three/CompileGate';
import { createRenderer } from '../../../components/three/renderer';
import { sceneTheme } from '../../../theme/scene';
import type { RoomDefinition } from '../../../types/visualizer';
import { CAMERA_FOV } from '../rooms/livingRoom';
import { CameraRig } from './CameraRig';
import { Effects } from './Effects';
import { Furniture } from './Furniture';
import { Lighting } from './Lighting';
import { PartitionMesh } from './PartitionMesh';
import { useQuality } from './quality';
import { QualityGovernor } from './QualityGovernor';
import { CaptureBridge } from './roomCapture';
import { RoomShell } from './RoomShell';
import { SurfaceMesh } from './SurfaceMesh';

// Anti-aliasing comes from the post-processing chain (Effects), not the canvas.
const renderer = createRenderer({ antialias: false, powerPreference: 'high-performance' });

/** The 3D room. `onReady` runs once it is loaded, compiled and drawn for the first time. */
export function RoomCanvas({ room, onReady }: { room: RoomDefinition; onReady?: () => void }) {
  const dpr = useQuality((s) => s.dpr);
  const [ready, setReady] = useState(false);
  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      // Tone mapping runs in the post-processing chain (Effects).
      flat
      camera={{ fov: CAMERA_FOV, near: 0.05, far: 40, position: room.defaultCamera.position }}
      gl={renderer}
      onPointerMissed={() => (document.body.style.cursor = '')}
      aria-label={`3D ${room.name}. Select a wall, the ceiling or the partition to customize it.`}
    >
      <color attach="background" args={[sceneTheme.backdrop]} />
      <Suspense fallback={null}>
        {/* Lights stay outside the gate: shaders are compiled for the lights in the scene. */}
        <Lighting />
        <CompileGate
          offscreen
          onReady={() => {
            setReady(true);
            onReady?.();
          }}
        >
          {room.surfaces.map((s) =>
            s.type === 'partition' ? <PartitionMesh key={s.id} surface={s} /> : <SurfaceMesh key={s.id} surface={s} />,
          )}
          <RoomShell />
          <Furniture />
        </CompileGate>
        <Effects />
        {/* After the room, so the camera finds every wall, floor and ceiling it must stay inside. */}
        <CameraRig room={room} />
      </Suspense>
      {ready && <QualityGovernor />}
      <CaptureBridge />
    </Canvas>
  );
}
