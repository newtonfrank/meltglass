import { supportsHtmlBackdrop } from './backdrop/html-support.js';
import { PREFERENCE_QUERIES, detectTier, nextTierDown, prefersPlainSurfaces, prefersReducedMotion } from './detect.js';
import { Scheduler, SurfaceTracker } from './dom/index.js';
import { applyCssGlass, showCssBackdrop } from './fallback/css.js';
import { Governor } from './gpu/governor.js';
import type { GpuStage, StageGroup } from './gpu/stage.js';
import { defaultPreset, resolveOptics } from './presets.js';
import type {
  Backdrop, EngineEvents, EngineOptions, GlassSurface, SurfaceOptions, Tier,
} from './types.js';

type Listener<K extends keyof EngineEvents> = (value: EngineEvents[K]) => void;

interface SurfaceState {
  id: number;
  element: HTMLElement;
  options: SurfaceOptions;
  restoreCss: (() => void) | undefined;
}

const MAX_GROUP_SHAPES = 16;
const DEFAULT_MELT = 24;
const REST_LIGHT = { x: -0.6, y: -0.8 };
const STATS_INTERVAL_MS = 500;

const toError = (value: unknown): Error => (value instanceof Error ? value : new Error(String(value)));

/** Raised when the backdrop itself cannot be read, so trying another GPU tier would not help. */
class BackdropError extends Error {}

export class LiquidGlassEngine {
  private currentTier: Tier = 'css';
  private stage: GpuStage | undefined;
  private readonly surfaces = new Map<HTMLElement, SurfaceState>();
  private readonly listeners = new Map<keyof EngineEvents, Set<(value: never) => void>>();
  private readonly unheardErrors: Error[] = [];
  private readonly tracker: SurfaceTracker;
  private readonly scheduler: Scheduler;
  private readonly cleanups: (() => void)[] = [];
  private readonly lights = new Map<string, { x: number; y: number }>();
  private governor: Governor;
  private backdrop: Backdrop;
  private restoreBackdrop: (() => void) | undefined;
  private pointer: { x: number; y: number } | undefined;
  private work: Promise<void> = Promise.resolve();
  private nextId = 0;
  private lostCount = 0;
  private lastStats = 0;
  private isDisposed = false;

  private constructor(private readonly options: EngineOptions) {
    const { container } = options;
    this.backdrop = options.backdrop;
    this.governor = this.createGovernor('webgpu');
    this.scheduler = new Scheduler({ read: () => this.tracker.read(), write: (now) => this.draw(now) });
    this.scheduler.pause('css');
    this.tracker = new SurfaceTracker(container, () => this.scheduler.invalidate());
    this.prepareContainer(container);
    this.watchEnvironment(container);
  }

  /** Resolves once the first tier is running. A missing or broken GPU gives the CSS tier, not a rejection. */
  static async create(options: EngineOptions): Promise<LiquidGlassEngine> {
    const engine = new LiquidGlassEngine(options);
    options.signal?.addEventListener('abort', () => engine.dispose(), { once: true });
    if (options.signal?.aborted) engine.dispose();
    await engine.enqueue(() => engine.chooseTier());
    return engine;
  }

  get tier(): Tier { return this.currentTier; }
  get disposed(): boolean { return this.isDisposed; }

  add(element: HTMLElement, options: SurfaceOptions = {}): GlassSurface {
    if (!this.isDisposed && !this.surfaces.has(element)) {
      this.surfaces.set(element, { id: this.nextId++, element, options: {}, restoreCss: undefined });
      this.tracker.add(element);
    }
    this.change(element, options);
    return {
      element,
      update: (next) => this.change(element, next),
      invalidate: () => this.tracker.markStyleDirty(element),
      remove: () => this.removeSurface(element),
    };
  }

  setBackdrop(backdrop: Backdrop): Promise<void> {
    this.backdrop = backdrop;
    return this.enqueue(async () => {
      if (this.backdrop !== backdrop) return;
      const needsCss = backdrop.type === 'html' && !supportsHtmlBackdrop(this.currentTier);
      if (!this.stage || needsCss) return this.chooseTier();
      try {
        await this.stage.setBackdrop(backdrop, () => this.scheduler.invalidate());
        this.scheduler.setContinuous(this.stage.continuous);
      } catch (error) {
        this.emit('error', toError(error));
        this.enterCss();
      }
    });
  }

  on<K extends keyof EngineEvents>(event: K, listener: Listener<K>): () => void {
    const set = this.listeners.get(event) ?? new Set();
    this.listeners.set(event, set);
    set.add(listener as (value: never) => void);
    if (event === 'error') {
      for (const error of this.unheardErrors.splice(0)) queueMicrotask(() => (listener as Listener<'error'>)(error));
    }
    return () => { set.delete(listener as (value: never) => void); };
  }

  /** Draw again after changing something the engine cannot see, such as a uniform in a custom shape. */
  invalidate(): void { this.scheduler.invalidate(); }

  dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.scheduler.dispose();
    this.tracker.dispose();
    this.leaveTier();
    this.surfaces.clear();
    this.listeners.clear();
    for (const cleanup of this.cleanups.splice(0)) cleanup();
  }

  private enqueue(task: () => Promise<void> | void): Promise<void> {
    this.work = this.work.then(() => (this.isDisposed ? undefined : task()));
    return this.work;
  }

  private createGovernor(tier: Tier): Governor {
    return new Governor(this.options.quality ?? 'auto', this.options.maxPixelRatio ?? 2, tier === 'webgpu' ? 0 : 1);
  }

  private async chooseTier(): Promise<void> {
    const wanted = this.options.tier ?? 'auto';
    await this.enterTier(wanted === 'auto' ? await detectTier() : wanted);
  }

  private async enterTier(tier: Tier): Promise<void> {
    if (this.isDisposed) return;
    this.leaveTier();
    if (tier === 'css' || (this.backdrop.type === 'html' && !supportsHtmlBackdrop(tier))) return this.enterCss();

    let stage: GpuStage | undefined;
    try {
      const { GpuStage } = await import('./gpu/stage.js');
      if (this.isDisposed) return;
      stage = await GpuStage.create(this.options.container, tier, () => this.recover());
      if (this.isDisposed) return stage.dispose();
      this.stage = stage;
      await stage.setBackdrop(this.backdrop, () => this.scheduler.invalidate()).catch((error: unknown) => {
        throw new BackdropError(toError(error).message, { cause: error });
      });
      if (this.isDisposed) return;
      this.governor = this.createGovernor(tier);
      this.setTier(tier);
      this.scheduler.setContinuous(stage.continuous);
      this.scheduler.resume('css');
    } catch (error) {
      stage?.dispose();
      this.stage = undefined;
      if (this.isDisposed) return;
      this.emit('error', toError(error));
      await this.enterTier(error instanceof BackdropError ? 'css' : nextTierDown(tier));
    }
  }

  private enterCss(): void {
    this.leaveTier();
    this.restoreBackdrop = showCssBackdrop(this.options.container, this.backdrop);
    this.setTier('css');
    for (const surface of this.surfaces.values()) this.paintCss(surface);
  }

  private leaveTier(): void {
    if (!this.isDisposed) this.scheduler.pause('css');
    this.stage?.dispose();
    this.stage = undefined;
    this.restoreBackdrop?.();
    this.restoreBackdrop = undefined;
    for (const surface of this.surfaces.values()) {
      surface.restoreCss?.();
      surface.restoreCss = undefined;
    }
  }

  /** One rebuild on the same tier, because drivers reset. After that, step down. */
  private recover(): void {
    const tier = this.currentTier;
    this.lostCount++;
    this.scheduler.pause('css');
    void this.enqueue(() => this.enterTier(this.lostCount > 1 ? nextTierDown(tier) : tier));
  }

  private setTier(tier: Tier): void {
    const changed = tier !== this.currentTier;
    this.currentTier = tier;
    this.options.container.dataset['meltglassTier'] = tier;
    if (changed) this.emit('tierchange', tier);
  }

  private change(element: HTMLElement, options: Partial<SurfaceOptions>): void {
    const surface = this.surfaces.get(element);
    if (!surface) return;
    surface.options = { ...surface.options, ...options };
    if (this.currentTier === 'css') this.paintCss(surface);
    else this.scheduler.invalidate();
  }

  private removeSurface(element: HTMLElement): void {
    const surface = this.surfaces.get(element);
    if (!surface) return;
    surface.restoreCss?.();
    this.surfaces.delete(element);
    this.tracker.remove(element);
  }

  private paintCss(surface: SurfaceState): void {
    surface.restoreCss?.();
    const { preset, optics, shape } = surface.options;
    const auto = (this.options.tier ?? 'auto') === 'auto';
    surface.restoreCss = applyCssGlass(
      surface.element, resolveOptics(preset, optics), shape ?? { type: 'rect', radius: 'auto' }, auto && prefersPlainSurfaces(),
    );
  }

  private draw(now: number): void {
    const { stage } = this;
    if (!stage) return;
    const { container } = this.options;
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    try {
      const level = this.governor.level(globalThis.devicePixelRatio || 1);
      stage.resize(width, height, level.pixelRatio, level.quality);
      stage.render(this.collectGroups());
    } catch (error) {
      this.emit('error', toError(error));
      void this.enqueue(() => this.enterCss());
      return;
    }
    if (this.governor.frame(now)) this.scheduler.invalidate();
    if (now - this.lastStats >= STATS_INTERVAL_MS) {
      this.lastStats = now;
      const { quality, pixelRatio } = this.governor.level(globalThis.devicePixelRatio || 1);
      this.emit('stats', { tier: this.currentTier, quality, pixelRatio, fps: this.governor.fps });
    }
  }

  private collectGroups(): StageGroup[] {
    const groups = new Map<string, StageGroup & { members: StageGroup['members'][number][] }>();
    const sizes = new Map<string, number>();
    for (const { id, element, options } of this.surfaces.values()) {
      const rect = this.tracker.get(element);
      if (!rect) continue;
      const shape = options.shape ?? { type: 'rect', radius: 'auto' };
      let key = `surface:${id}`;
      if (options.group !== undefined && shape.type !== 'custom') {
        // Uniform arrays have a fixed length, so a very large group becomes several.
        const index = sizes.get(options.group) ?? 0;
        sizes.set(options.group, index + 1);
        key = `group:${options.group}:${Math.floor(index / MAX_GROUP_SHAPES)}`;
      }
      const existing = groups.get(key);
      if (existing) {
        existing.members.push({ rect, shape });
        continue;
      }
      groups.set(key, {
        key,
        members: [{ rect, shape }],
        optics: resolveOptics(options.preset ?? defaultPreset, options.optics),
        melt: options.group === undefined ? 0 : (options.melt ?? DEFAULT_MELT),
        light: REST_LIGHT,
        ...(shape.type === 'custom' && { customShape: shape.id }),
      });
    }
    for (const key of this.lights.keys()) if (!groups.has(key)) this.lights.delete(key);
    for (const group of groups.values()) group.light = this.easeLight(group);
    return [...groups.values()];
  }

  private easeLight({ key, members }: StageGroup): { x: number; y: number } {
    const current = this.lights.get(key) ?? { ...REST_LIGHT };
    this.lights.set(key, current);
    const first = members[0];
    if (!this.pointer || !first) return current;
    const dx = this.pointer.x - (first.rect.x + first.rect.width / 2);
    const dy = this.pointer.y - (first.rect.y + first.rect.height / 2);
    const distance = Math.hypot(dx, dy);
    if (distance < 1) return current;
    const stepX = (dx / distance - current.x) * 0.16;
    const stepY = (dy / distance - current.y) * 0.16;
    current.x += stepX;
    current.y += stepY;
    if (Math.hypot(stepX, stepY) > 0.002) this.scheduler.invalidate();
    return current;
  }

  private prepareContainer(container: HTMLElement): void {
    const { position, isolation } = container.style;
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.style.isolation = 'isolate';
    this.cleanups.push(() => {
      container.style.position = position;
      container.style.isolation = isolation;
      delete container.dataset['meltglassTier'];
    });
  }

  private watchEnvironment(container: HTMLElement): void {
    const listen = (target: EventTarget, type: string, handler: (event: Event) => void) => {
      target.addEventListener(type, handler, { passive: true });
      this.cleanups.push(() => target.removeEventListener(type, handler));
    };
    listen(window, 'pointermove', (event) => {
      if (this.currentTier === 'css' || prefersReducedMotion()) return;
      const { clientX, clientY } = event as PointerEvent;
      const rect = container.getBoundingClientRect();
      this.pointer = { x: clientX - rect.x, y: clientY - rect.y };
      this.scheduler.invalidate();
    });
    const syncVisibility = () => (document.hidden ? this.scheduler.pause('hidden') : this.scheduler.resume('hidden'));
    listen(document, 'visibilitychange', syncVisibility);
    syncVisibility();
    if (typeof IntersectionObserver === 'function') {
      const observer = new IntersectionObserver(([entry]) => {
        if (entry?.isIntersecting) this.scheduler.resume('offscreen');
        else this.scheduler.pause('offscreen');
      });
      observer.observe(container);
      this.cleanups.push(() => observer.disconnect());
    }
    if ((this.options.tier ?? 'auto') === 'auto' && typeof matchMedia === 'function') {
      for (const query of PREFERENCE_QUERIES) {
        listen(matchMedia(query), 'change', () => void this.enqueue(() => this.chooseTier()));
      }
    }
  }

  private emit<K extends keyof EngineEvents>(event: K, value: EngineEvents[K]): void {
    const set = this.listeners.get(event);
    if (event === 'error' && !set?.size) {
      this.unheardErrors.push(value as Error);
      console.warn(value);
      return;
    }
    set?.forEach((listener) => (listener as Listener<K>)(value));
  }
}
