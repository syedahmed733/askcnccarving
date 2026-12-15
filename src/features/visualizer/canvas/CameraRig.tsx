import { useEffect, useRef } from 'react';
import { CameraControls, type CameraControlsImpl } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Box3, Vector3, type Object3D } from 'three';
import { useVisualizerStore } from '../../../store/visualizerStore';
import type { RoomDefinition } from '../../../types/visualizer';
import { CAMERA_BOUNDS, partitionCameraView, partitionFaceAt } from '../rooms/livingRoom';
import { cameraBridge, cameraPosition, moveCamera } from './cameraBridge';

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

    // Hard limit: the camera itself (not just its target) is held inside the room box, so a full
    // 360 orbit or zoom cannot carry it through a wall, the floor or the ceiling.
    controls.setBoundary(new Box3(new Vector3(...CAMERA_BOUNDS.min), new Vector3(...CAMERA_BOUNDS.max)));
    controls.boundaryEnclosesCamera = true;

    moveCamera(room.defaultCamera, false);

    const unsubscribe = useVisualizerStore.subscribe((state, prev) => {
      const surface = room.surfaces.find((s) => s.id === state.selectedSurfaceId);
      if (!surface) return;
      const partition = surface.type === 'partition';
      // The partition's view follows the size and place the customer picked, and moves with it
      // when it is put on another wall or slid along one.
      const moved = partition && state.partitionMount !== prev.partitionMount;
      if (state.selectedSurfaceId !== prev.selectedSurfaceId) {
        moveCamera(partition ? partitionCameraView(state.partitionSize, state.partitionMount) : surface.cameraView);
      } else if (moved) {
        // Slid along the same wall: stay on the face being looked at. On another wall: its usual face.
        const at = cameraPosition();
        const face =
          at && state.partitionMount.wall === prev.partitionMount.wall
            ? partitionFaceAt(prev.partitionSize, prev.partitionMount, at)
            : undefined;
        moveCamera(partitionCameraView(state.partitionSize, state.partitionMount, face));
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
      maxDistance={7}
      minPolarAngle={0.15}
      maxPolarAngle={Math.PI - 0.15}
      smoothTime={0.35}
      dollySpeed={0.6}
    />
  );
}
