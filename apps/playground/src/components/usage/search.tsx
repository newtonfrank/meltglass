import { LiquidGlassProvider } from '@meltglass/react';
import { GlassSearch } from '@/components/glass/search';

const places = [
  { name: 'Matterhorn', hint: 'Switzerland' }, { name: 'Marmolada', hint: 'Italy' }, { name: 'Table Mountain', hint: 'South Africa' },
];

export function Example() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ height: 420, padding: 48 }}>
      <GlassSearch items={places} label="Find a place" placeholder="Find a place" />
    </LiquidGlassProvider>
  );
}
