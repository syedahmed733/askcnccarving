import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { NoToneMapping } from 'three';
import { sceneTheme } from '../../../theme/scene';
import type { RoomDefinition } from '../../../types/visualizer';
import { CAMERA_FOV } from '../rooms/livingRoom';
import { CameraRig } from './CameraRig';
import { Effects } from './Effects';
import { Furniture } from './Furniture';
import { Lighting } from './Lighting';
import { PartitionMesh } from './PartitionMesh';
import { useQuality } from './quality';
import { CaptureBridge } from './roomCapture';
import { RoomShell } from './RoomShell';
import { SurfaceMesh } from './SurfaceMesh';

export function RoomCanvas({ room }: { room: RoomDefinition }) {
  const setQuality = useQuality((s) => s.setQuality);
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: CAMERA_FOV, near: 0.05, far: 40, position: room.defaultCamera.position }}
      // Tone mapping runs in the post-processing chain (Effects).
      gl={{ antialias: false, toneMapping: NoToneMapping, powerPreference: 'high-performance' }}
      onPointerMissed={() => (document.body.style.cursor = '')}
      aria-label={`3D ${room.name}. Select a wall, the ceiling or the partition to customize it.`}
    >
      <PerformanceMonitor onDecline={() => setQuality('low')} />
      <color attach="background" args={[sceneTheme.backdrop]} />
      {room.surfaces.map((s) =>
        s.type === 'partition' ? <PartitionMesh key={s.id} surface={s} /> : <SurfaceMesh key={s.id} surface={s} />,
      )}
      <Suspense fallback={null}>
        <Lighting />
        <RoomShell />
        <Furniture />
        <Effects />
      </Suspense>
      <CameraRig room={room} />
      <CaptureBridge />
    </Canvas>
  );
}
