import { GlassPanel, LiquidGlassProvider } from '@meltglass/react';

export default function Page() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'image', src: '/photo.jpg' }} style={{ height: 400 }}>
      <GlassPanel as="nav" aria-label="Main" preset="frosted">Rendered on the server</GlassPanel>
    </LiquidGlassProvider>
  );
}
