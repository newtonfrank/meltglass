import { useCallback, useEffect, useMemo, useState } from 'react';
import { GlassPanel, useLiquidGlass } from '@meltglass/react';
import { presets } from 'meltglass';
import type { EngineStats, GlassOptics, PresetName, SurfaceOptions, Tier } from 'meltglass';
import { Code } from '../ui/Code.js';
import { Shell } from '../ui/Shell.js';
import { Stage } from '../ui/Stage.js';
import { useSpringDrag } from '../ui/follow.js';
import '../styles/lab.css';

type NumericOpticKey = Exclude<keyof GlassOptics, 'tint'>;
type Tone = 'light' | 'dark';
type TierChoice = Tier | 'auto';
type GlassProps = Required<Pick<SurfaceOptions, 'group' | 'preset' | 'optics' | 'melt' | 'interactive'>>;

interface SliderSpec {
  key: NumericOpticKey;
  label: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
}

interface DropSpec {
  id: 'a' | 'b';
  label: string;
  startX: number;
  startY: number;
}

const PRESET_OPTIONS: readonly { value: PresetName; label: string }[] = [
  { value: 'clear', label: 'Clear' },
  { value: 'frosted', label: 'Frosted' },
  { value: 'prism', label: 'Prism' },
  { value: 'mercury', label: 'Mercury' },
];

const TIER_OPTIONS: readonly { value: TierChoice; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'webgpu', label: 'WebGPU' },
  { value: 'webgl2', label: 'WebGL2' },
  { value: 'css', label: 'CSS' },
];

const SHAPE_SLIDERS: readonly SliderSpec[] = [
  { key: 'ior', label: 'Index of refraction', min: 1, max: 2.5, step: 0.01, decimals: 2 },
  { key: 'thickness', label: 'Thickness', min: 0, max: 160, step: 1, decimals: 0 },
  { key: 'bezel', label: 'Bezel', min: 0, max: 80, step: 1, decimals: 0 },
  { key: 'profile', label: 'Profile', min: 1.2, max: 6, step: 0.1, decimals: 1 },
];

const LIGHT_SLIDERS: readonly SliderSpec[] = [
  { key: 'dispersion', label: 'Dispersion', min: 0, max: 0.3, step: 0.002, decimals: 3 },
  { key: 'roughness', label: 'Roughness', min: 0, max: 40, step: 0.5, decimals: 1 },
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

const DROPS: readonly DropSpec[] = [
  { id: 'a', label: 'First glass drop. Drag with the pointer or move with arrow keys.', startX: 22, startY: 20 },
  { id: 'b', label: 'Second glass drop. Drag with the pointer or move with arrow keys.', startX: 66, startY: 62 },
];

const clonePreset = (name: PresetName): GlassOptics => ({ ...presets[name] });

const formatNumber = (value: number, decimals: number): string =>
  decimals === 0 ? String(Math.round(value)) : value.toFixed(decimals);

function buildCodeSnippet(preset: PresetName, optics: GlassOptics, melt: number, tier: TierChoice): string {
  const base = presets[preset];
  const entries: string[] = [];

  for (const key of NUMERIC_KEYS) {
    if (Math.abs(optics[key] - base[key]) > 1e-6) {
      entries.push(`${key}: ${Number(optics[key].toFixed(3))}`);
    }
  }
  if (optics.tint.toLowerCase() !== base.tint.toLowerCase()) {
    entries.push(`tint: '${optics.tint.toLowerCase()}'`);
  }

  const providerAttr = tier !== 'auto' ? ` tier="${tier}"` : '';
  const panelLines = [`    preset="${preset}"`, `    melt={${melt}}`];
  if (entries.length > 0) {
    if (entries.length <= 3) {
      panelLines.push(`    optics={{ ${entries.join(', ')} }}`);
    } else {
      panelLines.push('    optics={{');
      for (const entry of entries) {
        panelLines.push(`      ${entry},`);
      }
      panelLines.push('    }}');
    }
  }
  panelLines.push('    interactive');

  return [
    "import { GlassPanel, LiquidGlassProvider } from '@meltglass/react';",
    '',
    `<LiquidGlassProvider backdrop={backdrop}${providerAttr}>`,
    '  <GlassPanel',
    ...panelLines,
    '  >',
    '    Glass panel',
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

function LabDrop({ spec, glass }: { spec: DropSpec; glass: GlassProps }) {
  const drag = useSpringDrag<HTMLElement>({ x: spec.startX, y: spec.startY });
  return (
    <GlassPanel as="button" type="button" className="lab-drop" aria-label={spec.label} shape={{ type: 'circle' }} {...glass} {...drag} />
  );
}

function LabScene({ preset, optics, melt, onStats, onIdleChange }: LabSceneProps) {
  const glass: GlassProps = { group: 'lab', preset, optics, melt, interactive: true };
  return (
    <div className="lab-scene">
      <StatsBridge onStats={onStats} onIdleChange={onIdleChange} />
      <GlassPanel className="lab-panel" shape={{ type: 'rect', radius: 32 }} {...glass}>
        <h2>Live surface</h2>
        <p>Drag the round drops, or move them with the arrow keys, and watch them melt into this panel.</p>
      </GlassPanel>
      {DROPS.map((spec) => <LabDrop key={spec.id} spec={spec} glass={glass} />)}
    </div>
  );
}

interface SliderControlProps {
  spec: SliderSpec;
  value: number;
  onChange: (key: NumericOpticKey, value: number) => void;
}

function SliderControl({ spec, value, onChange }: SliderControlProps) {
  const id = `lab-${spec.key}`;
  return (
    <div className="lab-slider">
      <div className="lab-slider-head">
        <label htmlFor={id}>{spec.label}</label>
        <output htmlFor={id}>{formatNumber(value, spec.decimals)}</output>
      </div>
      <input
        id={id}
        type="range"
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={value}
        onChange={(event) => onChange(spec.key, Number(event.target.value))}
      />
    </div>
  );
}

export default function Page() {
  const [preset, setPreset] = useState<PresetName>(INITIAL_PRESET);
  const [optics, setOptics] = useState<GlassOptics>(() => clonePreset(INITIAL_PRESET));
  const [melt, setMelt] = useState<number>(INITIAL_MELT);
  const [tone, setTone] = useState<Tone>('light');
  const [tierChoice, setTierChoice] = useState<TierChoice>('auto');
  const [activeTier, setActiveTier] = useState<Tier | null>(null);
  const [stats, setStats] = useState<EngineStats | null>(null);
  const [idle, setIdle] = useState<boolean>(true);

  const handlePresetChange = (next: PresetName) => {
    setPreset(next);
    setOptics(clonePreset(next));
  };

  const handleReset = () => {
    setOptics(clonePreset(preset));
  };

  const handleOpticChange = useCallback((key: NumericOpticKey, value: number) => {
    setOptics((current) => ({ ...current, [key]: value }));
  }, []);

  const handleTintChange = (value: string) => {
    setOptics((current) => ({ ...current, tint: value }));
  };

  const handleTierChange = useCallback((next: Tier) => {
    setActiveTier(next);
  }, []);

  const handleStats = useCallback((next: EngineStats) => {
    setStats(next);
    setActiveTier(next.tier);
  }, []);

  const handleIdleChange = useCallback((next: boolean) => {
    setIdle(next);
  }, []);

  const snippet = useMemo(
    () => buildCodeSnippet(preset, optics, melt, tierChoice),
    [preset, optics, melt, tierChoice],
  );

  const fpsText = idle || !stats?.fps ? 'Idle, not drawing' : String(Math.round(stats.fps));

  return (
    <Shell page="Lab">
      <div className="lab">
        <div className="lab-stage-wrap">
          <Stage
            className="lab-stage"
            tone={tone}
            seed={0}
            tier={tierChoice}
            quality="auto"
            onTierChange={handleTierChange}
          >
            <LabScene
              preset={preset}
              optics={optics}
              melt={melt}
              onStats={handleStats}
              onIdleChange={handleIdleChange}
            />
          </Stage>
        </div>

        <section className="lab-controls" aria-label="Glass controls">
          <div className="lab-head">
            <h1>Lab</h1>
            <button type="button" className="button lab-reset" onClick={handleReset}>
              Reset
            </button>
          </div>

          <dl className="lab-readout" aria-live="off">
            <div>
              <dt>Tier</dt>
              <dd>{activeTier ?? 'Waiting'}</dd>
            </div>
            <div>
              <dt>Quality</dt>
              <dd>{stats ? stats.quality : 'Waiting'}</dd>
            </div>
            <div>
              <dt>Pixel ratio</dt>
              <dd>{stats ? String(stats.pixelRatio) : 'Waiting'}</dd>
            </div>
            <div>
              <dt>Frames per second</dt>
              <dd>{fpsText}</dd>
            </div>
          </dl>

          <fieldset className="lab-fieldset">
            <legend>Preset</legend>
            <div className="lab-radios">
              {PRESET_OPTIONS.map((option) => (
                <label key={option.value} className="lab-radio">
                  <input
                    type="radio"
                    name="preset"
                    value={option.value}
                    checked={preset === option.value}
                    onChange={() => handlePresetChange(option.value)}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="lab-slider">
            <div className="lab-slider-head">
              <label htmlFor="lab-melt">Melt</label>
              <output htmlFor="lab-melt">{melt}</output>
            </div>
            <input
              id="lab-melt"
              type="range"
              min={0}
              max={140}
              step={1}
              value={melt}
              onChange={(event) => setMelt(Number(event.target.value))}
            />
          </div>

          <fieldset className="lab-fieldset">
            <legend>Tone</legend>
            <div className="lab-radios">
              <label className="lab-radio">
                <input
                  type="radio"
                  name="tone"
                  value="light"
                  checked={tone === 'light'}
                  onChange={() => setTone('light')}
                />
                Light
              </label>
              <label className="lab-radio">
                <input
                  type="radio"
                  name="tone"
                  value="dark"
                  checked={tone === 'dark'}
                  onChange={() => setTone('dark')}
                />
                Dark
              </label>
            </div>
          </fieldset>

          <div className="lab-select-row">
            <label htmlFor="lab-tier">Tier</label>
            <select
              id="lab-tier"
              value={tierChoice}
              onChange={(event) => setTierChoice(event.target.value as TierChoice)}
            >
              {TIER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>

          <div className="lab-group">
            <h2>Shape of the glass</h2>
            {SHAPE_SLIDERS.map((spec) => (
              <SliderControl key={spec.key} spec={spec} value={optics[spec.key]} onChange={handleOpticChange} />
            ))}
          </div>

          <div className="lab-group">
            <h2>Light</h2>
            {LIGHT_SLIDERS.map((spec) => (
              <SliderControl key={spec.key} spec={spec} value={optics[spec.key]} onChange={handleOpticChange} />
            ))}
          </div>

          <div className="lab-group">
            <h2>Colour and legibility</h2>
            {COLOUR_SLIDERS.map((spec) => (
              <SliderControl key={spec.key} spec={spec} value={optics[spec.key]} onChange={handleOpticChange} />
            ))}
            <div className="lab-colour">
              <label htmlFor="lab-tint">Tint</label>
              <span className="lab-colour-input">
                <output htmlFor="lab-tint">{optics.tint.toLowerCase()}</output>
                <input
                  id="lab-tint"
                  type="color"
                  value={optics.tint}
                  onChange={(event) => handleTintChange(event.target.value)}
                />
              </span>
            </div>
          </div>

          <div className="lab-code">
            <h2>Code</h2>
            <Code label="Generated code">{snippet}</Code>
          </div>
        </section>
      </div>
    </Shell>
  );
}
