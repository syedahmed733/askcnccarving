# Kiro Implementation Spec: Luxury 3D Visualizer & Multi-Section Architecture

## Objective
Upgrade the 3D Visualizer to achieve photorealistic luxury interior rendering (warm 2700K cove backlighting, brushed champagne metallic framing, realistic PBR finishes, ACES Filmic tone mapping, and selective bloom) and split the visualizer into **4 dedicated architectural sections**:
1. **Feature Wall (`wall`)** — Tall backlit centerpiece flanked by vertical smoked-walnut fluted louvers.
2. **Designer Ceiling (`ceiling`)** — Illuminated coffered overhead CNC ceiling installation.
3. **Room Partitions (`partition`)** — Floor-to-ceiling see-through Jali room dividers separating living/dining spaces.
4. **3D Relief Wall (`sculptural`)** — Multi-panel architectural wall composition with recessed warm LED grazing.

---

## Asset Path Verification
Ensure the following public asset directories exist in `public/` (matching the existing project structure):
- `public/assets/hdri/lythwood_lounge_1k.hdr`
- `public/assets/textures/marble_01/diffuse.jpg`
- `public/assets/textures/marble_01/rough.jpg`
- `public/assets/textures/smoked_walnut_veneer/diffuse.jpg`
- `public/catalogue/UA-001/` through `public/catalogue/UA-100/` containing `alpha.webp`, `image.webp`, and `thumb.webp`.

---

## Required Dependencies
Verify these packages are installed in `package.json`:
- `three`
- `@react-three/fiber`
- `@react-three/drei`
- `@react-three/postprocessing`
- `postprocessing`
- `zustand`

---

## File-by-File Implementation

Create or overwrite the following **9 files** at their exact relative paths:

---

### 1. `src/data/finishes.ts`
**Action:** Create this file to define calibrated PBR luxury materials.

```ts
export interface FinishOption {
  id: string;
  name: string;
  color: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  swatch: string;
}

export const FINISHES: FinishOption[] = [
  {
    id: 'matte-alabaster',
    name: 'Matte Alabaster',
    color: '#f5f2eb',
    roughness: 0.38,
    metalness: 0.04,
    clearcoat: 0.15,
    clearcoatRoughness: 0.3,
    swatch: '#f5f2eb',
  },
  {
    id: 'champagne-brass',
    name: 'Brushed Champagne Brass',
    color: '#d4b483',
    roughness: 0.28,
    metalness: 0.88,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
    swatch: '#d4b483',
  },
  {
    id: 'smoked-walnut',
    name: 'Smoked Walnut Wood',
    color: '#4a3525',
    roughness: 0.45,
    metalness: 0.05,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    swatch: '#4a3525',
  },
  {
    id: 'antique-bronze',
    name: 'Antique Dark Bronze',
    color: '#3b302a',
    roughness: 0.34,
    metalness: 0.82,
    clearcoat: 0.2,
    clearcoatRoughness: 0.25,
    swatch: '#3b302a',
  },
  {
    id: 'charcoal-slate',
    name: 'Architectural Charcoal',
    color: '#2b2d30',
    roughness: 0.52,
    metalness: 0.12,
    clearcoat: 0.1,
    clearcoatRoughness: 0.4,
    swatch: '#2b2d30',
  },
];
```

---

### 2. `src/store/useVisualizerStore.ts`
**Action:** Create or replace this Zustand store to manage the active section (`wall`, `ceiling`, `partition`, `sculptural`), camera presets, selected CNC pattern, finish, and warm LED backlight state.

```ts
import { create } from 'zustand';

export type VisualizerSection = 'wall' | 'ceiling' | 'partition' | 'sculptural';

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export const SECTION_CAMERAS: Record<VisualizerSection, CameraPreset> = {
  wall: { position: [0, 1.55, 4.3], target: [0, 1.55, 0] },
  ceiling: { position: [0, 1.05, 3.6], target: [0, 2.85, -0.4] },
  partition: { position: [2.1, 1.45, 4.1], target: [0, 1.45, 0] },
  sculptural: { position: [0, 1.5, 4.5], target: [0, 1.5, 0] },
};

interface VisualizerState {
  activeSection: VisualizerSection;
  selectedDesignId: string;
  finishId: string;
  backlightEnabled: boolean;
  backlightColor: string;
  backlightIntensity: number;
  setActiveSection: (section: VisualizerSection) => void;
  setSelectedDesignId: (id: string) => void;
  setFinishId: (id: string) => void;
  setBacklightEnabled: (enabled: boolean) => void;
  setBacklightColor: (color: string) => void;
  setBacklightIntensity: (intensity: number) => void;
}

export const useVisualizerStore = create<VisualizerState>((set) => ({
  activeSection: 'wall',
  selectedDesignId: 'UA-001',
  finishId: 'matte-alabaster',
  backlightEnabled: true,
  backlightColor: '#ffb464',
  backlightIntensity: 1.6,
  setActiveSection: (activeSection) => set({ activeSection }),
  setSelectedDesignId: (selectedDesignId) => set({ selectedDesignId }),
  setFinishId: (finishId) => set({ finishId }),
  setBacklightEnabled: (backlightEnabled) => set({ backlightEnabled }),
  setBacklightColor: (backlightColor) => set({ backlightColor }),
  setBacklightIntensity: (backlightIntensity) => set({ backlightIntensity }),
}));
```

---

### 3. `src/components/visualizer/Lighting.tsx`
**Action:** Create or replace this file to configure studio HDRI environment reflections, shadow-casting daylight key lighting, and warm 2700K ceiling cove lighting.

```tsx
import React from 'react';
import { Environment } from '@react-three/drei';

export const Lighting: React.FC = () => {
  return (
    <>
      <Environment
        files="/assets/hdri/lythwood_lounge_1k.hdr"
        environmentIntensity={0.65}
      />

      {/* Soft ambient fill so dark architectural walls keep subtle detail */}
      <hemisphereLight args={['#fff5e6', '#1f1c19', 0.45]} />

      {/* Main natural daylight window key light */}
      <directionalLight
        position={[-4.5, 4.2, 4.0]}
        intensity={1.35}
        color="#fff8ee"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-near={0.5}
        shadow-camera-far={15}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />

      {/* Warm luxury ceiling cove accent */}
      <pointLight
        position={[0, 2.85, 1.5]}
        color="#ffbe76"
        intensity={1.2}
        distance={8}
        decay={2}
      />
    </>
  );
};
```

---

### 4. `src/components/visualizer/Effects.tsx`
**Action:** Create or replace this file for post-processing bloom (on emissive cove lights) and subtle vignette.

```tsx
import React from 'react';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';

export const Effects: React.FC = () => {
  return (
    <EffectComposer multisampling={4}>
      <Bloom
        mipmapBlur
        luminanceThreshold={1.0}
        luminanceSmoothing={0.35}
        intensity={0.38}
      />
      <Vignette eskil={false} offset={0.2} darkness={0.45} />
    </EffectComposer>
  );
};
```

---

### 5. `src/components/visualizer/CarvedPanelAssembly.tsx`
**Action:** Create this component to render the 3D carved CNC panel with physical thickness, bump relief, brushed champagne perimeter framing, shadow casting, and optional warm LED backing.

```tsx
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useTexture } from '@react-three/drei';
import { useVisualizerStore } from '../../store/useVisualizerStore';
import { FINISHES } from '../../data/finishes';

interface CarvedPanelAssemblyProps {
  width: number;
  height: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  isSeeThrough?: boolean;
  showFrame?: boolean;
}

export const CarvedPanelAssembly: React.FC<CarvedPanelAssemblyProps> = ({
  width,
  height,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  isSeeThrough = false,
  showFrame = true,
}) => {
  const {
    selectedDesignId,
    finishId,
    backlightEnabled,
    backlightColor,
    backlightIntensity,
  } = useVisualizerStore();

  const finish = useMemo(
    () => FINISHES.find((f) => f.id === finishId) ?? FINISHES[0],
    [finishId]
  );

  const [alphaMap, bumpMap] = useTexture([
    `/catalogue/${selectedDesignId}/alpha.webp`,
    `/catalogue/${selectedDesignId}/image.webp`,
  ]);

  useMemo(() => {
    alphaMap.colorSpace = THREE.NoColorSpace;
    bumpMap.colorSpace = THREE.NoColorSpace;
    alphaMap.anisotropy = 8;
    bumpMap.anisotropy = 8;
  }, [alphaMap, bumpMap]);

  const frameThickness = 0.028;
  const frameDepth = 0.045;

  return (
    <group position={position} rotation={rotation}>
      {/* 1. Recessed Warm LED Backing Plane (Disabled for open room partitions) */}
      {!isSeeThrough && (
        <mesh position={[0, 0, -0.024]} receiveShadow>
          <planeGeometry args={[width - 0.01, height - 0.01]} />
          <meshStandardMaterial
            color="#1c1917"
            roughness={0.85}
            emissive={backlightEnabled ? backlightColor : '#000000'}
            emissiveIntensity={backlightEnabled ? backlightIntensity * 0.72 : 0}
            toneMapped={false}
          />
        </mesh>
      )}

      {/* 2. Soft Grazing Warm Backlight */}
      {!isSeeThrough && backlightEnabled && (
        <pointLight
          position={[0, 0, -0.005]}
          color={backlightColor}
          intensity={backlightIntensity * 1.35}
          distance={2.6}
          decay={2}
        />
      )}

      {/* 3. Foreground Carved CNC Panel with Real Depth Offset */}
      <mesh position={[0, 0, 0.016]} castShadow receiveShadow>
        <boxGeometry args={[width, height, 0.022]} />
        <meshPhysicalMaterial
          color={finish.color}
          alphaMap={alphaMap}
          bumpMap={bumpMap}
          bumpScale={0.018}
          transparent
          alphaTest={0.45}
          roughness={finish.roughness}
          metalness={finish.metalness}
          clearcoat={finish.clearcoat}
          clearcoatRoughness={finish.clearcoatRoughness}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 4. Brushed Champagne Metallic Perimeter Trim */}
      {showFrame && (
        <group position={[0, 0, 0.008]}>
          {/* Left Trim */}
          <mesh position={[-width / 2 - frameThickness / 2, 0, 0]} castShadow>
            <boxGeometry args={[frameThickness, height + frameThickness * 2, frameDepth]} />
            <meshStandardMaterial color="#c9a978" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Right Trim */}
          <mesh position={[width / 2 + frameThickness / 2, 0, 0]} castShadow>
            <boxGeometry args={[frameThickness, height + frameThickness * 2, frameDepth]} />
            <meshStandardMaterial color="#c9a978" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Top Trim */}
          <mesh position={[0, height / 2 + frameThickness / 2, 0]} castShadow>
            <boxGeometry args={[width, frameThickness, frameDepth]} />
            <meshStandardMaterial color="#c9a978" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Bottom Trim */}
          <mesh position={[0, -height / 2 - frameThickness / 2, 0]} castShadow>
            <boxGeometry args={[width, frameThickness, frameDepth]} />
            <meshStandardMaterial color="#c9a978" metalness={0.85} roughness={0.28} />
          </mesh>
        </group>
      )}
    </group>
  );
};
```

---

### 6. `src/components/visualizer/RoomShell.tsx`
**Action:** Create this component to render the luxury marble floor, dark architectural backdrop wall, smoked walnut fluted louvers, and ceiling slab.

```tsx
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useTexture } from '@react-three/drei';
import { useVisualizerStore } from '../../store/useVisualizerStore';

export const RoomShell: React.FC = () => {
  const activeSection = useVisualizerStore((s) => s.activeSection);

  const [marbleDiff, marbleRough, walnutDiff] = useTexture([
    '/assets/textures/marble_01/diffuse.jpg',
    '/assets/textures/marble_01/rough.jpg',
    '/assets/textures/smoked_walnut_veneer/diffuse.jpg',
  ]);

  useMemo(() => {
    [marbleDiff, marbleRough, walnutDiff].forEach((tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
    });
    marbleDiff.colorSpace = THREE.SRGBColorSpace;
    walnutDiff.colorSpace = THREE.SRGBColorSpace;
  }, [marbleDiff, marbleRough, walnutDiff]);

  return (
    <group>
      {/* Polished Luxury Marble Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial
          map={marbleDiff}
          roughnessMap={marbleRough}
          roughness={0.22}
          metalness={0.05}
        />
      </mesh>

      {/* Back Architectural Wall (Hidden in 'partition' mode so room opens up) */}
      {activeSection !== 'partition' ? (
        <mesh position={[0, 1.6, -0.05]} receiveShadow>
          <planeGeometry args={[10, 3.4]} />
          <meshStandardMaterial
            color={activeSection === 'sculptural' ? '#2c2520' : '#323437'}
            roughness={0.62}
            metalness={0.08}
          />
        </mesh>
      ) : (
        /* Distant Backdrop Wall for Open Partition View */
        <mesh position={[0, 1.6, -3.2]} receiveShadow>
          <planeGeometry args={[12, 3.6]} />
          <meshStandardMaterial color="#e6e1d8" roughness={0.75} />
        </mesh>
      )}

      {/* Decorative Vertical Smoked Walnut Fluted Louvers (For Feature Wall & Ceiling) */}
      {(activeSection === 'wall' || activeSection === 'ceiling') && (
        <group>
          {[-1.35, -1.25, -1.15, -1.05, 1.05, 1.15, 1.25, 1.35].map((x, idx) => (
            <mesh key={idx} position={[x, 1.6, -0.02]} castShadow receiveShadow>
              <boxGeometry args={[0.045, 3.2, 0.05]} />
              <meshStandardMaterial map={walnutDiff} roughness={0.45} />
            </mesh>
          ))}
        </group>
      )}

      {/* Designer Ceiling Slab */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 3.15, 0]} receiveShadow>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#f2efe9" roughness={0.55} />
      </mesh>
    </group>
  );
};
```

---

### 7. `src/components/visualizer/SceneContent.tsx`
**Action:** Create or replace this component to route between the 4 visualizer layouts (`wall`, `ceiling`, `partition`, `sculptural`) and update camera framing.

```tsx
import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useVisualizerStore, SECTION_CAMERAS } from '../../store/useVisualizerStore';
import { CarvedPanelAssembly } from './CarvedPanelAssembly';
import { RoomShell } from './RoomShell';
import { Lighting } from './Lighting';
import { Effects } from './Effects';

export const SceneContent: React.FC = () => {
  const activeSection = useVisualizerStore((s) => s.activeSection);
  const { camera } = useThree();

  useEffect(() => {
    const preset = SECTION_CAMERAS[activeSection];
    camera.position.set(...preset.position);
    camera.lookAt(...preset.target);
  }, [activeSection, camera]);

  return (
    <>
      <color attach="background" args={['#141312']} />
      <Lighting />
      <RoomShell />

      <OrbitControls
        target={SECTION_CAMERAS[activeSection].target}
        enableDamping
        dampingFactor={0.05}
        minDistance={1.8}
        maxDistance={7.5}
        maxPolarAngle={Math.PI / 1.98}
      />

      {/* SECTION 1: FEATURE WALL (Tall Backlit Centerpiece + Fluted Louvers) */}
      {activeSection === 'wall' && (
        <CarvedPanelAssembly
          width={0.86}
          height={2.55}
          position={[0, 1.55, 0.01]}
        />
      )}

      {/* SECTION 2: DESIGNER CEILING (Coffered Illuminated Overhead CNC Panel) */}
      {activeSection === 'ceiling' && (
        <CarvedPanelAssembly
          width={2.6}
          height={3.2}
          position={[0, 3.08, -0.4]}
          rotation={[Math.PI / 2, 0, 0]}
        />
      )}

      {/* SECTION 3: ROOM PARTITIONS / JALI (Floor-to-Ceiling See-Through Divider) */}
      {activeSection === 'partition' && (
        <group>
          <CarvedPanelAssembly
            width={1.1}
            height={2.75}
            position={[-0.62, 1.42, 0]}
            isSeeThrough
          />
          <CarvedPanelAssembly
            width={1.1}
            height={2.75}
            position={[0.62, 1.42, 0]}
            isSeeThrough
          />
        </group>
      )}

      {/* SECTION 4: 3D RELIEF FEATURE WALL (4-Panel Luxury Composition) */}
      {activeSection === 'sculptural' && (
        <group>
          {[-1.56, -0.52, 0.52, 1.56].map((xPos, idx) => (
            <CarvedPanelAssembly
              key={idx}
              width={0.84}
              height={2.48}
              position={[xPos, 1.52, 0.01]}
            />
          ))}
        </group>
      )}

      <Effects />
    </>
  );
};
```

---

### 8. `src/components/visualizer/SectionTabs.tsx`
**Action:** Create this floating UI bar so users can switch between **Feature Wall**, **Designer Ceiling**, **Room Partitions**, and **3D Relief Wall**.

```tsx
import React from 'react';
import { useVisualizerStore, VisualizerSection } from '../../store/useVisualizerStore';

const SECTIONS: { id: VisualizerSection; label: string; subtitle: string }[] = [
  { id: 'wall', label: 'Feature Wall', subtitle: 'Backlit Panels & Louvers' },
  { id: 'ceiling', label: 'Designer Ceiling', subtitle: 'Coffered & Geometric CNC' },
  { id: 'partition', label: 'Room Partitions', subtitle: 'See-Through Jali Screens' },
  { id: 'sculptural', label: '3D Relief Wall', subtitle: 'Multi-Panel Architectural' },
];

export const SectionTabs: React.FC = () => {
  const { activeSection, setActiveSection } = useVisualizerStore();

  return (
    <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-neutral-950/80 backdrop-blur-md border border-white/10 shadow-2xl">
      {SECTIONS.map((sec) => {
        const active = activeSection === sec.id;
        return (
          <button
            key={sec.id}
            onClick={() => setActiveSection(sec.id)}
            className={`px-4 py-2 rounded-xl text-left transition-all cursor-pointer ${
              active
                ? 'bg-amber-500/20 border border-amber-400/60 text-amber-200 shadow-inner'
                : 'text-neutral-300 hover:bg-white/5 border border-transparent'
            }`}
          >
            <div className="text-xs sm:text-sm font-semibold tracking-wide">
              {sec.label}
            </div>
            <div className="text-[10px] sm:text-[11px] text-neutral-400">
              {sec.subtitle}
            </div>
          </button>
        );
      })}
    </div>
  );
};
```

---

### 9. `src/pages/Visualizer.tsx`
**Action:** Replace the existing Visualizer page component (verify whether your router imports `Visualizer` as a named or default export—this file exports both).

```tsx
import React, { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { useVisualizerStore } from '../store/useVisualizerStore';
import { FINISHES } from '../data/finishes';
import { SceneContent } from '../components/visualizer/SceneContent';
import { SectionTabs } from '../components/visualizer/SectionTabs';

export const Visualizer: React.FC = () => {
  const {
    activeSection,
    selectedDesignId,
    finishId,
    backlightEnabled,
    backlightIntensity,
    setSelectedDesignId,
    setFinishId,
    setBacklightEnabled,
    setBacklightIntensity,
  } = useVisualizerStore();

  // Generates UA-001 through UA-100 matching your /public/catalogue/ folders
  const catalogueIds = useMemo(
    () =>
      Array.from({ length: 100 }, (_, i) =>
        `UA-${String(i + 1).padStart(3, '0')}`
      ),
    []
  );

  return (
    <div className="relative w-full h-screen bg-neutral-950 text-neutral-100 overflow-hidden flex flex-col lg:flex-row">
      {/* 3D Viewport Area */}
      <div className="relative flex-1 h-[62vh] lg:h-full">
        {/* Top Floating Section Switcher (Wall, Ceiling, Partition, 3D Relief) */}
        <div className="absolute top-4 left-4 right-4 z-10 flex justify-center pointer-events-none">
          <div className="pointer-events-auto">
            <SectionTabs />
          </div>
        </div>

        <Canvas
          shadows
          dpr={[1, 2]}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          camera={{ fov: 42, near: 0.1, far: 50 }}
        >
          <Suspense fallback={null}>
            <SceneContent />
          </Suspense>
        </Canvas>
      </div>

      {/* Right Luxury Control Sidebar */}
      <aside className="w-full lg:w-[380px] h-[38vh] lg:h-full bg-neutral-900/95 border-t lg:border-t-0 lg:border-l border-white/10 p-5 overflow-y-auto flex flex-col gap-6">
        <div>
          <span className="text-[11px] uppercase tracking-[0.2em] text-amber-400 font-semibold">
            United Arts Studio
          </span>
          <h1 className="text-xl font-serif text-white mt-0.5">
            Architectural 3D Visualizer
          </h1>
        </div>

        {/* Material Finish Selector */}
        <div>
          <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-2.5">
            Panel Material & Finish
          </label>
          <div className="grid grid-cols-5 gap-2">
            {FINISHES.map((item) => {
              const selected = finishId === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setFinishId(item.id)}
                  title={item.name}
                  className={`group flex flex-col items-center gap-1.5 p-1.5 rounded-xl border transition cursor-pointer ${
                    selected
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-full border border-white/20 shadow-md"
                    style={{ backgroundColor: item.swatch }}
                  />
                  <span className="text-[10px] text-neutral-300 truncate w-full text-center">
                    {item.name.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Warm LED Cove Backlight Controls (Hidden on open partitions) */}
        {activeSection !== 'partition' && (
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-200">
                Warm Cove Backlighting (2700K)
              </span>
              <button
                onClick={() => setBacklightEnabled(!backlightEnabled)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                  backlightEnabled
                    ? 'bg-amber-500 text-neutral-950'
                    : 'bg-neutral-800 text-neutral-400'
                }`}
              >
                {backlightEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            {backlightEnabled && (
              <div>
                <div className="flex justify-between text-[11px] text-neutral-400 mb-1">
                  <span>Glow Intensity</span>
                  <span>{Math.round((backlightIntensity / 2.5) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.5}
                  step={0.1}
                  value={backlightIntensity}
                  onChange={(e) => setBacklightIntensity(parseFloat(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            )}
          </div>
        )}

        {/* Carved Pattern Catalogue Grid */}
        <div className="flex-1">
          <label className="block text-xs uppercase tracking-wider text-neutral-400 mb-2.5">
            Select CNC Pattern ({selectedDesignId})
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            {catalogueIds.map((id) => {
              const isSelected = selectedDesignId === id;
              return (
                <button
                  key={id}
                  onClick={() => setSelectedDesignId(id)}
                  className={`relative aspect-[3/4] rounded-xl overflow-hidden border transition cursor-pointer bg-neutral-950 ${
                    isSelected
                      ? 'border-amber-400 ring-2 ring-amber-400/40'
                      : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <img
                    src={`/catalogue/${id}/thumb.webp`}
                    alt={id}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-neutral-200">
                    {id}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
};

export default Visualizer;
```

---

## Verification Checklist for Kiro
1. Confirm `App.tsx` (or the router file) correctly imports `Visualizer` from `src/pages/Visualizer.tsx`.
2. Run `npm run build` to ensure zero TypeScript or Vite bundling errors.
3. Verify in the browser that clicking **Feature Wall**, **Designer Ceiling**, **Room Partitions**, and **3D Relief Wall** transitions the camera and swaps the 3D architectural layout cleanly.