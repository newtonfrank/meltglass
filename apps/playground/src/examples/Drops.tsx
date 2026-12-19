import { GlassPanel } from '@meltglass/react';
import { useSpringDrag } from '../ui/follow.js';
import { Stage } from '../ui/Stage.js';

const glass = { group: 'drops', melt: 78, interactive: true, droplet: 24 } as const;

/** Shrinks with the stage, but never below a comfortable touch target. */
const fluid = (size: number) => `clamp(48px, ${(size / 10).toFixed(1)}cqw, ${size}px)`;

function Drop({ name, size, x, y }: { name: string; size: [number, number]; x: number; y: number }) {
  const { style, ...drag } = useSpringDrag<HTMLElement>({ x, y });
  return (
    <GlassPanel
      as="button" type="button" className="drop" aria-label={`${name} drop. Drag it, or use the arrow keys.`}
      preset="clear" shape={{ type: 'pill' }} {...glass} {...drag}
      style={{ ...style, width: fluid(size[0]), height: fluid(size[1]) }}
    />
  );
}

export function Drops() {
  return (
    <Stage seed={2.4}>
      <Drop name="Large" size={[190, 190]} x={20} y={34} />
      <Drop name="Long" size={[260, 104]} x={31} y={20} />
      <Drop name="Medium" size={[138, 138]} x={50} y={40} />
      <Drop name="Small" size={[84, 84]} x={64} y={66} />
    </Stage>
  );
}
