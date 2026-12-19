// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SurfaceTracker } from '../../src/dom';

class ResizeObserverStub {
  static instances: ResizeObserverStub[] = [];
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();

  constructor(private callback: () => void) {
    ResizeObserverStub.instances.push(this);
  }

  emit(): void {
    this.callback();
  }
}

class IntersectionObserverStub {
  static instances: IntersectionObserverStub[] = [];
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();

  constructor(private callback: (entries: Pick<IntersectionObserverEntry, 'target' | 'isIntersecting'>[]) => void) {
    IntersectionObserverStub.instances.push(this);
  }

  emit(target: Element, isIntersecting: boolean): void {
    this.callback([{ target, isIntersecting }]);
  }
}

function box(x: number, y: number, width: number, height: number): DOMRect {
  return new DOMRect(x, y, width, height);
}

function setup() {
  const container = document.createElement('div');
  const element = document.createElement('div');
  container.append(element);
  document.body.append(container);
  const containerRect = vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(box(30, 40, 400, 300));
  const elementRect = vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(box(50, 70, 100, 60));
  const onInvalidate = vi.fn();
  return { container, element, containerRect, elementRect, onInvalidate };
}

const trackers: SurfaceTracker[] = [];

function track(container: HTMLElement, onInvalidate: () => void): SurfaceTracker {
  const tracker = new SurfaceTracker(container, onInvalidate);
  trackers.push(tracker);
  return tracker;
}

function resizeObserver(): ResizeObserverStub {
  const observer = ResizeObserverStub.instances[0];
  if (!observer) throw new Error('Missing ResizeObserver');
  return observer;
}

function intersectionObserver(): IntersectionObserverStub {
  const observer = IntersectionObserverStub.instances[0];
  if (!observer) throw new Error('Missing IntersectionObserver');
  return observer;
}

beforeEach(() => {
  ResizeObserverStub.instances = [];
  IntersectionObserverStub.instances = [];
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  vi.stubGlobal('IntersectionObserver', IntersectionObserverStub);
});

afterEach(() => {
  for (const tracker of trackers.splice(0)) tracker.dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('SurfaceTracker', () => {
  it('measures the container once before every element, reporting relative bounding boxes without DOM writes', () => {
    const { container, element, containerRect, elementRect, onInvalidate } = setup();
    const second = document.createElement('div');
    container.append(second);
    const secondRect = vi.spyOn(second, 'getBoundingClientRect').mockReturnValue(box(80, 90, 50, 40));
    element.style.borderTopLeftRadius = '10px';
    element.style.transform = 'rotate(20deg)';
    const tracker = track(container, onInvalidate);
    tracker.add(element);
    tracker.add(second);
    expect(elementRect).not.toHaveBeenCalled();
    expect(tracker.get(element)).toBeUndefined();
    const before = container.outerHTML;
    expect(tracker.read()).toBe(true);
    expect(containerRect).toHaveBeenCalledTimes(1);
    expect(elementRect).toHaveBeenCalledTimes(1);
    expect(secondRect).toHaveBeenCalledTimes(1);
    const containerOrder = containerRect.mock.invocationCallOrder[0] ?? Infinity;
    expect(containerOrder).toBeLessThan(elementRect.mock.invocationCallOrder[0] ?? 0);
    expect(containerOrder).toBeLessThan(secondRect.mock.invocationCallOrder[0] ?? 0);
    expect(tracker.get(element)).toEqual({ x: 20, y: 30, width: 100, height: 60, radius: 10, visible: true });
    expect(tracker.get(second)).toEqual({ x: 50, y: 50, width: 50, height: 40, radius: 0, visible: true });
    expect(container.outerHTML).toBe(before);
    expect(tracker.read()).toBe(false);
    containerRect.mockReturnValue(box(35, 45, 400, 300));
    expect(tracker.read()).toBe(true);
    expect(tracker.get(element)).toMatchObject({ x: 15, y: 25 });
  });

  it('caches computed radius until size changes or style is marked dirty', () => {
    const { container, element, elementRect, onInvalidate } = setup();
    const style = vi.spyOn(window, 'getComputedStyle');
    element.style.borderTopLeftRadius = '25%';
    const tracker = track(container, onInvalidate);
    tracker.add(element);
    expect(style).not.toHaveBeenCalled();
    tracker.read();
    expect(style).toHaveBeenCalledTimes(1);
    expect(tracker.get(element)?.radius).toBe(15);
    elementRect.mockReturnValue(box(60, 70, 100, 60));
    expect(tracker.read()).toBe(true);
    expect(style).toHaveBeenCalledTimes(1);
    elementRect.mockReturnValue(box(60, 70, 80, 40));
    expect(tracker.read()).toBe(true);
    expect(style).toHaveBeenCalledTimes(2);
    expect(tracker.get(element)?.radius).toBe(10);
    element.style.borderTopLeftRadius = '100px';
    expect(tracker.read()).toBe(false);
    expect(style).toHaveBeenCalledTimes(2);
    onInvalidate.mockClear();
    tracker.markStyleDirty(element);
    expect(onInvalidate).toHaveBeenCalledOnce();
    expect(tracker.read()).toBe(true);
    expect(style).toHaveBeenCalledTimes(3);
    expect(tracker.get(element)?.radius).toBe(20);
    expect(tracker.read()).toBe(false);
    expect(style).toHaveBeenCalledTimes(3);
    elementRect.mockReturnValue(box(60, 70, 80, 0));
    expect(tracker.read()).toBe(true);
    expect(tracker.get(element)).toMatchObject({ radius: 0, visible: false });
  });

  it('does not observe or invalidate twice, and ignores removal or style dirtiness of unknown elements', () => {
    const { container, element, onInvalidate } = setup();
    const tracker = track(container, onInvalidate);
    const resize = resizeObserver();
    const intersection = intersectionObserver();
    expect(resize.observe).toHaveBeenCalledWith(container);
    tracker.add(element);
    expect(resize.observe).toHaveBeenCalledWith(element);
    expect(intersection.observe).toHaveBeenCalledWith(element);
    onInvalidate.mockClear();
    resize.observe.mockClear();
    intersection.observe.mockClear();
    tracker.add(element);
    tracker.remove(document.createElement('div'));
    tracker.markStyleDirty(document.createElement('div'));
    expect(resize.observe).not.toHaveBeenCalled();
    expect(intersection.observe).not.toHaveBeenCalled();
    expect(resize.unobserve).not.toHaveBeenCalled();
    expect(intersection.unobserve).not.toHaveBeenCalled();
    expect(onInvalidate).not.toHaveBeenCalled();
    tracker.read();
    tracker.remove(element);
    expect(tracker.get(element)).toBeUndefined();
    expect(resize.unobserve).toHaveBeenCalledWith(element);
    expect(intersection.unobserve).toHaveBeenCalledWith(element);
    expect(onInvalidate).toHaveBeenCalledOnce();
    tracker.remove(element);
    expect(onInvalidate).toHaveBeenCalledOnce();
  });

  it('invalidates on observer callbacks and tracks offscreen elements returning with new rects', () => {
    const { container, element, elementRect, onInvalidate } = setup();
    const tracker = track(container, onInvalidate);
    tracker.add(element);
    tracker.read();
    onInvalidate.mockClear();
    resizeObserver().emit();
    expect(onInvalidate).toHaveBeenCalledOnce();
    intersectionObserver().emit(element, false);
    expect(onInvalidate).toHaveBeenCalledTimes(2);
    elementRect.mockReturnValue(box(2000, 75, 120, 80));
    expect(tracker.read()).toBe(true);
    expect(tracker.get(element)).toMatchObject({ visible: false, x: 1970, width: 120 });
    elementRect.mockReturnValue(box(60, 75, 120, 80));
    intersectionObserver().emit(element, true);
    expect(onInvalidate).toHaveBeenCalledTimes(3);
    expect(tracker.read()).toBe(true);
    expect(tracker.get(element)).toMatchObject({ visible: true, x: 30, y: 35, width: 120, height: 80 });
    expect(tracker.read()).toBe(false);
  });

  it('measures and detects viewport visibility without either observer', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    vi.stubGlobal('IntersectionObserver', undefined);
    const { container, element, elementRect, onInvalidate } = setup();
    const tracker = track(container, onInvalidate);
    tracker.add(element);
    expect(tracker.read()).toBe(true);
    expect(tracker.get(element)?.visible).toBe(true);
    elementRect.mockReturnValue(box(-100, 70, 100, 60));
    expect(tracker.read()).toBe(true);
    expect(tracker.get(element)?.visible).toBe(false);
    elementRect.mockReturnValue(box(-99, 70, 100, 60));
    expect(tracker.read()).toBe(true);
    expect(tracker.get(element)).toMatchObject({ visible: true, x: -129 });
  });

  it('invalidates for capture-phase passive scroll, window resize and document animation events', () => {
    const { container, element, onInvalidate } = setup();
    const addListener = vi.spyOn(document, 'addEventListener');
    track(container, onInvalidate);
    expect(addListener).toHaveBeenCalledWith('scroll', expect.any(Function), { capture: true, passive: true });
    element.dispatchEvent(new Event('scroll', { bubbles: false }));
    window.dispatchEvent(new Event('resize'));
    element.dispatchEvent(new Event('transitionrun', { bubbles: true }));
    element.dispatchEvent(new Event('animationstart', { bubbles: true }));
    expect(onInvalidate).toHaveBeenCalledTimes(4);
  });

  it('re-arms the pixel ratio media query and unregisters the previous listener each time', () => {
    const { container, onInvalidate } = setup();
    const original = window.matchMedia.bind(window);
    const queries: MediaQueryList[] = [];
    const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation(query => {
      const media = original(query);
      queries.push(media);
      return media;
    });
    vi.stubGlobal('devicePixelRatio', 1);
    const tracker = track(container, onInvalidate);
    expect(matchMedia).toHaveBeenLastCalledWith('(resolution: 1dppx)');
    const first = queries[0];
    if (!first) throw new Error('Missing media query');
    vi.stubGlobal('devicePixelRatio', 2);
    first.dispatchEvent(new Event('change'));
    expect(onInvalidate).toHaveBeenCalledOnce();
    expect(matchMedia).toHaveBeenLastCalledWith('(resolution: 2dppx)');
    first.dispatchEvent(new Event('change'));
    expect(onInvalidate).toHaveBeenCalledOnce();
    const second = queries[1];
    if (!second) throw new Error('Missing re-armed media query');
    vi.stubGlobal('devicePixelRatio', 1.5);
    second.dispatchEvent(new Event('change'));
    expect(onInvalidate).toHaveBeenCalledTimes(2);
    expect(matchMedia).toHaveBeenLastCalledWith('(resolution: 1.5dppx)');
    const third = queries[2];
    if (!third) throw new Error('Missing second re-armed media query');
    tracker.dispose();
    third.dispatchEvent(new Event('change'));
    expect(onInvalidate).toHaveBeenCalledTimes(2);
    expect(matchMedia).toHaveBeenCalledTimes(3);
  });

  it('disconnects observers, removes listeners, clears tracked rects and ignores calls after disposal', () => {
    const { container, element, containerRect, onInvalidate } = setup();
    const tracker = track(container, onInvalidate);
    tracker.add(element);
    tracker.read();
    const resize = resizeObserver();
    const intersection = intersectionObserver();
    tracker.dispose();
    expect(resize.disconnect).toHaveBeenCalledOnce();
    expect(intersection.disconnect).toHaveBeenCalledOnce();
    onInvalidate.mockClear();
    containerRect.mockClear();
    resize.observe.mockClear();
    intersection.observe.mockClear();
    element.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('resize'));
    element.dispatchEvent(new Event('transitionrun', { bubbles: true }));
    element.dispatchEvent(new Event('animationstart', { bubbles: true }));
    resize.emit();
    intersection.emit(element, true);
    tracker.add(element);
    tracker.remove(element);
    tracker.markStyleDirty(element);
    expect(tracker.read()).toBe(false);
    expect(tracker.get(element)).toBeUndefined();
    tracker.dispose();
    expect(onInvalidate).not.toHaveBeenCalled();
    expect(containerRect).not.toHaveBeenCalled();
    expect(resize.observe).not.toHaveBeenCalled();
    expect(intersection.observe).not.toHaveBeenCalled();
    expect(resize.disconnect).toHaveBeenCalledOnce();
    expect(intersection.disconnect).toHaveBeenCalledOnce();
  });
});
