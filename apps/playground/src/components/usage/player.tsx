import { LiquidGlassProvider } from '@meltglass/react';
import { Player } from '@/components/glass/player';

const tracks = [
  { title: 'Low Tide', artist: 'The Long Exposures', cover: '/low-tide.webp', length: 222 },
  { title: 'Terracotta', artist: 'The Long Exposures', cover: '/terracotta.webp', length: 187 },
];

export function Example() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ padding: 48 }}>
      <Player tracks={tracks} />
    </LiquidGlassProvider>
  );
}
