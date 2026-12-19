export interface TrackedRect {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  visible: boolean;
}

interface Surface {
  rect: TrackedRect | undefined;
  styleDirty: boolean;
  intersecting: boolean | undefined;
}

function cornerRadius(value: string, smallerSide: number): number {
  // The scalar radius uses the first component of an elliptical CSS corner.
  const component = value.trim().split(/\s+/)[0] ?? '';
  const amount = Number.parseFloat(component);
  if (!Number.isFinite(amount)) return 0;
  const radius = component.endsWith('%') ? amount / 100 * smallerSide : amount;
  return Math.max(0, Math.min(radius, smallerSide / 2));
}

function sameRect(a: TrackedRect | undefined, b: TrackedRect): boolean {
  return a !== undefined && a.x === b.x && a.y === b.y &&
    a.width === b.width && a.height === b.height &&
    a.radius === b.radius && a.visible === b.visible;
}

export class SurfaceTracker {
  private readonly doc: Document;
  private readonly view: (Window & typeof globalThis) | null;
  private readonly surfaces = new Map<HTMLElement, Surface>();
  private readonly resizeObserver: ResizeObserver | undefined;
  private readonly intersectionObserver: IntersectionObserver | undefined;
  private ratioQuery: MediaQueryList | undefined;
  private disposed = false;
  /** Viewport position of the container at the last read. */
  readonly origin = { x: 0, y: 0 };

  constructor(private readonly container: HTMLElement, private readonly onInvalidate: () => void) {
    this.doc = container.ownerDocument;
    this.view = this.doc.defaultView;

    if (this.view?.ResizeObserver) {
      this.resizeObserver = new this.view.ResizeObserver(this.invalidate);
      this.resizeObserver.observe(container);
    }
    if (this.view?.IntersectionObserver) {
      this.intersectionObserver = new this.view.IntersectionObserver(entries => {
        if (this.disposed) return;
        for (const entry of entries) {
          const surface = this.surfaces.get(entry.target as HTMLElement);
          if (surface) surface.intersecting = entry.isIntersecting;
        }
        this.invalidate();
      });
    }

    this.doc.addEventListener('scroll', this.invalidate, { capture: true, passive: true });
    this.doc.addEventListener('transitionrun', this.invalidate, true);
    this.doc.addEventListener('animationstart', this.invalidate, true);
    this.view?.addEventListener('resize', this.invalidate);
    this.armRatioQuery();
  }

  add(element: HTMLElement): void {
    if (this.disposed || this.surfaces.has(element)) return;
    this.surfaces.set(element, { rect: undefined, styleDirty: true, intersecting: undefined });
    if (element !== this.container) this.resizeObserver?.observe(element);
    this.intersectionObserver?.observe(element);
    this.invalidate();
  }

  remove(element: HTMLElement): void {
    if (this.disposed || !this.surfaces.delete(element)) return;
    if (element !== this.container) this.resizeObserver?.unobserve(element);
    this.intersectionObserver?.unobserve(element);
    this.invalidate();
  }

  get(element: HTMLElement): Readonly<TrackedRect> | undefined {
    return this.surfaces.get(element)?.rect;
  }

  read(): boolean {
    if (this.disposed) return false;
    const containerRect = this.container.getBoundingClientRect();
    this.origin.x = containerRect.x;
    this.origin.y = containerRect.y;
    const viewportWidth = this.view?.innerWidth ?? 0;
    const viewportHeight = this.view?.innerHeight ?? 0;
    let changed = false;

    for (const [element, surface] of this.surfaces) {
      // Rotated and skewed elements are represented by their axis-aligned bounding box.
      const rect = element === this.container ? containerRect : element.getBoundingClientRect();
      const previous = surface.rect;
      let radius = previous?.radius ?? 0;
      if (surface.styleDirty || previous?.width !== rect.width || previous.height !== rect.height) {
        const value = this.view?.getComputedStyle(element).borderTopLeftRadius ?? '';
        radius = cornerRadius(value, Math.min(rect.width, rect.height));
        surface.styleDirty = false;
      }
      const next: TrackedRect = {
        x: rect.x - containerRect.x,
        y: rect.y - containerRect.y,
        width: rect.width,
        height: rect.height,
        radius,
        visible: surface.intersecting !== false && rect.width > 0 && rect.height > 0 &&
          rect.right > 0 && rect.bottom > 0 && rect.left < viewportWidth && rect.top < viewportHeight,
      };
      if (!sameRect(previous, next)) {
        surface.rect = next;
        changed = true;
      }
    }
    return changed;
  }

  markStyleDirty(element: HTMLElement): void {
    if (this.disposed) return;
    const surface = this.surfaces.get(element);
    if (!surface) return;
    surface.styleDirty = true;
    this.invalidate();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.doc.removeEventListener('scroll', this.invalidate, true);
    this.doc.removeEventListener('transitionrun', this.invalidate, true);
    this.doc.removeEventListener('animationstart', this.invalidate, true);
    this.view?.removeEventListener('resize', this.invalidate);
    this.ratioQuery?.removeEventListener('change', this.onRatioChange);
    this.ratioQuery = undefined;
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.surfaces.clear();
  }

  private readonly invalidate = (): void => {
    if (!this.disposed) this.onInvalidate();
  };

  private readonly onRatioChange = (): void => {
    if (this.disposed) return;
    this.armRatioQuery();
    this.invalidate();
  };

  private armRatioQuery(): void {
    this.ratioQuery?.removeEventListener('change', this.onRatioChange);
    this.ratioQuery = this.view?.matchMedia?.(`(resolution: ${this.view.devicePixelRatio}dppx)`);
    this.ratioQuery?.addEventListener('change', this.onRatioChange);
  }
}
