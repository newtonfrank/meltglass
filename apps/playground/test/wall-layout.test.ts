import { describe, expect, it } from 'vitest';
import { buildWall, coverScale, GAP, mixRect, tileAt, tilesInView } from '../src/art/wall-layout.js';

const ratios = [0.75, 1.5, 1, 0.8, 1.33, 0.67, 1.5, 0.75, 1, 1.25, 0.8, 1.5, 0.7, 1, 1.4, 0.75];
const wall = buildWall(ratios, 4);
const view = (x: number, y: number) => ({ x, y, width: 5.2, height: 2.2 });
const gapDistance = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
  Math.max(0, a.x - b.x - b.width, b.x - a.x - a.width, a.y - b.y - b.height, b.y - a.y - a.height);

describe('wall layout', () => {
  it('deals every photo once and balances column lengths', () => {
    const dealt = wall.columns.flatMap((column) => column.photos);
    expect([...dealt].sort((a, b) => a - b)).toEqual(ratios.map((_, i) => i));
    expect(Math.max(...wall.columns.map((c) => c.length)) - Math.min(...wall.columns.map((c) => c.length)))
      .toBeLessThan(Math.max(...wall.heights));
  });

  it('covers sampled view points within the gap across large pan offsets', () => {
    for (const offset of [-1234.56, -91.2, -7.31, 0, 13.8, 987.6]) {
      const v = view(offset, offset * 0.37);
      const tiles = tilesInView(wall, v);
      for (let x = 0.05; x < v.width - 0.05; x += 0.11) {
        for (let y = 0.05; y < v.height - 0.05; y += 0.11) {
          if (!tileAt(tiles, x, y)) {
            const distance = Math.min(...tiles.map((t) => gapDistance(t, { x, y, width: 0, height: 0 })));
            expect(distance).toBeLessThanOrEqual(GAP + 1e-6);
          }
        }
      }
    }
  });

  it('keeps tiles nonoverlapping, keys unique, and repeated photos apart', () => {
    for (const offset of [-1234.56, -17.3, 0, 987.6]) {
      const tiles = tilesInView(wall, view(offset, offset * 0.23));
      expect(new Set(tiles.map((t) => t.key)).size).toBe(tiles.length);
      for (let i = 0; i < tiles.length; i++) for (let j = i + 1; j < tiles.length; j++) {
        const a = tiles[i]!;
        const b = tiles[j]!;
        expect(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1e-9 &&
          Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1e-9).toBe(false);
        if (a.photo === b.photo) expect(gapDistance(a, b)).toBeGreaterThanOrEqual(0.1);
      }
    }
  });

  it('moves a keyed tile by the pan step and preserves its photo', () => {
    const before = tilesInView(wall, view(-2.4, 0.7));
    const after = tilesInView(wall, view(-2.37, 0.7));
    const tile = before.find((t) => after.some((next) => next.key === t.key));
    expect(tile).toBeDefined();
    const moved = after.find((t) => t.key === tile!.key)!;
    expect(moved.photo).toBe(tile!.photo);
    expect(moved.x - tile!.x).toBeCloseTo(0.03, 10);
  });

  it('finds tile centres and leaves horizontal gaps empty', () => {
    const tiles = tilesInView(wall, view(0, 0));
    for (const tile of tiles) {
      expect(tileAt(tiles, tile.x + tile.width / 2, tile.y + tile.height / 2)?.key).toBe(tile.key);
    }
    const pair = tiles.flatMap((a) => tiles.filter((b) =>
      Math.abs(a.x + a.width + GAP - b.x) < 1e-8 &&
      Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y)));
    expect(pair.length).toBeGreaterThan(0);
    const a = pair[0]!;
    const b = tiles.find((t) => Math.abs(a.x + a.width + GAP - t.x) < 1e-8 &&
      Math.min(a.y + a.height, t.y + t.height) > Math.max(a.y, t.y))!;
    expect(tileAt(tiles, (a.x + a.width + b.x) / 2, (Math.max(a.y, b.y) + Math.min(a.y + a.height, b.y + b.height)) / 2))
      .toBeUndefined();
  });

  it('computes cover scales and interpolation endpoints', () => {
    expect(coverScale(1.5, 1.5)).toEqual([1, 1]);
    expect(coverScale(2, 1)).toEqual([0.5, 1]);
    const from = { x: 1, y: 2, width: 3, height: 4 };
    const to = { x: 5, y: 6, width: 7, height: 8 };
    expect(mixRect(from, to, 0)).toEqual(from);
    expect(mixRect(from, to, 1)).toEqual(to);
  });
});
