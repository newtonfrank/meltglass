import { LiquidGlassProvider } from '@meltglass/react';
import { Notifications } from '@/components/glass/notifications';

const notices = [
  { id: 'share', title: 'Marta shared 14 photos', text: 'Table Mountain, yesterday', image: '/marta.webp' },
  { id: 'backup', title: 'Backup finished', text: '212 photos are safe', image: '/backup.webp' },
];

export function Example() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ padding: 48 }}>
      <Notifications notices={notices} />
    </LiquidGlassProvider>
  );
}
