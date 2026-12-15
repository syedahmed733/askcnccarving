import { useEffect } from 'react';
import { useThree, type RootState } from '@react-three/fiber';
import { Vector3, type Object3D } from 'three';
import type { CameraView } from '../../../types/visualizer';
import { cameraBridge } from './cameraBridge';

/** A rendered view of the room as a JPEG data URL. */
export interface RoomShot {
  data: string;
  width: number;
  height: number;
}

let getRoot: (() => RootState) | null = null;

/** Lets UI outside the <Canvas> take pictures of the room. Mount once inside it. */
export function CaptureBridge() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    getRoot = get;
    return () => {
      if (getRoot === get) getRoot = null;
    };
  }, [get]);
  return null;
}

/**
 * Renders one frame and copies it straight away. The canvas does not keep its drawing buffer
 * (preserveDrawingBuffer is off for speed), but the buffer still holds the frame until the
 * browser composites it, which happens only after this task ends. So the copy is never blank.
 */
function shoot(root: RootState, maxWidth: number): RoomShot | null {
  root.advance(performance.now());
  const src = root.gl.domElement;
  if (!src.width || !src.height) return null;
  const k = Math.min(1, maxWidth / src.width);
  const out = document.createElement('canvas');
  out.width = Math.round(src.width * k);
  out.height = Math.round(src.height * k);
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(src, 0, 0, out.width, out.height);
  return { data: out.toDataURL('image/jpeg', 0.86), width: out.width, height: out.height };
}

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * One picture per camera view, in order; null for a view that could not be taken, or for
 * all of them when the 3D room is not on screen. The selection outline is hidden while
 * shooting, and the camera goes back to where the customer left it. The store is not touched.
 */
export async function captureViews(views: CameraView[], maxWidth = 1600): Promise<(RoomShot | null)[]> {
  const get = getRoot;
  const controls = cameraBridge.controls;
  if (!get || !controls) return views.map(() => null);

  const position = controls.getPosition(new Vector3());
  const target = controls.getTarget(new Vector3());
  const hidden: Object3D[] = [];
  get().scene.traverse((o) => {
    if (o.name === 'surface-highlight' && o.visible) {
      o.visible = false;
      hidden.push(o);
    }
  });

  const shots: (RoomShot | null)[] = [];
  try {
    for (const view of views) {
      await controls.setLookAt(...view.position, ...view.target, false);
      controls.update(0);
      try {
        shots.push(shoot(get(), maxWidth));
      } catch {
        shots.push(null);
      }
      // Lets the loading indicator keep moving between pictures.
      await nextTask();
    }
  } finally {
    for (const o of hidden) o.visible = true;
    await controls.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, false);
    controls.update(0);
    get().invalidate();
  }
  return shots;
}
