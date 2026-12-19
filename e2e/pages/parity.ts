import { FloatType, NodeMaterial, QuadMesh, RenderTarget, Vector4, WebGPURenderer } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { float, uniform, uniformArray, uv, vec2, vec4 } from 'three/tsl';
import { bezelProfile, gridField, groupField, MAX_GROUP_SHAPES, refractOffset, surfaceNormal } from 'meltglass/tsl';
import { bezelHeight, refractOffset as cpuRefract, roundedBox, smoothUnion } from '../../packages/core/src/sdf/index.js';

const SIZE = 64, SPAN = 300;

/** Renders a node to float pixels. The node carries its own inputs, because row order differs between backends. */
async function sample(renderer: WebGPURenderer, node: Node<'vec4'>): Promise<number[][]> {
  const target = new RenderTarget(SIZE, SIZE, { type: FloatType, depthBuffer: false });
  const material = new NodeMaterial();
  material.fragmentNode = node;
  renderer.setRenderTarget(target);
  new QuadMesh(material).render(renderer);
  const data = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE)) as Float32Array;
  renderer.setRenderTarget(null);
  return Array.from({ length: SIZE * SIZE }, (_, i) => [...data.slice(i * 4, i * 4 + 4)]);
}

const worst = (rows: number[][], expected: (row: number[]) => [number, number]) =>
  rows.reduce((most, row) => {
    const [a, b] = expected(row);
    return Math.max(most, Math.abs(row[0]! - a), Math.abs(row[1]! - b));
  }, 0);

async function run(forceWebGL: boolean) {
  const renderer = new WebGPURenderer({ forceWebGL });
  await renderer.init();
  const p = uv().sub(0.5).mul(SPAN);

  const shapes = [[-60, -10, 50, 30, 12], [30, 20, 40, 40, 40], [95, -30, 35, 20, 20]] as const;
  const boxes = uniformArray<'vec4'>(Array.from({ length: MAX_GROUP_SHAPES }, (_, i) => new Vector4(...(shapes[i]?.slice(0, 4) ?? []))), 'vec4');
  const radii = uniformArray<'float'>(Array.from({ length: MAX_GROUP_SHAPES }, (_, i) => shapes[i]?.[4] ?? 0), 'float');
  const group = groupField(p, { boxes, radii, count: uniform(shapes.length, 'int'), melt: uniform(40) });
  const groupCpu = (x: number, y: number) => shapes.map(([cx, cy, hx, hy, r]) => roundedBox(x - cx, y - cy, hx, hy, r)).reduce((a, b) => smoothUnion(a, b, 40));

  const grid = gridField(p, { pitch: vec2(100, 80), halfSize: vec2(42, 32), radius: float(14), melt: float(30) });
  const gridCpu = (x: number, y: number) => {
    const cx = Math.floor(x / 100) * 100, cy = Math.floor(y / 80) * 80;
    const tile = (i: number, j: number) => roundedBox(x - cx - i * 100, y - cy - j * 80, 42, 32, 14);
    return smoothUnion(smoothUnion(tile(0, 0), tile(1, 0), 30), smoothUnion(tile(0, 1), tile(1, 1), 30), 30);
  };

  const depth = uv().x.mul(40).negate();
  const slope = uv().y.mul(6);
  const dome = bezelProfile(depth, float(30), float(2.2));
  const bend = refractOffset(surfaceNormal(vec2(0.6, 0.8).mul(slope)), float(50), float(1.5));

  const result = {
    backend: (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2',
    group: worst(await sample(renderer, vec4(group.x, group.y, p)), ([, , x, y]) => { const f = groupCpu(x!, y!); return [f.d, f.gx]; }),
    grid: worst(await sample(renderer, vec4(grid.x, grid.z, p)), ([, , x, y]) => { const f = gridCpu(x!, y!); return [f.d, f.gy]; }),
    bezel: worst(await sample(renderer, vec4(dome, depth, 0)), ([, , d]) => { const b = bezelHeight(d!, 30, 2.2); return [b.h, b.dh]; }),
    refraction: worst(await sample(renderer, vec4(bend, slope, 0)), ([, , s]) => { const o = cpuRefract(0.6 * s!, 0.8 * s!, 50, 1.5); return [o.x, o.y]; }),
  };
  renderer.dispose();
  return result;
}

declare global { interface Window { parity: typeof run } }
window.parity = run;
