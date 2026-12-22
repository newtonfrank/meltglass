import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, CSSProperties } from 'react';
import { ImagePlus, Pause, Play, RotateCcw } from 'lucide-react';
import { GlassPanel, useLiquidGlass } from '@meltglass/react';
import { presets } from 'meltglass';
import type { EngineStats, GlassOptics, PresetName, SurfaceOptions, Tier } from 'meltglass';
import { Code } from '../ui/Code.js';
import { Shell } from '../ui/Shell.js';
import { useReducedMotion } from '@/lib/glass';
import { photos } from '../photos.js';
import { PhotoStage } from '../ui/PhotoStage.js';
import { Switch } from '../ui/Switch.js';
import { useSpringDrag } from '../components/glass/drops.js';
import '../styles/lab.css';

type NumericOpticKey = Exclude<keyof GlassOptics, 'tint'>;
type TierChoice = Tier | 'auto';
type GlassProps = Required<Pick<SurfaceOptions, 'group' | 'preset' | 'optics' | 'melt' | 'interactive'>>;

interface SliderSpec {
  key: NumericOpticKey;
  label: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
  unit?: string;
}

const PRESET_OPTIONS = [['clear', 'Clear'], ['frosted', 'Frosted'], ['prism', 'Prism'], ['mercury', 'Mercury']] as const satisfies readonly (readonly [PresetName, string])[];
const TIER_OPTIONS = [['auto', 'Auto'], ['webgpu', 'WebGPU'], ['webgl2', 'WebGL2'], ['css', 'CSS']] as const satisfies readonly (readonly [TierChoice, string])[];
/** A photo, or a clip when `video` is set. A clip of the visitor's own has no still picture. */
interface Choice { id: string; title: string; small?: string; large?: string; video?: string }
type Still = Choice & { small: string; large: string };
const hasStill = (choice: Choice): choice is Still => !!choice.large;
const BACKDROPS: readonly Choice[] = [
  photos.gazania, photos.lake, photos.curve, photos.huts, photos.wedge,
  { id: 'falls', title: 'Waterfall, video', small: '/video/falls.webp', large: '/video/falls.webp', video: '/video/falls.mp4' },
];
const TIER_NAMES: Record<Tier, string> = { webgpu: 'WebGPU', webgl2: 'WebGL2', css: 'CSS' };

const SHAPE_SLIDERS: readonly SliderSpec[] = [
  { key: 'ior', label: 'Index of refraction', min: 1, max: 2.5, step: 0.01, decimals: 2 },
  { key: 'thickness', label: 'Thickness', min: 0, max: 160, step: 1, decimals: 0, unit: ' px' },
  { key: 'bezel', label: 'Bezel', min: 0, max: 80, step: 1, decimals: 0, unit: ' px' },
  { key: 'profile', label: 'Profile', min: 1.2, max: 6, step: 0.1, decimals: 1 },
];

const LIGHT_SLIDERS: readonly SliderSpec[] = [
  { key: 'dispersion', label: 'Dispersion', min: 0, max: 0.3, step: 0.002, decimals: 3 },
  { key: 'roughness', label: 'Roughness', min: 0, max: 40, step: 0.5, decimals: 1, unit: ' px' },
  { key: 'fresnel', label: 'Fresnel', min: 0, max: 6, step: 0.05, decimals: 2 },
  { key: 'glint', label: 'Glint', min: 0, max: 2, step: 0.05, decimals: 2 },
];

const COLOUR_SLIDERS: readonly SliderSpec[] = [
  { key: 'vibrancy', label: 'Vibrancy', min: -1, max: 1, step: 0.05, decimals: 2 },
  { key: 'scrim', label: 'Scrim', min: 0, max: 1, step: 0.01, decimals: 2 },
  { key: 'shadow', label: 'Shadow', min: 0, max: 1, step: 0.01, decimals: 2 },
];

const NUMERIC_KEYS: readonly NumericOpticKey[] = [
  ...SHAPE_SLIDERS.map((item) => item.key),
  ...LIGHT_SLIDERS.map((item) => item.key),
  ...COLOUR_SLIDERS.map((item) => item.key),
];

const INITIAL_PRESET: PresetName = 'clear';
const INITIAL_MELT = 48;
const IDLE_MS = 700;

const clonePreset = (name: PresetName): GlassOptics => ({ ...presets[name] });

const formatNumber = (value: number, decimals: number): string =>
  decimals === 0 ? String(Math.round(value)) : value.toFixed(decimals);

type Language = 'react' | 'typescript';

/** The changes to a preset, as the inside of an object literal. */
function changes(preset: PresetName, optics: GlassOptics): string[] {
  const base = presets[preset];
  const entries = NUMERIC_KEYS.filter((key) => Math.abs(optics[key] - base[key]) > 1e-6).map((key) => `${key}: ${Number(optics[key].toFixed(3))}`);
  if (optics.tint.toLowerCase() !== base.tint.toLowerCase()) entries.push(`tint: '${optics.tint.toLowerCase()}'`);
  return entries;
}

function buildCodeSnippet(language: Language, preset: PresetName, optics: GlassOptics, melt: number, tier: TierChoice, video: boolean): string {
  const entries = changes(preset, optics);
  const list = (indent: string) => (entries.length > 3 ? `{\n${entries.map((entry) => `${indent}  ${entry},\n`).join('')}${indent}}` : `{ ${entries.join(', ')} }`);
  if (language === 'typescript') {
    return [
      "import { LiquidGlassEngine } from 'meltglass';",
      '',
      'const engine = await LiquidGlassEngine.create({',
      "  container: document.querySelector<HTMLElement>('#stage')!,",
      video ? "  backdrop: { type: 'video', element: document.querySelector<HTMLVideoElement>('#clip')! }," : "  backdrop: { type: 'image', src: '/photo.webp' },",
      ...(tier === 'auto' ? [] : [`  tier: '${tier}',`]),
      '});',
      '',
      "engine.add(document.querySelector<HTMLElement>('#panel')!, {",
      `  preset: '${preset}',`,
      ...(entries.length ? [`  optics: ${list('  ')},`] : []),
      "  shape: { type: 'rect', radius: 32 },",
      "  group: 'lab',",
      `  melt: ${melt},`,
      '  interactive: true,',
      '});',
    ].join('\n');
  }
  return [
    ...(video ? ["import { useState } from 'react';"] : []),
    "import { GlassPanel, LiquidGlassProvider } from '@meltglass/react';",
    '',
    ...(video ? ['const [clip, setClip] = useState<HTMLVideoElement | null>(null);', 'const [ready, setReady] = useState(false);', ''] : []),
    '<LiquidGlassProvider',
    ...(video
      ? ['  backdrop={clip && ready', "    ? { type: 'video', element: clip }", "    : { type: 'image', src: '/poster.webp' }}"]
      : ["  backdrop={{ type: 'image', src: '/photo.webp' }}"]),
    ...(tier === 'auto' ? [] : [`  tier="${tier}"`]),
    '  style={{ height: 420 }}',
    '>',
    ...(video ? ['  <video ref={setClip} src="/clip.mp4" onLoadedData={() => setReady(true)} autoPlay loop muted playsInline />'] : []),
    '  <GlassPanel',
    `    preset="${preset}"`,
    ...(entries.length ? [`    optics={${list('    ')}}`] : []),
    "    shape={{ type: 'rect', radius: 32 }}",
    '    group="lab"',
    `    melt={${melt}}`,
    '    interactive',
    '  >',
    '    Your content',
    '  </GlassPanel>',
    '</LiquidGlassProvider>',
  ].join('\n');
}

function StatsBridge({ onStats, onIdleChange }: { onStats: (next: EngineStats) => void; onIdleChange: (idle: boolean) => void }) {
  const { engine } = useLiquidGlass();

  useEffect(() => {
    onIdleChange(true);
    if (!engine) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = engine.on('stats', (next) => {
      onStats(next);
      onIdleChange(false);
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => {
        onIdleChange(true);
      }, IDLE_MS);
    });
    return () => {
      off();
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [engine, onStats, onIdleChange]);

  return null;
}

interface LabSceneProps {
  preset: PresetName;
  optics: GlassOptics;
  melt: number;
  onStats: (next: EngineStats) => void;
  onIdleChange: (idle: boolean) => void;
}

function LabDrop({ name, place, glass }: { name: string; place: string; glass: GlassProps }) {
  const drag = useSpringDrag<HTMLElement>();
  return (
    <GlassPanel
      as="button" type="button" className={`lab-drop ${place}`} aria-label={name} aria-describedby="lab-hint" shape={{ type: 'circle' }} {...glass} {...drag}
    />
  );
}

function LabScene({ preset, optics, melt, onStats, onIdleChange }: LabSceneProps) {
  const glass: GlassProps = { group: 'lab', preset, optics, melt, interactive: true };
  return (
    <div className="lab-scene">
      <StatsBridge onStats={onStats} onIdleChange={onIdleChange} />
      <GlassPanel className="lab-panel" shape={{ type: 'rect', radius: 32 }} {...glass}>
        <p>Can you read this?</p>
        <p>Raise the scrim until you can, on the busiest photo you expect.</p>
      </GlassPanel>
      <LabDrop name="First drop" place="lab-drop-a" glass={glass} />
      <LabDrop name="Second drop" place="lab-drop-b" glass={glass} />
      <p id="lab-hint" hidden>Drag it, or use the arrow keys.</p>
    </div>
  );
}

interface SliderProps { id: string; label: string; min: number; max: number; step: number; value: number; text: string; onChange(next: number): void }

function Slider({ id, label, min, max, step, value, text, onChange }: SliderProps) {
  return (
    <div className="lab-row">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{text}</output>
      <input
        id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text}
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export default function Page() {
  const [preset, setPreset] = useState<PresetName>(INITIAL_PRESET);
  const [optics, setOptics] = useState<GlassOptics>(() => clonePreset(INITIAL_PRESET));
  const [melt, setMelt] = useState<number>(INITIAL_MELT);
  const still = useReducedMotion();
  const [photo, setPhoto] = useState<Choice>(BACKDROPS[0]!);
  // Stays behind a clip that is still loading, so the stage never goes blank.
  const [under, setUnder] = useState<Still>(photos.gazania);
  const [own, setOwn] = useState<Choice | null>(null);
  const [clip, setClip] = useState<HTMLVideoElement | null>(null);
  const [ready, setReady] = useState('');
  const [playing, setPlaying] = useState(false);
  const [problem, setProblem] = useState('');
  const [language, setLanguage] = useState<Language>('react');
  const [tierChoice, setTierChoice] = useState<TierChoice>('auto');
  const [activeTier, setActiveTier] = useState<Tier | null>(null);
  const [stats, setStats] = useState<EngineStats | null>(null);
  const [idle, setIdle] = useState<boolean>(true);

  const handlePresetChange = (next: PresetName) => {
    setPreset(next);
    setOptics(clonePreset(next));
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const address = URL.createObjectURL(file);
    const next: Choice = { id: address, title: file.name, ...(file.type.startsWith('video/') ? { video: address } : { small: address, large: address }) };
    setOwn(next);
    choose(next);
  };
  useEffect(() => () => { if (own) URL.revokeObjectURL(own.id); }, [own]);
  const choose = (next: Choice) => {
    setPhoto(next);
    if (hasStill(next)) setUnder(next);
    setPlaying(false);
    setProblem('');
  };

  const handleReset = () => {
    setOptics(clonePreset(preset));
    setMelt(INITIAL_MELT);
  };

  const handleOpticChange = useCallback((key: NumericOpticKey, value: number) => {
    setOptics((current) => ({ ...current, [key]: value }));
  }, []);

  const handleTintChange = (value: string) => {
    setOptics((current) => ({ ...current, tint: value }));
  };

  const handleStats = useCallback((next: EngineStats) => {
    setStats(next);
    setActiveTier(next.tier);
  }, []);

  const snippet = useMemo(
    () => buildCodeSnippet(language, preset, optics, melt, tierChoice, !!photo.video),
    [language, preset, optics, melt, tierChoice, photo],
  );

  const sliders = (specs: readonly SliderSpec[]) => specs.map(({ key, decimals, unit = '', ...spec }) => (
    <Slider key={key} id={`lab-${key}`} {...spec} value={optics[key]} text={`${formatNumber(optics[key], decimals)}${unit}`} onChange={(value) => handleOpticChange(key, value)} />
  ));

  return (
    <Shell page="Lab">
      <div className="wide">
        <header className="page-title">
          <h1>Lab</h1>
          <p>Tune the glass over one of these pictures or your own, then copy the code. Drag the drops until they join the panel.</p>
        </header>
        <div className="lab">
          <div className="lab-main">
            <PhotoStage
              className="lab-stage" tier={tierChoice} quality="auto" onTierChange={setActiveTier} photo={under}
              backdrop={clip && ready === photo.id ? { type: 'video', element: clip } : undefined}
            >
              {photo.video && (
                <video
                  key={photo.id} ref={setClip} className="video-picture" src={photo.video} autoPlay={!still} loop muted playsInline aria-label={photo.title}
                  onLoadedData={() => setReady(photo.id)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
                  onError={() => setProblem(`This browser cannot play ${photo.title}. Try an MP4 or WebM file.`)}
                />
              )}
              <LabScene preset={preset} optics={optics} melt={melt} onStats={handleStats} onIdleChange={setIdle} />
            </PhotoStage>
            <dl className="lab-readout">
              <div><dt>Renderer</dt><dd>{activeTier ? TIER_NAMES[activeTier] : 'Starting'}</dd></div>
              {stats && activeTier !== 'css' && <div><dt>Quality</dt><dd>{stats.quality}</dd></div>}
              {stats && activeTier !== 'css' && <div><dt>Pixel ratio</dt><dd>{stats.pixelRatio.toFixed(1)}</dd></div>}
              <div><dt>Frames per second</dt><dd>{idle || !stats?.fps ? 'Resting' : Math.round(stats.fps)}</dd></div>
            </dl>
          </div>

          <section className="lab-controls" aria-label="Glass controls">
            <div className="lab-group">
              <h2>Picture</h2>
              <fieldset className="lab-photos">
                <legend className="visually-hidden">Picture behind the glass</legend>
                {[...BACKDROPS, ...(own ? [own] : [])].map((option) => (
                  <label key={option.id}>
                    <input type="radio" name="photo" aria-label={option.title} checked={option === photo} onChange={() => choose(option)} />
                    {option.small ? <img src={option.small} alt="" width={56} height={56} /> : <video src={option.video} muted playsInline preload="metadata" aria-hidden />}
                  </label>
                ))}
              </fieldset>
              <label className="button button-quiet lab-file"><ImagePlus aria-hidden />Use your own photo or video<input type="file" accept="image/*,video/*" onChange={handleFile} /></label>
              {photo.video && !problem && (
                <button type="button" className="button button-quiet" onClick={() => (playing ? clip?.pause() : void clip?.play())}>
                  {playing ? <><Pause aria-hidden />Pause the video</> : <><Play aria-hidden />Play the video</>}
                </button>
              )}
              <p role="status" className="lab-problem">{problem}</p>
            </div>
            <div className="lab-group">
              <h2>Material</h2>
              <Switch label="Preset" options={PRESET_OPTIONS} value={preset} onChange={handlePresetChange} />
              <Slider id="lab-melt" label="Melt distance" min={0} max={140} step={1} value={melt} text={`${melt} px`} onChange={setMelt} />
            </div>
            <div className="lab-group"><h2>Shape</h2>{sliders(SHAPE_SLIDERS)}</div>
            <div className="lab-group"><h2>Light</h2>{sliders(LIGHT_SLIDERS)}</div>
            <div className="lab-group">
              <h2>Colour</h2>
              {sliders(COLOUR_SLIDERS)}
              <div className="lab-row lab-tint">
                <label htmlFor="lab-tint">Tint</label>
                <output htmlFor="lab-tint">{optics.tint.toLowerCase()}</output>
                <input id="lab-tint" type="color" value={optics.tint} onChange={(event) => handleTintChange(event.target.value)} />
              </div>
            </div>
            <div className="lab-group">
              <h2>Renderer</h2>
              <Switch label="Renderer" options={TIER_OPTIONS} value={tierChoice} onChange={setTierChoice} />
            </div>
            <button type="button" className="button button-quiet" onClick={handleReset}><RotateCcw aria-hidden />Reset the glass</button>
          </section>
        </div>

        <section className="lab-code" aria-labelledby="lab-code">
          <header className="component-bar">
            <h2 id="lab-code">Your code</h2>
            <Switch label="Language" options={[['react', 'React'], ['typescript', 'TypeScript']]} value={language} onChange={setLanguage} />
          </header>
          <Code label="Generated code">{snippet}</Code>
        </section>
      </div>
    </Shell>
  );
}
