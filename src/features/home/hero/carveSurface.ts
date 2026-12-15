import {
  CanvasTexture,
  Color,
  CustomBlending,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MinEquation,
  OneFactor,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  WebGLRenderTarget,
  type MeshStandardMaterial,
  type WebGLRenderer,
} from 'three';
import { BOARD } from './designs';
import { machineLook } from './look';
import type { Vec2 } from './toolpath';

/** Groove width at the sheet surface in scene units (an 11 mm V-bit pass). */
const GROOVE = 0.011;
/** Groove pieces drawn per GPU batch. */
const BATCH = 1024;

/**
 * Height map of the top face of the MDF sheet. White is the uncut surface; each
 * cut lowers it with a V-shaped profile (deepest under the bit centre line).
 *
 * Grooves are drawn on the GPU into a render target with MIN blending, so a
 * groove crossing an earlier one never fills it back in, and nothing is copied
 * from the CPU each frame. The sheet material uses the height map for bump
 * shading and to darken the cut fibres (see `applyCarve`).
 */
export class CarveSurface {
  readonly height: WebGLRenderTarget;
  /** Uncut MDF: colour and fine fibre roughness. */
  readonly mdf: CanvasTexture;
  private readonly scene = new Scene();
  private readonly camera: OrthographicCamera;
  private readonly geometry: InstancedBufferGeometry;
  private readonly material: ShaderMaterial;
  private readonly segA: InstancedBufferAttribute;
  private readonly segB: InstancedBufferAttribute;
  private readonly clear = new Color();
  private dirty = true;

  constructor(widthPx = 2048) {
    const heightPx = Math.round((widthPx * BOARD.depth) / BOARD.width);
    this.height = new WebGLRenderTarget(widthPx, heightPx, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
    });
    this.height.texture.anisotropy = 8;
    this.mdf = paintMdf(1024, Math.round((1024 * BOARD.depth) / BOARD.width));

    // Board x maps to x; board y (back → front) maps to -y, so the back edge is the top
    // of the texture (v = 1), matching the UVs of the top face of a BoxGeometry.
    const hw = BOARD.width / 2;
    const hd = BOARD.depth / 2;
    this.camera = new OrthographicCamera(-hw, hw, hd, -hd, -1, 1);

    const quad = new PlaneGeometry(1, 1);
    this.geometry = new InstancedBufferGeometry();
    this.geometry.index = quad.index;
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    this.segA = new InstancedBufferAttribute(new Float32Array(BATCH * 2), 2);
    this.segB = new InstancedBufferAttribute(new Float32Array(BATCH * 2), 2);
    this.geometry.setAttribute('segA', this.segA);
    this.geometry.setAttribute('segB', this.segB);
    quad.dispose();

    this.material = new ShaderMaterial({
      uniforms: { radius: { value: GROOVE / 2 } },
      vertexShader: /* glsl */ `
        attribute vec2 segA;
        attribute vec2 segB;
        uniform float radius;
        varying vec2 vP;
        varying vec2 vA;
        varying vec2 vB;
        void main() {
          // A quad covering the capsule around segment A→B.
          vec2 a = vec2(segA.x, -segA.y);
          vec2 b = vec2(segB.x, -segB.y);
          vec2 d = b - a;
          float len = length(d);
          vec2 dir = len > 1e-6 ? d / len : vec2(1.0, 0.0);
          vec2 nrm = vec2(-dir.y, dir.x);
          float pad = radius * 1.5;
          vec2 p = (a + b) * 0.5 + dir * position.x * (len + 2.0 * pad) + nrm * position.y * 2.0 * pad;
          vP = p; vA = a; vB = b;
          gl_Position = projectionMatrix * vec4(p, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float radius;
        varying vec2 vP;
        varying vec2 vA;
        varying vec2 vB;
        void main() {
          vec2 ab = vB - vA;
          float h = clamp(dot(vP - vA, ab) / max(dot(ab, ab), 1e-12), 0.0, 1.0);
          float r = length(vP - vA - ab * h) / radius;
          // V-bit: depth falls off almost linearly from the centre line, with a slightly rounded tip.
          float depth = clamp(1.0 - r, 0.0, 1.0);
          depth = depth * depth * (1.6 - 0.6 * depth);
          gl_FragColor = vec4(vec3(1.0 - depth), 1.0);
        }`,
      blending: CustomBlending,
      blendEquation: MinEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  /** A fresh, uncut sheet (applied on the next `flush`). */
  reset(): void {
    this.dirty = true;
  }

  /** Cuts the groove pieces since the last frame into the height map. */
  cut(gl: WebGLRenderer, spans: readonly (readonly [Vec2, Vec2])[]): void {
    if (!this.dirty && !spans.length) return;
    const prevTarget = gl.getRenderTarget();
    const prevAutoClear = gl.autoClear;
    gl.getClearColor(this.clear);
    const prevAlpha = gl.getClearAlpha();
    gl.setRenderTarget(this.height);
    if (this.dirty) {
      gl.setClearColor(0xffffff, 1);
      gl.clear(true, false, false);
      this.dirty = false;
    }
    gl.autoClear = false;
    for (let start = 0; start < spans.length; start += BATCH) {
      const n = Math.min(BATCH, spans.length - start);
      const a = this.segA.array as Float32Array;
      const b = this.segB.array as Float32Array;
      for (let i = 0; i < n; i++) {
        const [p, q] = spans[start + i];
        a[i * 2] = p[0];
        a[i * 2 + 1] = p[1];
        b[i * 2] = q[0];
        b[i * 2 + 1] = q[1];
      }
      this.segA.needsUpdate = true;
      this.segB.needsUpdate = true;
      this.geometry.instanceCount = n;
      gl.render(this.scene, this.camera);
    }
    gl.autoClear = prevAutoClear;
    gl.setClearColor(this.clear, prevAlpha);
    gl.setRenderTarget(prevTarget);
  }

  /**
   * Sets up the sheet's top-face material: MDF colour, bump shading from the
   * height map, and cut fibres that are rougher and a little darker than the
   * pressed surface, with soft shading at the bottom of each groove.
   */
  applyCarve(m: MeshStandardMaterial): void {
    m.map = this.mdf;
    m.bumpMap = this.height.texture;
    m.bumpScale = 5;
    m.roughness = 0.78;
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          /* glsl */ `#include <map_fragment>
          float carveDepth = 1.0 - texture2D(bumpMap, vBumpMapUv).r;
          diffuseColor.rgb *= mix(1.0, 0.8, smoothstep(0.0, 0.25, carveDepth));
          diffuseColor.rgb *= mix(1.0, 0.5, smoothstep(0.3, 1.0, carveDepth));`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          /* glsl */ `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.97, smoothstep(0.0, 0.2, carveDepth));`,
        );
    };
    m.customProgramCacheKey = () => 'carved-mdf';
    m.needsUpdate = true;
  }

  dispose(): void {
    this.height.dispose();
    this.mdf.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}

/** Plain MDF: soft mottling from the pressed fibres plus a fine speckle. */
function paintMdf(w: number, h: number): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = machineLook.mdf;
  ctx.fillRect(0, 0, w, h);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const r = 20 + rand() * 90;
    const x = rand() * w;
    const y = rand() * h;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() > 0.5 ? '255,236,205' : '120,80,40';
    g.addColorStop(0, `rgba(${tone},0.05)`);
    g.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < (w * h) / 30; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,240,215,0.09)' : 'rgba(90,60,30,0.08)';
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}
