import { CanvasTexture, LinearFilter, Mesh, NodeMaterial, OrthographicCamera, PlaneGeometry, Scene, Vector2, Vector3 } from 'three/webgpu';
import { Fn, dot, exp, mix, sin, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

export type ArtTone = 'light' | 'dark';

/**
 * Stressed glass between polarising filters. Stress splits light into two rays that travel at different
 * speeds; when they recombine, each wavelength brightens or cancels by how far one fell behind (the retardance).
 * Parallel filters give the light tone, crossed filters the dark one.
 */
export function createArtwork(tone: ArtTone) {
  const size = uniform(new Vector2(1, 1));
  const pan = uniform(new Vector2());
  /** xy where something presses on the glass, z how hard (0 to 1). */
  const load = uniform(new Vector3(0, 0, 0));
  /** Overall strain, 0 at rest. */
  const strain = uniform(0);
  const seed = uniform(0);
  const blank = document.createElement('canvas');
  blank.width = blank.height = 1;
  blank.getContext('2d');
  const lettering = new CanvasTexture(blank);
  lettering.minFilter = LinearFilter;
  lettering.generateMipmaps = false;
  const letteringNode = texture(lettering);

  const material = new NodeMaterial();
  material.fragmentNode = Fn(() => {
    const pixel = vec2(uv().x, uv().y.oneMinus()).mul(size).toVar();
    const q = pixel.sub(pan.mul(0.45)).div(430).add(seed).toVar();
    const field = sin(q.x.mul(1.15).add(sin(q.y.mul(0.75)).mul(1.7)))
      .add(sin(q.y.mul(1.35).add(sin(q.x.mul(0.65).add(1.3)).mul(1.5))))
      .add(sin(q.x.add(q.y).mul(1.9)).mul(0.45));
    const away = pixel.sub(load.xy);
    const press = exp(dot(away, away).div(-2 * 170 ** 2)).mul(load.z);
    const retardance = field.mul(205).add(900).mul(strain.mul(0.9).add(1)).add(press.mul(1050)).max(0).toVar();
    const phase = vec3(Math.PI).mul(retardance).div(vec3(650, 550, 450));
    const contrast = exp(retardance.div(-4200)).mul(0.93);
    const fringe = sin(phase).pow2().mul(contrast);
    const light = tone === 'light' ? fringe.oneMinus() : fringe.mul(0.6).add(vec3(0.006, 0.004, 0.02));
    const ink = tone === 'light' ? vec3(0.0086, 0.006, 0.0437) : vec3(0.93, 0.95, 1);
    const letter = letteringNode.sample(vec2(pixel.x.div(size.x), pixel.y.div(size.y).oneMinus())).a;
    return vec4(mix(light, ink, letter), 1);
  })();

  const scene = new Scene();
  const geometry = new PlaneGeometry(2, 2);
  scene.add(new Mesh(geometry, material));

  return {
    tone,
    backdrop: {
      type: 'scene' as const, scene, camera: new OrthographicCamera(-1, 1, 1, -1, -1, 1), animated: false,
      poster: `center / cover url(/poster-${tone}.webp)`,
    },
    size: size.value,
    pan: pan.value,
    load: load.value,
    strain,
    seed,
    /** Paints type into the artwork, so glass bends the letters along with the colour. */
    setLettering(canvas: HTMLCanvasElement) {
      lettering.dispose();
      lettering.image = canvas;
      lettering.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      lettering.dispose();
    },
  };
}

export type Artwork = ReturnType<typeof createArtwork>;
