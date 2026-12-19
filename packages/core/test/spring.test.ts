import { describe, expect, it } from 'vitest';
import { Spring } from '../src/spring.js';

const run = (hz: number, seconds: number) => {
  const spring = new Spring(0, { stiffness: 180, damping: 18 });
  spring.target = 100;
  for (let i = 0; i < Math.round(hz * seconds); i++) spring.step(1 / hz);
  return spring.value;
};

describe('Spring', () => {
  it('follows the same path at 30, 60 and 120 Hz', () => {
    for (const seconds of [0.1, 0.2, 0.5]) {
      expect(Math.abs(run(60, seconds) - run(120, seconds))).toBeLessThan(0.5);
      expect(Math.abs(run(30, seconds) - run(120, seconds))).toBeLessThan(0.5);
    }
  });

  it('comes to rest exactly on its target and reports it', () => {
    const spring = new Spring(0);
    spring.target = 1;
    let frames = 0;
    while (spring.step(1 / 60) && frames < 600) frames++;
    expect(frames).toBeLessThan(600);
    expect(spring.value).toBe(1);
    expect(spring.velocity).toBe(0);
  });

  it('does not explode after a long pause', () => {
    const spring = new Spring(0, { stiffness: 900, damping: 30 });
    spring.target = 10;
    spring.step(30);
    expect(Math.abs(spring.value)).toBeLessThan(20);
  });
});
