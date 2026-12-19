import type { Node } from 'three/webgpu';
import type { FieldNode } from './field.js';

/**
 * Builds a field for one element. `p` is relative to the element's centre, in CSS pixels, y down.
 * Return distance in x and the outward gradient in yz.
 */
export type ShapeField = (p: Node<'vec2'>, halfSize: Node<'vec2'>) => FieldNode;

const registry = new Map<string, ShapeField>();

export function registerShape(id: string, field: ShapeField): () => void {
  registry.set(id, field);
  return () => {
    if (registry.get(id) === field) registry.delete(id);
  };
}

export const getShape = (id: string): ShapeField | undefined => registry.get(id);
