import { useEffect, useState } from 'react';
import { GlassPanel } from '@meltglass/react';
import { presets, type PresetName, type Tier } from 'meltglass';
import { ArrowRight } from 'lucide-react';
import { liquid, useReducedMotion } from '@/lib/glass';
import { PhotoControls, dockItems, tracks } from '../components/demos.js';
import { GlassSlider } from '../components/glass/controls.js';
import { Dock } from '../components/glass/dock.js';
import { Player } from '../components/glass/player.js';
import { components } from '../components/meta.js';
import { photos, type Photo } from '../photos.js';
import { ComponentCard } from '../ui/ComponentCard.js';
import { Code, Command } from '../ui/Code.js';
import { LivePhoto, plainView } from '../ui/LivePhoto.js';
import { Opening } from '../ui/Opening.js';
import { PhotoStage } from '../ui/PhotoStage.js';
import { PhotoWall } from '../ui/PhotoWall.js';
import { QuickStart } from '../ui/QuickStart.js';
import { Shell } from '../ui/Shell.js';
import { Table } from '../ui/Table.js';
import '../styles/home.css';

const tierNames: Record<Tier, string> = { webgpu: 'Drawn with WebGPU', webgl2: 'Drawn with WebGL2', css: 'Drawn with CSS, no GPU in use' };
const tool = { group: 'tools', melt: 40 } as const;
const shown = ['search', 'notifications', 'menu', 'drops', 'video-controls', 'lens'].map((slug) => components.find((component) => component.slug === slug)!);

const falls: Photo = { ...photos.lake, id: 'falls', title: 'Como Falls', small: '/video/falls.webp', large: '/video/falls.webp' };
const scenes = [
  { id: 'lake', label: 'Lake', photo: photos.lake, focusY: -0.14 },
  { id: 'falls', label: 'Waterfall', photo: falls, focusY: 0 },
  { id: 'curve', label: 'Facade', photo: photos.curve, focusY: 0 },
] as const;
type SceneId = (typeof scenes)[number]['id'];

/** Finished components over one picture, which visitors can swap for another or for moving water. */
function Desk() {
  const still = useReducedMotion();
  const [view, setView] = useState(plainView);
  const [chosen, setChosen] = useState<SceneId>('lake');
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [filming, setFilming] = useState(false);
  const { photo, focusY } = scenes.find(({ id }) => id === chosen)!;
  const moving = chosen === 'falls' && !still;

  const choose = (id: SceneId) => {
    setChosen(id);
    if (id === 'falls') setFilming(true);
  };
  useEffect(() => {
    // Autoplay can be refused, and the poster behind the clip is fine on its own.
    if (moving) video?.play().catch(() => {});
    else video?.pause();
  }, [moving, video]);

  return (
    <PhotoStage className="hero" photo={photo} scene={[photos.lake.large]} position="50% 43%">
      {filming && <video ref={setVideo} className="video-picture" src="/video/falls.mp4" muted loop playsInline hidden={!moving} aria-hidden />}
      <LivePhoto photo={photo} video={moving ? video : null} view={view} focusY={focusY} />
      <div className="hero-desk">
        <GlassPanel className="picker" role="radiogroup" aria-label="Picture behind the glass" {...liquid(0.54, { thickness: 70, bezel: 20 })} shape={{ type: 'pill' }}>
          <div className="segments">
            {scenes.map(({ id, label }) => (
              <label key={id}>
                <input type="radio" name="scene" value={id} checked={chosen === id} onChange={() => choose(id)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </GlassPanel>
        <Player tracks={tracks} queue={false} startAt={48} />
        <PhotoControls view={view} onChange={setView} />
        <Dock items={dockItems} />
      </div>
    </PhotoStage>
  );
}

function Hero() {
  return (
    <>
      <Opening lead="Liquid glass that bends">
        <p>meltglass bends the photo, video or page behind your React and TypeScript components. Panels that touch join together, and your text and buttons stay ordinary HTML.</p>
        <div className="hero-actions">
          <a className="button" href="/docs/">Get started</a>
          <a className="button button-quiet" href="/components/">Browse {components.length} components</a>
        </div>
        <Command>npm i meltglass @meltglass/react three@0.187</Command>
      </Opening>
      <div className="wide"><Desk /></div>
    </>
  );
}

const materials: readonly { name: PresetName; label: string; looks: string }[] = [
  { name: 'clear', label: 'Clear', looks: 'No blur, with a thick rim that bends.' },
  { name: 'frosted', label: 'Frosted', looks: 'Hides detail and keeps the colour.' },
  { name: 'prism', label: 'Prism', looks: 'Splits light into colours at the rim.' },
  { name: 'mercury', label: 'Mercury', looks: 'Nearly grey, with a bright edge.' },
];

/** The four presets with their own settings, side by side over one photo. */
function Materials() {
  return (
    <>
      <PhotoStage className="materials-stage" photo={photos.veins}>
        {materials.map(({ name }) => <GlassPanel key={name} aria-hidden className="material" preset={name} shape={{ type: 'rect', radius: 40 }} />)}
      </PhotoStage>
      <dl className="materials">
        {materials.map(({ name, label, looks }) => (
          <div key={name}>
            <dt>{label}</dt>
            <dd>{looks}</dd>
            <dd>Refraction {presets[name].ior}, blur {presets[name].roughness} px, colour split {presets[name].dispersion}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Refraction() {
  const [ior, setIor] = useState(1.5);
  return (
    <PhotoStage className="bend-stage" photo={photos.curve}>
      <GlassPanel className="bend-disc" aria-hidden preset="clear" shape={{ type: 'circle' }} optics={{ ior, thickness: 120, bezel: 90, shadow: 0.3, dispersion: 0.05 }} />
      <GlassPanel className="bend-control" {...liquid(0.62)} shape={{ type: 'rect', radius: 24 }}>
        <GlassSlider label="Index of refraction" min={1} max={2.2} value={ior} format={(value) => value.toFixed(2)} onChange={setIor} />
      </GlassPanel>
    </PhotoStage>
  );
}

const questions = [
  ['Why does the glass need its own photo or video?', <>Browsers do not let a page read its own pixels, so nothing can bend whatever happens to be behind an element. You pass the backdrop to the provider, and it can be a photo, a video, a canvas, a three.js scene or live HTML. <a href="/docs/backdrops/">More about backdrops</a>.</>],
  ['How is this different from a CSS blur?', <>CSS <code>backdrop-filter</code> can blur and tint. It cannot bend light at a curved edge, split colours or join two shapes. meltglass does those on the GPU, and uses the CSS blur only when there is no GPU.</>],
  ['Does every visitor download three.js?', <>No. It is loaded only after a working GPU is found, and is about 230 KB gzipped. Everyone else gets 9.4 KB and CSS glass.</>],
  ['Will it run down a battery?', <>The engine stops drawing about ten frames after the last change, and while its stage is off screen. A playing video or an animated scene keeps it working. <a href="/docs/performance/">See the measurements</a>.</>],
  ['Can I use it without React?', <>Yes. <code>meltglass</code> is plain TypeScript, and the React package is a thin layer on top of it. <a href="/docs/engine/">See the engine</a>.</>],
  ['Is text on the glass readable?', <>It depends on the photo, so no setting can promise it. Raise <code>scrim</code> until your text passes, then measure. <a href="/docs/accessibility/">How to check</a>.</>],
  ['Does it work in Safari and on phones?', <>It is built to, but neither has been tested yet. Chrome on macOS is tested automatically, and Firefox on macOS was checked by hand. <a href="/docs/browsers/">Browser support</a>.</>],
  ['Can I use it at work?', <>Yes. It is MIT licensed, for commercial and private projects alike. It is not affiliated with Apple.</>],
] as const;

export default function Page() {
  const [tier, setTier] = useState<Tier | null>(null);
  return (
    <Shell page="Home">
      <Hero />

      <section className="wide section" aria-labelledby="inside">
        <div className="section-text">
          <h2 id="inside">What the glass does</h2>
          <p>It is worked out from the shape of each panel, so it behaves like an object and not like a filter.</p>
        </div>
        <div className="traits">
          <div className="trait trait-wide">
            <Refraction />
            <h3>It bends light at the rim</h3>
            <p>Move the slider from 1, where light goes straight through, past 1.5, which is window glass.</p>
          </div>
          <div className="trait">
            <a className="trait-picture" href="/components/drops/"><img src="/previews/drops.webp" alt="Four drops of glass joining over a spiral staircase" width={1200} height={750} loading="lazy" /></a>
            <h3>Panels join when they touch</h3>
            <p>Give two panels the same <code>group</code>. A neck forms between them as the gap closes.</p>
          </div>
          <div className="trait">
            <Code label="A panel that is still a link">{`<GlassPanel as="a" href="/albums">
  Albums
</GlassPanel>`}</Code>
            <h3>Your HTML stays yours</h3>
            <p>A panel is the element you choose, with its own focus, links and screen reader text.</p>
          </div>
          <div className="trait">
            <ol className="tiers" aria-label="Renderers, in the order they are tried">
              <li><strong>WebGPU</strong><span>Full optics</span></li>
              <li><strong>WebGL2</strong><span>The same shader</span></li>
              <li><strong>CSS</strong><span>Blur, with no three.js download</span></li>
            </ol>
            <h3>Every visitor gets something</h3>
            <p>The engine uses the best renderer it finds, and moves down one if the GPU fails.</p>
          </div>
          <div className="trait">
            <div className="rest" aria-hidden>{Array.from({ length: 28 }, (_, i) => <span key={i} data-on={i < 11} />)}</div>
            <h3>It rests when nothing moves</h3>
            <p>About ten frames after the last change, drawing stops. Tests check this on every page here.</p>
          </div>
        </div>
      </section>

      <section className="wide section" aria-labelledby="finished">
        <div className="section-text section-split">
          <div>
            <h2 id="finished">Start from a finished component</h2>
            <p>Each one works with a mouse, a finger and a keyboard. Copy the source, or add it with the shadcn CLI.</p>
          </div>
          <a className="button button-quiet" href="/components/">See all {components.length}</a>
        </div>
        <ul className="cards">{shown.map((component) => <ComponentCard key={component.slug} {...component} />)}</ul>
      </section>

      <section id="start" className="wide section start" aria-labelledby="start-title">
        <div className="section-text">
          <h2 id="start-title">Put a photo behind two buttons</h2>
          <p>The provider draws the photo. Each panel is an element you already have. Panels with the same group name join.</p>
        </div>
        <QuickStart agent />
        <PhotoStage className="demo start-stage" photo={photos.lake}>
          <div className="start-tools">
            <GlassPanel as="button" type="button" {...tool}>Crop</GlassPanel>
            <GlassPanel as="button" type="button" {...tool}>Rotate</GlassPanel>
          </div>
        </PhotoStage>
      </section>

      <section className="wide section" aria-labelledby="materials">
        <div className="section-text section-split">
          <div>
            <h2 id="materials">Four materials, one prop</h2>
            <p>Set <code>preset</code> on a panel, then change any of its twelve optical properties.</p>
          </div>
          <a className="button button-quiet" href="/lab/">Make your own in the Lab</a>
        </div>
        <Materials />
        <p className="wall-lead">Try them on the wall below. Pick one on its toolbar, then drag the photos underneath. Click a photo to open it.</p>
        <PhotoWall onTierChange={setTier} />
        <p className="stage-note">{tier ? tierNames[tier] : ''}</p>
      </section>

      <section className="wide section facts">
        <div>
          <h2>What visitors download</h2>
          <Table label="Download sizes" head={['Part', 'Gzipped', 'Who loads it']} rows={[
            [<code>meltglass</code>, '9.4 KB', 'Everyone'],
            [<code>@meltglass/react</code>, '2.0 KB', 'React sites'],
            ['GPU code', '8.5 KB', 'Visitors with a GPU'],
            ['three.js', 'about 230 KB', 'Visitors with a GPU'],
          ]} />
        </div>
        <div>
          <h2>Where it has been tested</h2>
          <Table label="Browser support" head={['Browser', 'Status']} rows={[
            ['Chrome 159, macOS', 'Tested automatically, on every renderer'],
            ['Firefox 162, macOS', 'Checked by hand on WebGL2'],
            ['Safari', 'Not tested yet'],
            ['Windows, Android, iOS', 'Not tested yet'],
          ]} />
        </div>
      </section>

      <section className="wide section questions" aria-labelledby="questions">
        <h2 id="questions">Questions</h2>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question} name="questions"><summary>{question}</summary><p>{answer}</p></details>
          ))}
        </div>
      </section>

      <section className="wide section" aria-labelledby="closing">
        <div className="closing">
          <img src={photos.dunes.large} srcSet={`${photos.dunes.small} 560w, ${photos.dunes.large} 1920w`} sizes="100vw" alt="" loading="lazy" />
          <h2 id="closing">See it on your own picture</h2>
          <p>Open the Lab, choose a photo or video from your computer and tune the glass over it. The file never leaves your browser.</p>
          <a className="button" href="/lab/">Open the Lab <ArrowRight aria-hidden /></a>
        </div>
      </section>
    </Shell>
  );
}
