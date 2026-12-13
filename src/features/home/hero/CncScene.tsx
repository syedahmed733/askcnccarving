import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import {
  BufferAttribute,
  BufferGeometry,
  EllipseCurve,
  CanvasTexture,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointsMaterial,
  SRGBColorSpace,
  Shape,
  Vector3,
  type Group,
  type Mesh,
} from 'three';
import { CarveSurface } from './carveSurface';
import { CncMachine, FLOOR_Y, SPINDLE_OFFSET, type MachineRig } from './CncMachine';
import { BOARD, FRAME_DESIGNS } from './designs';
import { machineLook } from './look';
import { buildProgram, forEachCut, positionAt, type Vec2, type Vec3 } from './toolpath';

export interface CarveStatus {
  design: string;
  phase: 'carving' | 'finished';
  /** 0–1 */
  progress: number;
  /** Bit position in millimetres from the back-left corner of the sheet. */
  x: number;
  y: number;
  z: number;
}

interface Props {
  /** Stops the animation, e.g. while the hero is scrolled out of view. */
  paused: boolean;
  /** Shows a finished frame with no movement. */
  reducedMotion: boolean;
  onStatus(status: CarveStatus): void;
}

const CARVE_SECONDS = 22;
const SAFE_Z = 0.035;
const CUT_Z = -0.003;
const HOME: Vec2 = [0, -0.62];
/** Seconds to raise the finished sheet, show it, and lower it again. */
const SHOW = { rise: 1.8, hold: 4.2, lower: 1.4 };
/** Pose of the sheet when shown to the viewer: lifted, moved forward, tilted up. */
const SHOW_POSE = { lift: 0.5, forward: 0.35, tilt: 0.95 };

const VIEW = {
  work: { position: new Vector3(2.35, 1.8, 2.75), target: new Vector3(0, 0.1, -0.05) },
  show: { position: new Vector3(0, 2.3, 2.85), target: new Vector3(0, 0.5, 0.35) },
};

const DUST = 320;

/** Soft round sprite for the MDF dust. */
function dustSprite(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return new CanvasTexture(c);
}

/** Silver glass with soft diagonal light streaks. */
function mirrorTexture(size = { rx: 0.5, ry: 0.5 }): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#f4f7f9');
  g.addColorStop(0.35, machineLook.mirror);
  g.addColorStop(0.36, '#ffffff');
  g.addColorStop(0.44, '#ffffff');
  g.addColorStop(0.45, '#c9d3da');
  g.addColorStop(0.58, '#aebbc4');
  g.addColorStop(0.59, '#eef2f5');
  g.addColorStop(0.63, '#eef2f5');
  g.addColorStop(0.64, '#b7c3cb');
  g.addColorStop(1, '#8f9ea9');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  // Shape UVs are the shape's own coordinates (±rx, ±ry); map them onto 0–1.
  t.repeat.set(1 / (2 * size.rx), 1 / (2 * size.ry));
  t.offset.set(0.5, 0.5);
  return t;
}
const ease = (x: number) => x * x * (3 - 2 * x);

function Studio() {
  return (
    <>
      <hemisphereLight args={['#fff4e6', '#6b5844', 0.45]} />
      {/* Key light: a warm window or skylight high on the right */}
      <directionalLight
        castShadow
        color="#fff1df"
        position={[2.4, 4.2, 2.2]}
        intensity={2.6}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-1.7}
        shadow-camera-right={1.7}
        shadow-camera-top={1.7}
        shadow-camera-bottom={-1.7}
        shadow-radius={3}
        shadow-bias={-0.0003}
        shadow-normalBias={0.015}
      />
      {/* Cool fill from the left and a rim light behind the machine */}
      <directionalLight color="#dfe8f2" position={[-3, 1.8, 1]} intensity={0.55} />
      <directionalLight color="#ffffff" position={[-0.5, 2.5, -3.5]} intensity={0.9} />
      {/*
        Generated workshop reflections, nothing is downloaded: a big softbox overhead,
        rows of tube lights that streak across the rails and the spindle, and dim walls.
      */}
      <Environment resolution={512} frames={1} environmentIntensity={0.9}>
        <color attach="background" args={['#6e665e']} />
        <Lightformer form="rect" intensity={2.2} color="#fff3e4" position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[5, 3, 1]} />
        {[-2, -0.7, 0.7, 2].map((z) => (
          <Lightformer key={z} form="rect" intensity={4} position={[0, 3.5, z]} rotation-x={Math.PI / 2} scale={[4, 0.12, 1]} />
        ))}
        <Lightformer form="rect" intensity={1.2} color="#ffe6c8" position={[-5, 1.6, 0.5]} rotation-y={Math.PI / 2} scale={[5, 1.6, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#e8f0ff" position={[5, 1.8, -1]} rotation-y={-Math.PI / 2} scale={[3, 2, 1]} />
        <Lightformer form="rect" intensity={0.6} position={[0, 1.2, 5]} scale={[8, 2.4, 1]} />
        <Lightformer form="rect" intensity={0.35} color="#8a7560" position={[0, -2, 0]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} />
      </Environment>
      <ContactShadows position={[0, FLOOR_Y + 0.001, -0.1]} scale={3.1} blur={2.2} opacity={0.45} far={0.32} resolution={1024} frames={1} color="#2b2016" />
    </>
  );
}

function useDust() {
  return useMemo(() => {
    const positions = new Float32Array(DUST * 3).fill(-100);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    return { geometry, positions, velocity: new Float32Array(DUST * 3), life: new Float32Array(DUST), next: 0 };
  }, []);
}

function Workshop({ reducedMotion, onStatus }: Omit<Props, 'paused'>) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const rig: MachineRig = {
    gantry: useRef<Group>(null),
    carriage: useRef<Group>(null),
    spindle: useRef<Group>(null),
    bit: useRef<Group>(null),
    ring: useRef<Mesh>(null),
  };
  const board = useRef<Group>(null);
  const mirror = useRef<Mesh>(null);
  const dust = useDust();
  const statusRef = useRef(onStatus);
  statusRef.current = onStatus;

  const surface = useMemo(() => new CarveSurface(2048), []);
  const programs = useMemo(
    () => FRAME_DESIGNS.map((d) => buildProgram(d.strokes, { duration: CARVE_SECONDS, safeZ: SAFE_Z, cutZ: CUT_Z, home: HOME })),
    [],
  );
  const materials = useMemo(() => {
    const top = new MeshStandardMaterial();
    surface.applyCarve(top);
    return {
      top,
      edge: new MeshStandardMaterial({ color: machineLook.mdfEdge, roughness: 0.9 }),
      // A painted reflection: looks like a mirror from every angle without depending on the environment map.
      mirror: new MeshBasicMaterial({ map: mirrorTexture(FRAME_DESIGNS.find((d) => d.mirror)?.mirror), transparent: true, opacity: 0 }),
      dust: new PointsMaterial({ color: machineLook.dust, map: dustSprite(), size: 0.01, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false }),
    };
  }, [surface]);
  const mirrorShapes = useMemo(
    () =>
      FRAME_DESIGNS.map((d) => {
        if (!d.mirror) return null;
        const shape = new Shape();
        const pts = new EllipseCurve(0, 0, d.mirror.rx, d.mirror.ry).getPoints(96);
        shape.setFromPoints(pts);
        return shape;
      }),
    [],
  );
  useEffect(
    () => () => {
      surface.dispose();
      materials.mirror.map?.dispose();
      materials.dust.map?.dispose();
      Object.values(materials).forEach((m) => m.dispose());
      dust.geometry.dispose();
    },
    [surface, materials, dust],
  );

  const run = useRef({ design: 0, phase: 'carve' as 'carve' | 'show', t: 0, sinceStatus: Infinity });

  // A lost and restored WebGL context comes back with an empty height map: start a fresh sheet.
  const [restored, setRestored] = useState(0);
  useEffect(() => {
    const onRestored = () => {
      surface.reset();
      run.current = { design: run.current.design, phase: 'carve', t: 0, sinceStatus: Infinity };
      setRestored((n) => n + 1);
    };
    gl.domElement.addEventListener('webglcontextrestored', onRestored);
    return () => gl.domElement.removeEventListener('webglcontextrestored', onRestored);
  }, [gl, surface]);

  // Reduced motion: one finished frame, already turned toward the viewer.
  useLayoutEffect(() => {
    if (!reducedMotion) return;
    const p = programs[0];
    const spans: [Vec2, Vec2][] = [];
    forEachCut(p, 0, p.duration, (a, b) => spans.push([a, b]));
    surface.reset();
    surface.cut(gl, spans);
    run.current = { design: 0, phase: 'show', t: SHOW.rise, sinceStatus: Infinity };
  }, [reducedMotion, programs, surface, gl, restored]);

  const camPos = useMemo(() => new Vector3(), []);
  const camTarget = useMemo(() => new Vector3(), []);

  useFrame((state, delta) => {
    const dt = reducedMotion ? 0 : Math.min(delta, 1 / 20);
    const r = run.current;
    const program = programs[r.design];
    let tool: Vec3 = [HOME[0], HOME[1], SAFE_Z];
    let cutting = false;
    let shown = 0;

    if (r.phase === 'carve') {
      const t0 = r.t;
      r.t = Math.min(r.t + dt, program.duration);
      const spans: [Vec2, Vec2][] = [];
      forEachCut(program, t0, r.t, (a, b) => spans.push([a, b]));
      surface.cut(state.gl, spans);
      const at = positionAt(program, r.t);
      tool = at.pos;
      cutting = at.cutting;
      if (r.t >= program.duration) {
        r.phase = 'show';
        r.t = 0;
      }
    } else {
      if (!reducedMotion) r.t += dt;
      const { rise, hold, lower } = SHOW;
      if (r.t < rise) shown = ease(r.t / rise);
      else if (r.t < rise + hold) shown = 1;
      else if (r.t < rise + hold + lower) shown = 1 - ease((r.t - rise - hold) / lower);
      else {
        r.design = (r.design + 1) % programs.length;
        r.phase = 'carve';
        r.t = 0;
        surface.reset();
        surface.cut(state.gl, []);
      }
    }
    if (reducedMotion) shown = 1;

    // Machine axes
    rig.gantry.current?.position.set(0, 0, tool[1] - SPINDLE_OFFSET);
    rig.carriage.current?.position.set(tool[0], 0, 0);
    rig.spindle.current?.position.set(0, BOARD.thickness + tool[2], SPINDLE_OFFSET);
    const running = r.phase === 'carve' && !reducedMotion;
    if (rig.bit.current && running) rig.bit.current.rotation.y += dt * 90;
    if (rig.ring.current) (rig.ring.current.material as MeshStandardMaterial).emissiveIntensity = running ? 2.2 : 0.2;

    // The finished sheet rises toward the viewer
    if (board.current) {
      board.current.position.set(0, BOARD.thickness + shown * SHOW_POSE.lift, shown * SHOW_POSE.forward);
      board.current.rotation.x = shown * SHOW_POSE.tilt;
    }
    const hasMirror = !!FRAME_DESIGNS[r.design].mirror;
    materials.mirror.opacity = hasMirror ? shown : 0;
    if (mirror.current) mirror.current.visible = hasMirror && shown > 0.01;

    // Camera: three-quarter view while carving, straight-on view of the finished piece
    const fit = 1.12 * Math.max(1, 1.3 / (size.width / size.height));
    camPos.lerpVectors(VIEW.work.position, VIEW.show.position, shown);
    camTarget.lerpVectors(VIEW.work.target, VIEW.show.target, shown);
    camPos.sub(camTarget).multiplyScalar(fit).add(camTarget);
    if (!reducedMotion) camPos.x += Math.sin(state.clock.elapsedTime * 0.3) * 0.15 * (1 - shown);
    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    // MDF dust thrown off the bit
    const { positions: pos, velocity: vel, life } = dust;
    if (cutting && dt > 0) {
      for (let k = 0; k < 3; k++) {
        const i = dust.next;
        dust.next = (i + 1) % DUST;
        const a = Math.random() * Math.PI * 2;
        const sp = 0.25 + Math.random() * 0.6;
        pos.set([tool[0], BOARD.thickness + 0.004, tool[1]], i * 3);
        vel.set([Math.cos(a) * sp, 0.35 + Math.random() * 0.7, Math.sin(a) * sp], i * 3);
        life[i] = 0.6 + Math.random() * 0.6;
      }
    }
    for (let i = 0; i < DUST; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      const j = i * 3;
      if (life[i] <= 0) {
        pos[j + 1] = -100;
        continue;
      }
      vel[j + 1] -= 2.6 * dt;
      pos[j] += vel[j] * dt;
      pos[j + 1] += vel[j + 1] * dt;
      pos[j + 2] += vel[j + 2] * dt;
      if (pos[j + 1] < BOARD.thickness + 0.002) {
        pos[j + 1] = BOARD.thickness + 0.002;
        vel[j] = vel[j + 1] = vel[j + 2] = 0;
      }
    }
    dust.geometry.attributes.position.needsUpdate = true;

    // Controller readout, about 8 times a second
    r.sinceStatus += delta;
    if (r.sinceStatus > 0.12) {
      r.sinceStatus = 0;
      statusRef.current({
        design: FRAME_DESIGNS[r.design].name,
        phase: r.phase === 'carve' ? 'carving' : 'finished',
        progress: r.phase === 'carve' ? r.t / program.duration : 1,
        x: Math.round((tool[0] + BOARD.width / 2) * 1000),
        y: Math.round((tool[1] + BOARD.depth / 2) * 1000),
        z: Math.round(tool[2] * 1000),
      });
    }
    // Runs before the machine's own frame callbacks (drag chains), so they follow the axes without lag.
  }, -1);

  const shape = mirrorShapes.find((s) => s);
  return (
    <>
      <CncMachine rig={rig} />
      <group ref={board}>
        <mesh position={[0, -BOARD.thickness / 2, 0]} castShadow receiveShadow material={[materials.edge, materials.edge, materials.top, materials.edge, materials.edge, materials.edge]}>
          <boxGeometry args={[BOARD.width, BOARD.thickness, BOARD.depth]} />
        </mesh>
        {shape && (
          <mesh ref={mirror} material={materials.mirror} position={[0, 0.0015, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
            <shapeGeometry args={[shape, 64]} />
          </mesh>
        )}
      </group>
      <points geometry={dust.geometry} material={materials.dust} frustumCulled={false} />
    </>
  );
}

function CncScene({ paused, reducedMotion, onStatus }: Props) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      frameloop={paused || reducedMotion ? 'demand' : 'always'}
      camera={{ fov: 30, near: 0.1, far: 30, position: VIEW.work.position.toArray() }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
    >
      <Studio />
      <Workshop reducedMotion={reducedMotion} onStatus={onStatus} />
    </Canvas>
  );
}

export default memo(CncScene);
