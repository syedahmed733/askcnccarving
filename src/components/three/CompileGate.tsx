import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import { WebGLRenderTarget, type Group } from 'three';

interface Props {
  children: ReactNode;
  /** Called once, when the children are compiled and shown. */
  onReady?: () => void;
  /**
   * The scene is drawn into an off-screen buffer (post-processing) rather than straight to
   * the canvas. Shaders differ between the two (colour output and tone mapping), so they
   * have to be compiled for the right one.
   */
  offscreen?: boolean;
}

/**
 * Keeps its children hidden until their shaders are compiled, then shows them.
 *
 * Compiling a shader the first time something is drawn blocks the page until the GPU
 * driver is done, which for the room was several seconds. `compileAsync` asks the driver
 * to compile in the background (KHR_parallel_shader_compile) and resolves when every
 * shader is ready, so nothing is drawn with a shader that is still compiling.
 *
 * Lights are taken from the rest of the scene, so they must sit outside the gate.
 * Content that mounts later (a design that is still loading) needs its own gate.
 */
export function CompileGate({ children, onReady, offscreen = false }: Props) {
  const ref = useRef<Group>(null);
  const [ready, setReady] = useState(false);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    let cancelled = false;
    const previous = gl.getRenderTarget();
    const target = offscreen ? new WebGLRenderTarget(1, 1) : null;
    let compiling: Promise<unknown>;
    try {
      gl.setRenderTarget(target);
      compiling = gl.compileAsync(group, camera, scene);
    } catch (e) {
      compiling = Promise.reject(e);
    } finally {
      gl.setRenderTarget(previous);
    }
    compiling
      .catch(() => undefined) // Drawing compiles anything that is left.
      .then(() => {
        target?.dispose();
        if (cancelled) return;
        setReady(true);
        invalidate();
      });
    return () => {
      cancelled = true;
    };
    // Compiles what is there when it mounts; later changes compile as they are drawn.
  }, []);

  useEffect(() => {
    if (ready) onReadyRef.current?.();
  }, [ready]);

  return (
    <group ref={ref} visible={ready}>
      {children}
    </group>
  );
}
