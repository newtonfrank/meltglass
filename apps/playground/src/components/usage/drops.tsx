import { LiquidGlassProvider } from '@meltglass/react';
import { Drop } from '@/components/glass/drops';

export function Example() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ height: 420 }}>
      <Drop name="Large drop" style={{ width: 180, height: 180, left: '20%', top: '30%' }} />
      <Drop name="Small drop" style={{ width: 90, height: 90, left: '60%', top: '50%' }} />
    </LiquidGlassProvider>
  );
}
