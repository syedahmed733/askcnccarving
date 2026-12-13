import type { CameraControlsImpl } from '@react-three/drei';
import type { CameraView, Vec3 } from '../../../types/visualizer';

/**
 * Lets UI outside the <Canvas> (toolbar buttons) drive the camera.
 * Set by <CameraRig> while it is mounted.
 */
interface CameraBridge {
  controls: CameraControlsImpl | null;
  invalidate: () => void;
  defaultView: CameraView | null;
}

export const cameraBridge: CameraBridge = {
  controls: null,
  invalidate: () => {},
  defaultView: null,
};

export function moveCamera(view: CameraView, animate = true): void {
  const c = cameraBridge.controls;
  if (!c) return;
  void c.setLookAt(...view.position, ...view.target, animate);
  cameraBridge.invalidate();
}

/** Where the camera is now, or null before the canvas is mounted. */
export function cameraPosition(): Vec3 | null {
  const c = cameraBridge.controls;
  if (!c) return null;
  const { x, y, z } = c.camera.position;
  return [x, y, z];
}

export function dollyCamera(distance: number): void {
  const c = cameraBridge.controls;
  if (!c) return;
  void c.dolly(distance, true);
  cameraBridge.invalidate();
}

export function resetCamera(): void {
  if (cameraBridge.defaultView) moveCamera(cameraBridge.defaultView);
}
