import type { LiquidGlassEngine } from 'meltglass';
import { gridField, registerShape } from 'meltglass/tsl';
import { Mesh, NodeMaterial, OrthographicCamera, PlaneGeometry, Scene, Vector2 } from 'three/webgpu';
import { Fn, float, floor, fract, length, mix, sin, smoothstep, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

const PITCH = { x: 264, y: 214 };
const offset = uniform(new Vector2());
const size = uniform(new Vector2(1, 1));
const melt = uniform(6);
const squeeze = uniform(0);

registerShape('melting-grid', (p, half) =>
  gridField(p.add(half).sub(offset), {
    pitch: vec2(PITCH.x, PITCH.y),
    halfSize: vec2(118, 93).add(squeeze),
    radius: float(40),
    melt,
  }));

/** Endless contour artwork. It follows the drag at half speed, so the tiles float above it. */
function artwork(): Scene {
  const material = new NodeMaterial();
  material.fragmentNode = Fn(() => {
    const p = vec2(uv().x, uv().y.oneMinus()).mul(size).sub(offset.mul(0.5)).div(420);
    const warp = vec2(sin(p.y.mul(1.7).add(sin(p.x.mul(0.9)))), sin(p.x.mul(1.3).add(sin(p.y.mul(1.1)).mul(1.4))));
    const h = length(p.add(warp.mul(0.55)).mul(0.2)).add(sin(p.x.add(warp.y)).mul(0.5)).add(sin(p.y.add(warp.x)).mul(0.5)).mul(4);
    const band = floor(h).toVar();
    const step = fract(h);
    const pick = (phase: number) => sin(band.mul(1.9).add(phase)).mul(0.5).add(0.5);
    const ink = mix(vec3(0.02, 0.018, 0.05), vec3(0.95, 0.12, 0.05), pick(0));
    const warm = mix(ink, vec3(0.98, 0.5, 0.08), pick(2.1).pow(2));
    const color = mix(warm, vec3(0.01, 0.3, 0.33), pick(4.2).pow(3));
    const line = smoothstep(float(0), float(0.035), step);
    return vec4(mix(vec3(0.95, 0.88, 0.75), color, line), 1);
  })();
  const scene = new Scene();
  scene.add(new Mesh(new PlaneGeometry(2, 2), material));
  return scene;
}

export function gridBackdrop() {
  return { type: 'scene' as const, scene: artwork(), camera: new OrthographicCamera(-1, 1, 1, -1, -1, 1), poster: 'linear-gradient(130deg,#2b0f2e,#f2542d,#f5a623)' };
}

export function driveGrid(engine: LiquidGlassEngine, cover: HTMLElement): () => void {
  const velocity = { x: 0, y: 0 };
  let dragging = false;
  let last = { x: 0, y: 0, t: 0 };
  let frame = 0;
  engine.add(cover, { preset: 'clear', shape: { type: 'custom', id: 'melting-grid' } });

  const down = (e: PointerEvent) => { dragging = true; last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; cover.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y, dt = Math.max(1, e.timeStamp - last.t);
    offset.value.x += dx; offset.value.y += dy;
    velocity.x = velocity.x * 0.6 + (dx / dt) * 16 * 0.4;
    velocity.y = velocity.y * 0.6 + (dy / dt) * 16 * 0.4;
    last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  };
  const up = () => { dragging = false; };
  const tick = () => {
    size.value.set(cover.clientWidth, cover.clientHeight);
    if (!dragging) { offset.value.x += velocity.x; offset.value.y += velocity.y; }
    velocity.x *= 0.94; velocity.y *= 0.94;
    const speed = Math.min(1, Math.hypot(velocity.x, velocity.y) / 26);
    const forced = Number(new URLSearchParams(location.search).get('melt') ?? 0);
    const target = Math.max(speed, forced);
    melt.value += (6 + target * 110 - melt.value) * 0.14;
    squeeze.value += (target * 6 - squeeze.value) * 0.14;
    frame = requestAnimationFrame(tick);
  };
  cover.addEventListener('pointerdown', down);
  cover.addEventListener('pointermove', move);
  cover.addEventListener('pointerup', up);
  cover.addEventListener('pointercancel', up);
  tick();
  return () => cancelAnimationFrame(frame);
}
