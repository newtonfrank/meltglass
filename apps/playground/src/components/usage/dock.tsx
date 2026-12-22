'use client';
import { LiquidGlassProvider } from '@meltglass/react';
import { Camera, Images, Map, Search } from 'lucide-react';
import { Dock } from '@/components/glass/dock';

const items = [
  { name: 'Library', Icon: Images }, { name: 'Search', Icon: Search },
  { name: 'Camera', Icon: Camera }, { name: 'Places', Icon: Map },
];

export function Example() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ padding: 48 }}>
      <Dock items={items} />
    </LiquidGlassProvider>
  );
}
