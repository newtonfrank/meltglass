'use client';
import { LiquidGlassProvider } from '@meltglass/react';
import { Copy, Trash } from 'lucide-react';
import { GlassMenu } from '@/components/glass/menu';

export function Example() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ height: 320, padding: 48 }}>
      <GlassMenu
        label="Photo"
        items={[
          { name: 'Duplicate', Icon: Copy, onSelect: () => console.log('duplicate') },
          { name: 'Delete', Icon: Trash, onSelect: () => console.log('delete') },
        ]}
      />
    </LiquidGlassProvider>
  );
}
