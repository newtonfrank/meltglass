'use client';
import { LiquidGlassProvider } from '@meltglass/react';
import { Camera, FileText } from 'lucide-react';
import { SpeedDial } from '@/components/glass/speed-dial';

export function Example() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ height: 320 }}>
      <div style={{ position: 'absolute', right: 24, bottom: 24 }}>
        <SpeedDial
          label="Add"
          actions={[
            { name: 'Note', Icon: FileText, onSelect: () => console.log('note') },
            { name: 'Photo', Icon: Camera, onSelect: () => console.log('photo') },
          ]}
        />
      </div>
    </LiquidGlassProvider>
  );
}
