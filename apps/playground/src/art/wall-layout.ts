/**
 * Where every photograph on the endless wall goes. Pure maths, shared by the GPU scene, the plain HTML
 * version and the server, so all three put the same photo in the same place.
 *
 * Lengths are in column widths: 1 is the width of one column, whatever that is on screen.
 */

export const GAP = 0.03;
export const PITCH = 1 + GAP;

export interface Rect { x: number; y: number; width: number; height: number }
export interface Tile extends Rect {
  /** Stable while the tile stays on the wall: column, then position down that endless column. */
  key: string;
  /** Index into the photo list. */
  photo: number;
}
export interface View { width: number; height: number; x: number; y: number }
interface Column { photos: number[]; tops: number[]; length: number }
export interface Wall { columns: Column[]; heights: number[] }

/** Deals photos into columns of about equal length, tallest first, then restores their listed order. */
export function buildWall(ratios: readonly number[], columnCount: number): Wall {
  const heights = ratios.map((ratio) => 1 / ratio);
  const columns: Column[] = Array.from({ length: columnCount }, () => ({ photos: [], tops: [], length: 0 }));
  const tallestFirst = heights.map((_, photo) => photo).sort((a, b) => heights[b]! - heights[a]! || a - b);
  for (const photo of tallestFirst) {
    const shortest = columns.reduce((best, column) => (column.length < best.length ? column : best));
    shortest.photos.push(photo);
    shortest.length += heights[photo]! + GAP;
  }
  for (const column of columns) {
    column.photos.sort((a, b) => a - b);
    let top = 0;
    column.tops = column.photos.map((photo) => {
      const here = top;
      top += heights[photo]! + GAP;
      return here;
    });
  }
  return { columns, heights };
}

const wrap = (value: number, length: number) => ((value % length) + length) % length;
const GOLDEN = 0.618034;

/** How far a column is pushed down, so that neighbours and repeats of a column never line up. */
const stagger = (index: number, length: number) => wrap(index * GOLDEN, 1) * length;

/** Every tile that touches the view. `x` and `y` are how far the wall has been dragged. */
export function tilesInView({ columns, heights }: Wall, view: View): Tile[] {
  const tiles: Tile[] = [];
  const first = Math.floor((-view.x - 1) / PITCH) + 1;
  for (let index = first; index * PITCH + view.x < view.width; index++) {
    const column = columns[wrap(index, columns.length)]!;
    const offset = view.y - stagger(index, column.length);
    for (let turn = Math.floor(-offset / column.length); offset + turn * column.length < view.height; turn++) {
      column.photos.forEach((photo, i) => {
        const y = offset + turn * column.length + column.tops[i]!;
        const height = heights[photo]!;
        if (y + height <= 0 || y >= view.height) return;
        tiles.push({ key: `${index}:${turn * column.photos.length + i}`, photo, x: index * PITCH + view.x, y, width: 1, height });
      });
    }
  }
  return tiles;
}

export const tileAt = (tiles: readonly Tile[], x: number, y: number): Tile | undefined =>
  tiles.find((tile) => x >= tile.x && x <= tile.x + tile.width && y >= tile.y && y <= tile.y + tile.height);

/** The tile whose middle is closest to the middle of the view, for opening a photo from the keyboard. */
export function centreTile(tiles: readonly Tile[], view: Pick<View, 'width' | 'height'>): Tile | undefined {
  const away = (tile: Tile) => Math.hypot(tile.x + tile.width / 2 - view.width / 2, tile.y + tile.height / 2 - view.height / 2);
  return tiles.reduce<Tile | undefined>((best, tile) => (!best || away(tile) < away(best) ? tile : best), undefined);
}

export const mixRect = (from: Rect, to: Rect, t: number): Rect => ({
  x: from.x + (to.x - from.x) * t,
  y: from.y + (to.y - from.y) * t,
  width: from.width + (to.width - from.width) * t,
  height: from.height + (to.height - from.height) * t,
});

/** The share of a photo that shows when it covers a box, like CSS `object-fit: cover`. */
export const coverScale = (photoRatio: number, boxRatio: number): [number, number] =>
  [Math.min(1, boxRatio / photoRatio), Math.min(1, photoRatio / boxRatio)];
