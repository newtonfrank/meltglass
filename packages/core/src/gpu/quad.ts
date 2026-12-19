import { DoubleSide, Mesh, NodeMaterial, PlaneGeometry, Vector4 } from 'three/webgpu';
import type { Node, UniformNode, Vector2 } from 'three/webgpu';
import { mix, positionGeometry, uniform, varying, vec4 } from 'three/tsl';

const geometry = /*@__PURE__*/ new PlaneGeometry(2, 2);

export interface StageQuad {
  mesh: Mesh;
  material: NodeMaterial;
  /** CSS pixels, y down. Computed here because built-in quad UVs flip between backends. */
  position: Node<'vec2'>;
  /** min x, min y, max x, max y in CSS pixels. */
  bounds: Vector4;
}

export function createStageQuad(stage: UniformNode<'vec2', Vector2>): StageQuad {
  const bounds = new Vector4();
  const boundsNode = uniform(bounds);
  const corner = positionGeometry.xy.mul(0.5).add(0.5);
  const pixel = mix(boundsNode.xy, boundsNode.zw, corner);
  const unit = pixel.div(stage);
  const material = new NodeMaterial();
  material.vertexNode = vec4(unit.x.mul(2).sub(1), unit.y.mul(2).oneMinus(), 0, 1);
  material.depthTest = false;
  material.depthWrite = false;
  material.side = DoubleSide;
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, material, position: varying(pixel), bounds };
}
