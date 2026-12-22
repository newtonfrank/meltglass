'use client';
import { useState } from 'react';
import { LiquidGlassProvider } from '@meltglass/react';
import { VideoControls } from '@/components/glass/video';

export function Example() {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [ready, setReady] = useState(false);
  return (
    <LiquidGlassProvider
      backdrop={video && ready ? { type: 'video', element: video } : { type: 'image', src: '/poster.webp' }}
      style={{ display: 'grid', alignItems: 'end', height: 420, padding: 24 }}
    >
      <video
        ref={setVideo} src="/clip.mp4" poster="/poster.webp" playsInline onLoadedData={() => setReady(true)}
        style={{ position: 'absolute', inset: 0, zIndex: -2, width: '100%', height: '100%', objectFit: 'cover' }}
      />
      <VideoControls video={video} />
    </LiquidGlassProvider>
  );
}
