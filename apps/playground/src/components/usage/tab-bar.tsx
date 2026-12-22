import { LiquidGlassProvider } from '@meltglass/react';
import { TabBar } from '@/components/glass/tabs';

export function Example() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ padding: 48 }}>
      <TabBar label="Photo sections" items={['Library', 'Albums', 'Places']} />
    </LiquidGlassProvider>
  );
}
