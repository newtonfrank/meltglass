import { useMemo, useState } from 'react';
import type { PointerEvent } from 'react';
import { GlassPanel } from '@meltglass/react';
import { bezelHeight, refractOffset } from 'meltglass';
import { Stage } from './Stage.js';

const WIDTH = 640, FLOOR = 300, EDGE = 80, HALF = 240, BEZEL = 120, PROFILE = 2.2;

/** Follows one vertical ray down to the glass, through it, and to the backdrop, with the shader's own maths. */
function trace(x: number, ior: number, thickness: number) {
  const fromEdge = Math.min(x - EDGE, EDGE + HALF * 2 - x);
  if (fromEdge <= 0) return { top: FLOOR, land: x };
  const { h, dh } = bezelHeight(-fromEdge, BEZEL, PROFILE);
  const outward = x < EDGE + HALF ? -1 : 1;
  const slope = (dh * thickness) / BEZEL;
  return { top: FLOOR - h * thickness, land: x + refractOffset(outward * slope, 0, h * thickness, ior).x };
}

export function Bench() {
  const [ior, setIor] = useState(1.5);
  const [thickness, setThickness] = useState(130);
  const [ray, setRay] = useState(118);

  const outline = useMemo(() => {
    const points = Array.from({ length: 161 }, (_, i) => EDGE + (i / 160) * HALF * 2).map((x) => `${x.toFixed(1)} ${trace(x, ior, thickness).top.toFixed(1)}`);
    return `M${EDGE} ${FLOOR}L${points.join('L')}L${EDGE + HALF * 2} ${FLOOR}Z`;
  }, [ior, thickness]);
  const rays = useMemo(() => Array.from({ length: 25 }, (_, i) => 44 + i * 23), []);
  const picked = trace(ray, ior, thickness);
  const shift = Math.round(Math.abs(picked.land - ray));
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setRay(Math.max(24, Math.min(WIDTH - 24, ((event.clientX - box.x) / box.width) * WIDTH)));
  };

  return (
    <div className="bench">
      <figure>
        <svg viewBox={`0 0 ${WIDTH} 340`} role="img" aria-label="Cross-section of the glass. Vertical rays bend toward the middle where the rim is curved." onPointerMove={move}>
          <path className="slab" d={outline} />
          {rays.map((x) => {
            const { top, land } = trace(x, ior, thickness);
            return <path key={x} className="ray" d={`M${x} 10V${top.toFixed(1)}L${land.toFixed(1)} ${FLOOR}`} />;
          })}
          <path className="ray picked" d={`M${ray.toFixed(1)} 10V${picked.top.toFixed(1)}L${picked.land.toFixed(1)} ${FLOOR}`} />
          <circle className="landing" cx={picked.land} cy={FLOOR} r="7" />
          <path className="floor" d={`M20 ${FLOOR}H${WIDTH - 20}`} />
        </svg>
        <figcaption aria-live="off">
          {shift === 0 ? 'This ray goes straight through. Flat glass and thin air do not move the picture.' : `This ray lands ${shift} px away from where it went in, so that is the pixel you see.`}
        </figcaption>
      </figure>
      <div className="bench-controls">
        <label>Where the ray enters <input type="range" min={24} max={WIDTH - 24} value={ray} onChange={(e) => setRay(Number(e.currentTarget.value))} /></label>
        <label>Index of refraction <output>{ior.toFixed(2)}</output><input type="range" min={1} max={2.4} step={0.01} value={ior} onChange={(e) => setIor(Number(e.currentTarget.value))} /></label>
        <label>Thickness <output>{thickness} px</output><input type="range" min={0} max={220} value={thickness} onChange={(e) => setThickness(Number(e.currentTarget.value))} /></label>
        <Stage className="bench-stage" seed={5.5}>
          <GlassPanel className="bench-glass" preset="clear" shape={{ type: 'rect', radius: 70 }} optics={{ ior, thickness, bezel: 59 }} interactive />
        </Stage>
      </div>
    </div>
  );
}
