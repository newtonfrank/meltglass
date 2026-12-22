import type { Node, WebGPURenderer } from 'three/webgpu';

export interface SourceContext {
  renderer: WebGPURenderer;
  canvas: HTMLCanvasElement;
  /** Asks for another frame. */
  invalidate(): void;
}

/** Something the glass can bend. Either draws itself or supplies a colour per stage pixel. */
export interface BackdropSource {
  /** True while every frame may differ, as with a playing video. Read again after each draw. */
  readonly continuous: boolean;
  /** Linear colour at a position in CSS pixels. Absent when the source renders itself. */
  color?(position: Node<'vec2'>): Node<'vec3'>;
  render?(renderer: WebGPURenderer): void;
  beforeFrame?(): void;
  resize(width: number, height: number, pixelRatio: number): void;
  dispose(): void;
}
