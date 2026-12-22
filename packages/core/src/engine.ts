import { supportsHtmlBackdrop } from './backdrop/html-support.js';
import { PREFERENCE_QUERIES, detectTier, nextTierDown, prefersPlainSurfaces, prefersReducedMotion } from './detect.js';
import { Scheduler, SurfaceTracker } from './dom/index.js';
import { applyCssGlass, showCssBackdrop } from './fallback/css.js';
import { Governor } from './gpu/governor.js';
import type { GpuStage, StageGroup } from './gpu/stage.js';
import { defaultPreset, resolveOptics } from './presets.js';
import { Spring } from './spring.js';
import type {
  Backdrop, EngineEvents, EngineOptions, GlassSurface, SurfaceOptions, Tier,
} from './types.js';

type Listener<K extends keyof EngineEvents> = (value: EngineEvents[K]) => void;

/** Called before each frame with seconds since the last one. Return true to keep frames coming. */
export type FrameCallback = (dt: number, now: number) => boolean | void;

/** Pointer response of one merge group, eased over time. */
interface Response {
  lightX: Spring;
  lightY: Spring;
  energy: Spring;
  dropX: Spring;
  dropY: Spring;
  dropRadius: Spring;
  ripple: { x: number; y: number; age: number; strength: number };
}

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
const LIFT_HEIGHT = 46;
const NEAR = 150;
const RIPPLE_SECONDS = 1.5;

const createResponse = (): Response => ({
  lightX: new Spring(REST_LIGHT.x, { stiffness: 90, damping: 17 }),
  lightY: new Spring(REST_LIGHT.y, { stiffness: 90, damping: 17 }),
  energy: new Spring(0, { stiffness: 130, damping: 20 }),
  dropX: new Spring(0, { stiffness: 420, damping: 34 }),
  dropY: new Spring(0, { stiffness: 420, damping: 34 }),
  dropRadius: new Spring(0, { stiffness: 200, damping: 20 }),
  ripple: { x: 0, y: 0, age: RIPPLE_SECONDS, strength: 0 },
});

type PendingGroup = StageGroup & { members: StageGroup['members'][number][]; interactive: number; dropletRadius: number };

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
  private readonly responses = new Map<string, Response>();
  private readonly frameCallbacks = new Set<FrameCallback>();
  private governor: Governor;
  private backdrop: Backdrop;
  private restoreBackdrop: (() => void) | undefined;
  /** Viewport coordinates, converted once per frame so pointer events never force layout. */
  private pointer: { x: number; y: number } | undefined;
  private press: { x: number; y: number } | undefined;
  private lastFrame = 0;
  private dt = 0;
  private work: Promise<void> = Promise.resolve();
  private nextId = 0;
  private lostCount = 0;
  private lastStats = 0;
  private isDisposed = false;

  private constructor(private readonly options: EngineOptions) {
    const { container } = options;
    this.backdrop = options.backdrop;
    this.governor = this.createGovernor('webgpu');
    this.scheduler = new Scheduler({ read: (now) => this.beginFrame(now), write: (now) => this.draw(now) });
    this.scheduler.pause('switching');
    this.tracker = new SurfaceTracker(container, () => this.scheduler.invalidate());
    this.prepareContainer(container);
    this.watchEnvironment(container);
  }

  /** Resolves once the first tier is running. A missing or broken GPU gives the CSS tier, not a rejection. */
  static async create(options: EngineOptions): Promise<LiquidGlassEngine> {
    const engine = new LiquidGlassEngine(options);
    const { signal } = options;
    if (signal) {
      const abort = () => engine.dispose();
      signal.addEventListener('abort', abort, { once: true });
      engine.cleanups.push(() => signal.removeEventListener('abort', abort));
      if (signal.aborted) engine.dispose();
    }
    await engine.enqueue(() => engine.chooseTier());
    return engine;
  }

  get tier(): Tier { return this.currentTier; }
  get disposed(): boolean { return this.isDisposed; }

  add(element: HTMLElement, options: SurfaceOptions = {}): GlassSurface {
    if (!this.isDisposed && !this.surfaces.has(element)) {
      this.surfaces.set(element, { id: this.nextId++, element, options: {}, restoreCss: undefined });
      this.sortSurfaces();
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
        const { stage } = this;
        await stage.setBackdrop(backdrop, () => this.scheduler.invalidate());
        if (!this.isDisposed) this.scheduler.setContinuous(stage.continuous);
      } catch (error) {
        if (this.isDisposed) return;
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

  /** Like `invalidate`, and also redraws a scene backdrop created with `animated: false`. */
  invalidateBackdrop(): void {
    this.stage?.invalidateBackdrop();
    this.scheduler.invalidate();
  }

  /** Runs in step with the engine, in every tier, and pauses when the stage is hidden or offscreen. */
  onFrame(callback: FrameCallback): () => void {
    this.frameCallbacks.add(callback);
    this.scheduler.invalidate();
    return () => { this.frameCallbacks.delete(callback); };
  }

  /** Places the pointer by hand, in container coordinates, for keyboard or scripted control. Null clears it. */
  setPointer(point: { x: number; y: number } | null): void {
    const { origin } = this.tracker;
    this.pointer = point ? { x: point.x + origin.x, y: point.y + origin.y } : undefined;
    this.scheduler.invalidate();
  }

  dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.scheduler.dispose();
    this.tracker.dispose();
    this.leaveTier();
    this.surfaces.clear();
    this.listeners.clear();
    this.frameCallbacks.clear();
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
      stage = await GpuStage.create(this.options.container, tier, () => this.recover(tier));
      if (this.isDisposed) return stage.dispose();
      this.stage = stage;
      await stage.setBackdrop(this.backdrop, () => this.scheduler.invalidate()).catch((error: unknown) => {
        throw new BackdropError(toError(error).message, { cause: error });
      });
      if (this.isDisposed) return;
      this.governor = this.createGovernor(tier);
      this.setTier(tier);
      this.scheduler.setContinuous(stage.continuous);
      this.scheduler.resume('switching');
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
    this.scheduler.setContinuous(false);
    this.scheduler.resume('switching');
  }

  private leaveTier(): void {
    if (!this.isDisposed) this.scheduler.pause('switching');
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
  private recover(tier: Tier): void {
    this.lostCount++;
    this.scheduler.pause('switching');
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

  /** Later elements paint over earlier ones, as in the page itself, whatever order they were added in. */
  private sortSurfaces(): void {
    const ordered = [...this.surfaces].sort(([a], [b]) =>
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1));
    this.surfaces.clear();
    for (const [element, surface] of ordered) this.surfaces.set(element, surface);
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
    const auto = (this.options.tier ?? 'auto') === 'auto';
    surface.restoreCss = applyCssGlass(surface.element, surface.options, auto && prefersPlainSurfaces());
  }

  private beginFrame(now: number): boolean {
    // The first frame after a rest has no meaningful delta; assume one 60 Hz frame.
    const elapsed = (now - this.lastFrame) / 1000;
    this.dt = elapsed > 0 && elapsed < 0.1 ? elapsed : 1 / 60;
    this.lastFrame = now;
    for (const callback of [...this.frameCallbacks]) if (callback(this.dt, now) === true) this.scheduler.invalidate();
    return this.tracker.read();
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
      this.scheduler.setContinuous(stage.continuous);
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
    const groups = new Map<string, PendingGroup>();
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
        pointer: { x: 0, y: 0, lift: 0, droplet: { x: 0, y: 0, radius: 0 }, ripple: { x: 0, y: 0, age: RIPPLE_SECONDS, strength: 0 } },
        interactive: Number(options.interactive ?? 0),
        dropletRadius: options.group === undefined ? 0 : (options.droplet ?? 0),
        ...(shape.type === 'custom' && { customShape: shape.id }),
      });
    }
    for (const key of this.responses.keys()) if (!groups.has(key)) this.responses.delete(key);
    for (const group of groups.values()) this.respond(group);
    this.press = undefined;
    return [...groups.values()];
  }

  /** Eases light, swelling, ripple and droplet toward where the pointer is now. */
  private respond(group: PendingGroup): void {
    const state = this.responses.get(group.key) ?? createResponse();
    this.responses.set(group.key, state);
    const { origin } = this.tracker;
    const { dt } = this;
    const at = this.pointer && { x: this.pointer.x - origin.x, y: this.pointer.y - origin.y };

    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const { rect } of group.members) {
      left = Math.min(left, rect.x);
      top = Math.min(top, rect.y);
      right = Math.max(right, rect.x + rect.width);
      bottom = Math.max(bottom, rect.y + rect.height);
    }
    const gapTo = (p: { x: number; y: number }) =>
      Math.hypot(Math.max(left - p.x, 0, p.x - right), Math.max(top - p.y, 0, p.y - bottom));
    const nearness = at ? Math.max(0, 1 - gapTo(at) / NEAR) : 0;

    const dx = at ? at.x - (left + right) / 2 : 0;
    const dy = at ? at.y - (top + bottom) / 2 : 0;
    const distance = Math.hypot(dx, dy);
    state.lightX.target = distance > 1 ? dx / distance : REST_LIGHT.x;
    state.lightY.target = distance > 1 ? dy / distance : REST_LIGHT.y;
    state.energy.target = nearness * group.interactive;

    const { container } = this.options;
    const overStage = !!at && at.x >= 0 && at.y >= 0 && at.x <= container.clientWidth && at.y <= container.clientHeight;
    state.dropRadius.target = overStage ? group.dropletRadius : 0;
    if (at) {
      // A new drop starts where the pointer is instead of flying in from the corner.
      if (state.dropRadius.value < 0.5) {
        state.dropX.snap(at.x);
        state.dropY.snap(at.y);
      }
      state.dropX.target = at.x;
      state.dropY.target = at.y;
    }
    if (this.press && group.interactive > 0) {
      const p = { x: this.press.x - origin.x, y: this.press.y - origin.y };
      if (gapTo(p) === 0) state.ripple = { ...p, age: 0, strength: group.interactive * 1.5 };
    }

    let moving = false;
    for (const key of ['lightX', 'lightY', 'energy'] as const) moving = state[key].step(dt) || moving;
    for (const key of ['dropX', 'dropY', 'dropRadius'] as const) moving = state[key].step(dt, 0.02) || moving;
    if (state.ripple.age < RIPPLE_SECONDS) {
      state.ripple.age += dt;
      moving = true;
    } else {
      state.ripple.strength = 0;
    }
    if (moving) this.scheduler.invalidate();

    const energy = Math.max(0, state.energy.value);
    group.light = { x: state.lightX.value, y: state.lightY.value };
    group.optics = { ...group.optics, glint: group.optics.glint * (1 + energy * 0.6) };
    group.pointer = {
      x: at?.x ?? state.dropX.value,
      y: at?.y ?? state.dropY.value,
      lift: energy * LIFT_HEIGHT,
      droplet: { x: state.dropX.value, y: state.dropY.value, radius: Math.max(0, state.dropRadius.value) },
      ripple: state.ripple,
    };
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
    const follow = (event: Event) => {
      if (this.currentTier === 'css' || prefersReducedMotion()) return false;
      const { clientX, clientY } = event as PointerEvent;
      this.pointer = { x: clientX, y: clientY };
      this.scheduler.invalidate();
      return true;
    };
    listen(window, 'pointermove', follow);
    listen(window, 'pointerdown', (event) => { if (follow(event)) this.press = this.pointer; });
    listen(document.documentElement, 'pointerleave', () => {
      this.pointer = undefined;
      this.scheduler.invalidate();
    });
    const syncVisibility = () => (document.hidden ? this.scheduler.pause('hidden') : this.scheduler.resume('hidden'));
    listen(document, 'visibilitychange', syncVisibility);
    syncVisibility();
    if (typeof IntersectionObserver === 'function') {
      // Jumping down a page can report "away" and "back" together, oldest first, so only the newest counts.
      const observer = new IntersectionObserver((entries) => {
        if (entries.at(-1)?.isIntersecting) this.scheduler.resume('offscreen');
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
