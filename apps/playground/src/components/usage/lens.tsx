import { LiquidGlassProvider } from '@meltglass/react';
import { Lens } from '@/components/glass/lens';

function Article() {
  return (
    <div style={{ height: '100%', padding: 48, background: 'white', color: 'black' }}>
      <h2>Any HTML can go here</h2>
      <label>Your name <input /></label>
    </div>
  );
}

export function Example() {
  return (
    <LiquidGlassProvider backdrop={{ type: 'html', content: <Article /> }} style={{ height: 420 }}>
      <Lens />
    </LiquidGlassProvider>
  );
}
