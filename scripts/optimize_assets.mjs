/**
 * Builds the web versions of the 3D room assets.
 *
 *   assets-src/   original CC0 files from Poly Haven (python scripts/fetch_assets.py)
 *   public/assets optimized files the site loads (this script; commit the output)
 *
 * Usage:  npm run assets
 *
 * - Furniture models: one .glb each, meshes quantized and meshopt-compressed
 *   (EXT_meshopt_compression, decoded by three's MeshoptDecoder, no extra download),
 *   textures as WebP (EXT_texture_webp), small objects at 512 px.
 * - Tiled textures: WebP at their original 1024 px.
 * - Lighting HDRI: 512 x 256 (it only lights the room and blurs into reflections).
 *
 * KTX2 was measured and not used here: for these photos ETC1S came out 2-3x larger than WebP
 * (190 KB vs 57 KB for the marble), UASTC 3-20x larger, and the transcoder adds 580 KB.
 */
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'assets-src');
const OUT = join(ROOT, 'public', 'assets');

/**
 * Longest texture side per model (small table-top objects do not need 1024 px), and for the
 * large plant a mesh simplification: 70,000 triangles of leaves is far more than it shows from
 * across the room. error is the largest allowed change in shape, as a fraction of the model size.
 */
const MODELS = {
  coffee_table_round_01: { size: 1024 },
  potted_plant_02: { size: 1024, simplify: { ratio: 0.5, error: 0.002 } },
  potted_plant_04: { size: 512 },
  ceramic_vase_01: { size: 512 },
  ceramic_vase_03: { size: 512 },
  brass_vase_01: { size: 512 },
};

/** Tiled textures: source -> output, WebP quality. Normal maps keep more quality (lighting detail). */
const TEXTURES = [
  ['textures/marble_01/diffuse.jpg', 82],
  ['textures/marble_01/rough.jpg', 80],
  ['textures/smoked_walnut_veneer/diffuse.jpg', 82],
  ['textures/wool_boucle/nor_gl.jpg', 88],
  ['textures/poly_wool_herringbone/nor_gl.jpg', 88],
];

const HDRI = ['hdri/lythwood_lounge_1k.hdr', 'hdri/lythwood_lounge_512.hdr', 512];

const kb = (n) => `${Math.round(n / 1024)} KB`;
const report = [];

async function sizeOf(path) {
  const s = await stat(path);
  if (!s.isDirectory()) return s.size;
  let total = 0;
  for (const f of await readdir(path)) total += await sizeOf(join(path, f));
  return total;
}

async function models() {
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  for (const [id, { size, simplify: reduce }] of Object.entries(MODELS)) {
    const src = join(SRC, 'models', id, `${id}.gltf`);
    const out = join(OUT, 'models', `${id}.glb`);
    const doc = await io.read(src);
    await doc.transform(
      dedup(),
      prune(),
      ...(reduce ? [weld(), simplify({ simplifier: MeshoptSimplifier, ...reduce })] : []),
      // Normal maps first, at higher quality; then colour and roughness/metal/AO maps.
      textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^normalTexture$/, resize: [size, size], quality: 90 }),
      textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 82 }),
      meshopt({ encoder: MeshoptEncoder, level: 'high' }),
    );
    await mkdir(dirname(out), { recursive: true });
    await io.write(out, doc);
    report.push([`models/${id}`, await sizeOf(join(SRC, 'models', id)), (await stat(out)).size]);
  }
}

async function textures() {
  for (const [rel, quality] of TEXTURES) {
    const src = join(SRC, rel);
    const out = join(OUT, rel.replace(/\.jpg$/, '.webp'));
    await mkdir(dirname(out), { recursive: true });
    await sharp(src).webp({ quality, effort: 6 }).toFile(out);
    report.push([rel, (await stat(src)).size, (await stat(out)).size]);
  }
}

/* Radiance .hdr (RGBE) reading and writing, enough for Poly Haven files. */

function readHdr(buf) {
  let pos = 0;
  const line = () => {
    let s = '';
    while (buf[pos] !== 0x0a) s += String.fromCharCode(buf[pos++]);
    pos++;
    return s;
  };
  if (!line().startsWith('#?')) throw new Error('not a Radiance HDR file');
  while (line() !== '');
  const m = line().match(/^-Y (\d+) \+X (\d+)$/);
  if (!m) throw new Error('unsupported HDR orientation');
  const height = Number(m[1]);
  const width = Number(m[2]);
  const rgb = new Float32Array(width * height * 3);
  const scan = new Uint8Array(width * 4);
  for (let y = 0; y < height; y++) {
    if (buf[pos] === 2 && buf[pos + 1] === 2 && ((buf[pos + 2] << 8) | buf[pos + 3]) === width) {
      pos += 4;
      for (let c = 0; c < 4; c++) {
        for (let x = 0; x < width; ) {
          let n = buf[pos++];
          if (n > 128) {
            n -= 128;
            const v = buf[pos++];
            while (n--) scan[x++ * 4 + c] = v;
          } else {
            while (n--) scan[x++ * 4 + c] = buf[pos++];
          }
        }
      }
    } else {
      scan.set(buf.subarray(pos, pos + width * 4));
      pos += width * 4;
    }
    for (let x = 0; x < width; x++) {
      const e = scan[x * 4 + 3];
      const f = e ? 2 ** (e - 136) : 0;
      const i = (y * width + x) * 3;
      rgb[i] = scan[x * 4] * f;
      rgb[i + 1] = scan[x * 4 + 1] * f;
      rgb[i + 2] = scan[x * 4 + 2] * f;
    }
  }
  return { width, height, rgb };
}

function downscale({ width, height, rgb }, toWidth) {
  const k = width / toWidth;
  const w = toWidth;
  const h = Math.round(height / k);
  const out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) sum += rgb[((y * k + dy) * width + x * k + dx) * 3 + c];
        out[(y * w + x) * 3 + c] = sum / (k * k);
      }
    }
  }
  return { width: w, height: h, rgb: out };
}

function writeHdr({ width, height, rgb }) {
  const bytes = [];
  for (const ch of `#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`) bytes.push(ch.charCodeAt(0));
  const channels = [0, 1, 2, 3].map(() => new Uint8Array(width));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      const v = Math.max(rgb[i], rgb[i + 1], rgb[i + 2]);
      if (v < 1e-32) {
        for (const c of channels) c[x] = 0;
        continue;
      }
      const e = Math.ceil(Math.log2(v) + 1e-9);
      const scale = 256 / 2 ** e;
      channels[0][x] = Math.min(255, Math.floor(rgb[i] * scale));
      channels[1][x] = Math.min(255, Math.floor(rgb[i + 1] * scale));
      channels[2][x] = Math.min(255, Math.floor(rgb[i + 2] * scale));
      channels[3][x] = e + 128;
    }
    bytes.push(2, 2, width >> 8, width & 255);
    for (const data of channels) rle(data, bytes);
  }
  return Uint8Array.from(bytes);
}

/** Run-length encoding of one channel of a scanline (Radiance "new" RLE). */
function rle(data, out) {
  const n = data.length;
  let cur = 0;
  while (cur < n) {
    let run = cur;
    let count = 0;
    while (run < n) {
      count = 1;
      while (run + count < n && count < 127 && data[run + count] === data[run]) count++;
      if (count >= 4) break;
      run += count;
    }
    if (run > n) run = n;
    while (cur < run) {
      const len = Math.min(128, run - cur);
      out.push(len);
      for (let i = 0; i < len; i++) out.push(data[cur + i]);
      cur += len;
    }
    if (run < n && count >= 4) {
      out.push(128 + count, data[run]);
      cur = run + count;
    }
  }
}

async function hdri() {
  const [rel, outRel, width] = HDRI;
  const src = join(SRC, rel);
  const out = join(OUT, outRel);
  const image = readHdr(await readFile(src));
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, writeHdr(downscale(image, width)));
  report.push([rel, (await stat(src)).size, (await stat(out)).size]);
}

await models();
await textures();
await hdri();
await copyFile(join(SRC, 'CREDITS.md'), join(OUT, 'CREDITS.md'));

let before = 0;
let after = 0;
for (const [name, a, b] of report) {
  before += a;
  after += b;
  console.log(`${name.padEnd(48)} ${kb(a).padStart(9)} -> ${kb(b).padStart(8)}`);
}
console.log(`${'total'.padEnd(48)} ${kb(before).padStart(9)} -> ${kb(after).padStart(8)}  (${relative(ROOT, OUT)})`);
