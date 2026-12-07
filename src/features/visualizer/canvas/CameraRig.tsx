import { useEffect, useRef } from 'react';
import { CameraControls, type CameraControlsImpl } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { Object3D } from 'three';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { RoomDefinition } from '../../../types/visualizer';
import { cameraBridge, moveCamera } from './cameraBridge';

export const COLLIDER_FLAG = 'cameraCollider';

/**
 * Orbit/zoom camera kept inside the room. Moves to a surface's view when that
 * surface is selected, so walls behind the camera and the ceiling can be reached.
 */
export function CameraRig({ room }: { room: RoomDefinition }) {
  const ref = useRef<CameraControlsImpl>(null);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const controls = ref.current;
    if (!controls) return;

    cameraBridge.controls = controls;
    cameraBridge.invalidate = invalidate;
    cameraBridge.defaultView = room.defaultCamera;

    // Room planes push the camera back inside when it would pass through them.
    const colliders: Object3D[] = [];
    scene.traverse((o) => {
      if (o.userData[COLLIDER_FLAG]) colliders.push(o);
    });
    controls.colliderMeshes = colliders;

    moveCamera(room.defaultCamera, false);

    const unsubscribe = useVisualizerStore.subscribe((state, prev) => {
      if (state.selectedSurfaceId && state.selectedSurfaceId !== prev.selectedSurfaceId) {
        const surface = room.surfaces.find((s) => s.id === state.selectedSurfaceId);
        if (surface) moveCamera(surface.cameraView);
      }
    });

    return () => {
      unsubscribe();
      cameraBridge.controls = null;
    };
  }, [room, scene, invalidate]);

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={0.6}
      maxDistance={5.5}
      minPolarAngle={0.15}
      maxPolarAngle={Math.PI - 0.15}
      smoothTime={0.35}
      dollySpeed={0.6}
    />
  );
}
