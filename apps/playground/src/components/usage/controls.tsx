'use client';
import { useState } from 'react';
import { GlassPanel, LiquidGlassProvider } from '@meltglass/react';
import { GlassSlider, GlassSwitch } from '@/components/glass/controls';
import { liquid } from '@/lib/glass';

export function Example() {
  const [volume, setVolume] = useState(0.6);
  const [loop, setLoop] = useState(false);
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.webp' }} style={{ padding: 48 }}>
      <GlassPanel {...liquid(0.5)} style={{ display: 'grid', gap: 18, width: 320, padding: 24, borderRadius: 28 }}>
        <GlassSlider label="Volume" value={volume} onChange={setVolume} />
        <GlassSwitch label="Loop" checked={loop} onChange={setLoop} />
      </GlassPanel>
    </LiquidGlassProvider>
  );
}
