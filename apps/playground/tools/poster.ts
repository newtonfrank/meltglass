import { LinearSRGBColorSpace, WebGPURenderer } from 'three/webgpu';
import { createArtwork, type ArtTone } from '../src/art/stress.js';

/** Renders the stills that pages show before, or instead of, the live artwork. */
async function poster(tone: ArtTone, width: number, height: number): Promise<string> {
  const renderer = new WebGPURenderer({ antialias: false });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setSize(width, height, false);
  await renderer.init();
  const art = createArtwork(tone);
  art.size.set(width, height);
  renderer.render(art.backdrop.scene, art.backdrop.camera);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')?.drawImage(renderer.domElement, 0, 0);
  art.dispose();
  renderer.dispose();
  return canvas.toDataURL('image/webp', 0.82);
}

Object.assign(window, { poster });
