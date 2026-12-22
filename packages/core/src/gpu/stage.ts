import {
  HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, OrthographicCamera, RenderTarget, Scene,
  Vector2, WebGPURenderer,
} from 'three/webgpu';
import type { PerspectiveCamera } from 'three/webgpu';
import { float, texture, uniform, vec4 } from 'three/tsl';
import { htmlSource } from '../backdrop/html.js';
import { canvasSource, imageSource, videoSource } from '../backdrop/media.js';
import type { BackdropSource, SourceContext } from '../backdrop/source.js';
import { encodeSRGB } from '../tsl/color.js';
import type { Backdrop, Quality, Tier } from '../types.js';
import { GroupMesh } from './group.js';
import type { GroupFrame, StageUniforms } from './group.js';
import { createStageQuad } from './quad.js';

export interface StageGroup extends GroupFrame { key: string; customShape?: string }

const MAX_SIDE = 8192;

/** Everything that touches three. Loaded on demand so CSS-only visitors never download it. */
export class GpuStage {
  private readonly uniforms: StageUniforms = { size: uniform(new Vector2(1, 1)), pixelRatio: uniform(1) };
  private readonly target = new RenderTarget(1, 1, {
    type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter,
  });
  private readonly backdropNode = texture(this.target.texture);
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly base = createStageQuad(this.uniforms.size);
  private readonly groups = new Map<string, GroupMesh>();
  private source: BackdropSource | undefined;
  private sourceQuad: ReturnType<typeof createStageQuad> | undefined;
  private readonly sourceScene = new Scene();
  private quality: Quality = 'high';
  private sourceDirty = true;
  private disposed = false;

  private constructor(readonly renderer: WebGPURenderer, readonly canvas: HTMLCanvasElement) {
    const { mesh, material, position } = this.base;
    material.fragmentNode = vec4(encodeSRGB(this.backdropNode.sample(position.div(this.uniforms.size)).level(float(0)).rgb), 1);
    mesh.renderOrder = -1;
    this.scene.add(mesh);
  }

  static async create(container: HTMLElement, tier: Exclude<Tier, 'css'>, onLost: () => void): Promise<GpuStage> {
    const canvas = container.ownerDocument.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.dataset['meltglass'] = tier;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;display:block';
    const renderer = new WebGPURenderer({ canvas, antialias: false, forceWebGL: tier === 'webgl2' });
    // Colour is encoded in the shaders, which saves three's extra full-screen output pass.
    renderer.outputColorSpace = LinearSRGBColorSpace;
    const stage = new GpuStage(renderer, canvas);
    renderer.onDeviceLost = () => { if (!stage.disposed) onLost(); };
    try {
      await renderer.init();
      const isWebGPU = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
      if (isWebGPU !== (tier === 'webgpu')) throw new Error(`meltglass: the ${tier} backend could not start.`);
    } catch (error) {
      stage.dispose();
      throw error;
    }
    container.prepend(canvas);
    return stage;
  }

  get continuous(): boolean { return this.source?.continuous ?? false; }

  async setBackdrop(backdrop: Backdrop, invalidate: () => void): Promise<void> {
    const redraw = () => { this.sourceDirty = true; invalidate(); };
    // An HTML source takes over the canvas itself, so the previous one has to let go first.
    if (backdrop.type === 'html') this.releaseSource();
    const next = await this.createSource(backdrop, { renderer: this.renderer, canvas: this.canvas, invalidate: redraw });
    if (this.disposed) return next.dispose();
    this.releaseSource();
    this.source = next;
    if (next.color) {
      this.sourceQuad = createStageQuad(this.uniforms.size);
      this.sourceQuad.material.fragmentNode = vec4(next.color(this.sourceQuad.position), 1);
      this.sourceScene.add(this.sourceQuad.mesh);
    }
    this.fit();
    redraw();
  }

  invalidateBackdrop(): void { this.sourceDirty = true; }

  resize(width: number, height: number, pixelRatio: number, quality: Quality): void {
    if (quality !== this.quality) {
      this.quality = quality;
      for (const group of this.groups.values()) group.dispose();
      this.groups.clear();
    }
    const ratio = Math.min(pixelRatio, MAX_SIDE / Math.max(width, height, 1));
    const { size, pixelRatio: current } = this.uniforms;
    if (size.value.x === width && size.value.y === height && current.value === ratio) return;
    size.value.set(width, height);
    current.value = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.target.setSize(Math.max(1, Math.floor(width * ratio)), Math.max(1, Math.floor(height * ratio)));
    this.fit();
  }

  render(groups: readonly StageGroup[]): void {
    const { renderer } = this;
    if (!this.source) return;
    // Redrawing the backdrop rebuilds its whole mip chain, so moving only the glass or the pointer skips it.
    if (this.sourceDirty || this.source.continuous) {
      this.sourceDirty = false;
      this.source.beforeFrame?.();
      renderer.setRenderTarget(this.target);
      if (this.source.render) this.source.render(renderer);
      else renderer.render(this.sourceScene, this.camera);
      renderer.setRenderTarget(null);
    }

    const stale = new Set(this.groups.keys());
    groups.forEach((frame, order) => {
      stale.delete(frame.key);
      let group = this.groups.get(frame.key);
      if (!group) {
        group = new GroupMesh(this.uniforms, this.backdropNode, this.quality, frame.customShape);
        this.groups.set(frame.key, group);
        this.scene.add(group.mesh);
      }
      group.mesh.renderOrder = order;
      group.update(frame);
    });
    for (const key of stale) {
      this.groups.get(key)?.dispose();
      this.groups.delete(key);
    }
    renderer.render(this.scene, this.camera);
    // three keeps its own animation-frame loop alive after a draw, which would stop an idle page from sleeping.
    // The next render() starts it again and does that frame's bookkeeping, so nothing is missed.
    (renderer as unknown as { _animation?: { stop(): void } })._animation?.stop();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const group of this.groups.values()) group.dispose();
    this.groups.clear();
    this.releaseSource();
    this.base.material.dispose();
    this.target.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }

  private fit(): void {
    const { size, pixelRatio } = this.uniforms;
    const { x, y } = size.value;
    this.base.bounds.set(0, 0, x, y);
    this.sourceQuad?.bounds.set(0, 0, x, y);
    this.source?.resize(x, y, pixelRatio.value);
    this.sourceDirty = true;
  }

  private releaseSource(): void {
    this.sourceQuad?.mesh.removeFromParent();
    this.sourceQuad?.material.dispose();
    this.sourceQuad = undefined;
    this.source?.dispose();
    this.source = undefined;
  }

  private async createSource(backdrop: Backdrop, context: SourceContext): Promise<BackdropSource> {
    switch (backdrop.type) {
      case 'image': return imageSource(backdrop.src);
      case 'video': return videoSource(backdrop.element, context);
      case 'canvas': return canvasSource(backdrop.element);
      case 'html': return htmlSource(backdrop.root, context);
      case 'scene': {
        const { scene, camera, animated = true } = backdrop;
        return {
          continuous: animated,
          render: (renderer) => renderer.render(scene, camera),
          resize(width, height) {
            const perspective = camera as PerspectiveCamera;
            if (!perspective.isPerspectiveCamera || !height) return;
            perspective.aspect = width / height;
            perspective.updateProjectionMatrix();
          },
          dispose() {},
        };
      }
    }
  }
}
