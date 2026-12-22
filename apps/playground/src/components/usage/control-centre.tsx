'use client';
import { useState } from 'react';
import { LiquidGlassProvider } from '@meltglass/react';
import { Airplay, Bluetooth, Moon, Wifi } from 'lucide-react';
import { ControlCentre } from '@/components/glass/control-centre';

export function Example() {
  const [brightness, setBrightness] = useState(0.8);
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ padding: 48 }}>
      <ControlCentre
        tiles={[{ name: 'Wi-Fi', Icon: Wifi, on: true, status: ['Home', 'Off'] }, { name: 'Bluetooth', Icon: Bluetooth }]}
        shortcuts={[{ name: 'Focus', Icon: Moon }, { name: 'Screen mirroring', Icon: Airplay }]}
        levels={[{ name: 'Brightness', value: brightness, onChange: setBrightness }]}
      />
    </LiquidGlassProvider>
  );
}
