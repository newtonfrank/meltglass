import { useRef } from 'react';
import { GlassPanel, useGlassFrame, useLiquidGlass } from '@meltglass/react';
import { Spring } from 'meltglass';
import { Icon, type IconName } from '../ui/Icon.js';
import { useReducedMotion } from '../ui/motion.js';
import { Stage } from '../ui/Stage.js';

const apps: { name: string; icon: IconName }[] = [
  { name: 'Home', icon: 'home' }, { name: 'Search', icon: 'search' }, { name: 'Photos', icon: 'photo' },
  { name: 'Music', icon: 'music' }, { name: 'Night mode', icon: 'moon' }, { name: 'Add', icon: 'plus' },
];
const REACH = 150;

function Icons() {
  const { engine } = useLiquidGlass();
  const still = useReducedMotion();
  const buttons = useRef<(HTMLElement | null)[]>([]);
  const pointer = useRef<number | null>(null);
  const springs = useRef(apps.map(() => new Spring(1, { stiffness: 320, damping: 22 })));

  useGlassFrame((dt) => {
    // Measure every button first, then write, so the browser lays out once per frame.
    const centres = buttons.current.map((button) => {
      const box = button?.getBoundingClientRect();
      return box ? box.x + box.width / 2 : 0;
    });
    let moving = false;
    springs.current.forEach((spring, i) => {
      const distance = pointer.current === null ? Infinity : pointer.current - (centres[i] ?? 0);
      spring.target = still ? 1 : 1 + 0.62 * Math.exp(-(distance ** 2) / (2 * (REACH / 2) ** 2));
      moving = spring.step(dt) || moving;
      buttons.current[i]?.style.setProperty('--grow', spring.value.toFixed(4));
    });
    return moving;
  });

  const follow = (x: number | null) => { pointer.current = x; engine?.invalidate(); };
  return (
    <div className="dock" role="toolbar" aria-label="Dock" onPointerMove={(e) => follow(e.clientX)} onPointerLeave={() => follow(null)}>
      {apps.map(({ name, icon }, i) => (
        <GlassPanel
          key={name} as="button" type="button" aria-label={name} ref={(node) => { buttons.current[i] = node; }}
          preset="frosted" shape={{ type: 'circle' }} group="dock" melt={30} interactive
          optics={{ roughness: 5, scrim: 0.24 }}
        >
          <Icon name={icon} />
        </GlassPanel>
      ))}
    </div>
  );
}

export const Dock = () => <Stage seed={7.1}><Icons /></Stage>;
