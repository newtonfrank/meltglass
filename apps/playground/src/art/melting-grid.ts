import { Vector2 } from 'three/webgpu';
import { dot, exp, mix, uniform, vec2 } from 'three/tsl';
import { gridField, registerShape, roundedBoxField, smoothUnionField } from 'meltglass/tsl';

/** Every input the endless tile field reads. Change a value, then call `engine.invalidate()`. */
export const tiles = {
  /** Where tiles under the pointer are. */
  near: uniform(new Vector2()),
  /** Where tiles far from the pointer are. It trails `near`, which is what makes the sheet feel soft. */
  far: uniform(new Vector2()),
  pointer: uniform(new Vector2(-9999, -9999)),
  pitch: uniform(new Vector2(240, 240)),
  halfSize: uniform(new Vector2(104, 104)),
  radius: uniform(44),
  melt: uniform(4),
  /** Pointer presence, 0 to 1. */
  presence: uniform(0),
};

registerShape('melting-grid', (p, half) => {
  const pixel = p.add(half).toVar();
  const away = pixel.sub(tiles.pointer).toVar();
  const distance = dot(away, away).toVar();
  const reach = exp(distance.div(-2 * 250 ** 2));
  const close = exp(distance.div(-2 * 90 ** 2)).mul(tiles.presence).toVar();
  const field = gridField(pixel.sub(mix(tiles.far, tiles.near, reach)), {
    pitch: tiles.pitch,
    halfSize: tiles.halfSize.add(close.mul(5)),
    radius: tiles.radius,
    melt: tiles.melt.add(close.mul(34)),
  });
  const drop = roundedBoxField(away, vec2(tiles.presence.mul(26)), tiles.presence.mul(26));
  return smoothUnionField(field, drop, tiles.presence.mul(46));
});
