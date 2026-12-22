import { useEffect, useRef, useState, type ComponentType } from 'react';
import { GlassPanel } from '@meltglass/react';
import { Spring } from 'meltglass';
import { Airplay, Bluetooth, Camera, FileText, Flashlight, Heart, Images, Map, MapPin, MicOff, Moon, Mountain, RotateCcw, Search, Share, Sun, Wifi, ZoomIn, ZoomOut } from 'lucide-react';
import { liquid, useReducedMotion } from '@/lib/glass';
import { photos, wallPhotos } from '../photos.js';
import { LivePhoto, plainView, type View } from '../ui/LivePhoto.js';
import { PhotoStage, usePhotoScene, usePrints } from '../ui/PhotoStage.js';
import { ControlCentre } from './glass/control-centre.js';
import { GlassSlider, GlassSwitch } from './glass/controls.js';
import { Dock } from './glass/dock.js';
import { Drop } from './glass/drops.js';
import { Lens } from './glass/lens.js';
import { GlassMenu } from './glass/menu.js';
import { Notifications } from './glass/notifications.js';
import { Player, type Track } from './glass/player.js';
import { GlassSearch } from './glass/search.js';
import { SpeedDial } from './glass/speed-dial.js';
import { TabBar } from './glass/tabs.js';
import { VideoControls } from './glass/video.js';
import '../styles/demos.css';

const covers = [photos.shallows, photos.rooftiles, photos.table, photos.dunes];
const artist = 'The Long Exposures';
export const tracks: readonly Track[] = [
  { title: 'Low Tide', length: 222 }, { title: 'Terracotta', length: 187 }, { title: 'Cape Morning', length: 254 }, { title: 'Long Way Round', length: 201 },
].map((track, i) => ({ ...track, artist, cover: covers[i]!.small }));

export const dockItems = [
  { name: 'Library', Icon: Images }, { name: 'Search', Icon: Search }, { name: 'Camera', Icon: Camera },
  { name: 'Places', Icon: Map }, { name: 'Favourites', Icon: Heart }, { name: 'Shared', Icon: Share },
];

/** Brightness runs 0 to 1 on the panel and 0.5 to 1.3 on the photo. */
const exposure = (level: number) => 0.5 + level * 0.8;
export const startLevel = 0.625;

/** The control centre, with its brightness and zoom acting on the photo behind it. */
export function PhotoControls({ view, onChange }: { view: View; onChange(next: View): void }) {
  return (
    <ControlCentre
      tiles={[{ name: 'Wi-Fi', Icon: Wifi, on: true, status: ['Home', 'Off'] }, { name: 'Bluetooth', Icon: Bluetooth, on: true }]}
      shortcuts={[{ name: 'Focus', Icon: Moon, on: true }, { name: 'Torch', Icon: Flashlight }, { name: 'Mute microphone', Icon: MicOff }, { name: 'Screen mirroring', Icon: Airplay }]}
      levels={[
        { name: 'Brightness', value: (view.brightness - 0.5) / 0.8, onChange: (level) => onChange({ ...view, brightness: exposure(level) }) },
        { name: 'Zoom', value: view.zoom - 1, onChange: (level) => onChange({ ...view, zoom: 1 + level }) },
      ]}
    />
  );
}

function ControlCentreDemo() {
  const [view, setView] = useState(plainView);
  return (
    <PhotoStage className="demo" photo={photos.matterhorn} scene={[photos.matterhorn.large]}>
      <LivePhoto photo={photos.matterhorn} view={view} />
      <PhotoControls view={view} onChange={setView} />
    </PhotoStage>
  );
}

interface Now { index: number; playing: boolean }

/** The current track's picture. It drifts while music plays, so you can watch the glass bend it. */
function Pictures({ index, playing }: Now) {
  const scene = usePhotoScene();
  const still = useReducedMotion();
  const drift = useRef(0);
  const shown = useRef({ current: index, previous: index });
  const fade = useRef(new Spring(1, { stiffness: 60, damping: 16 }));
  const { marker, refresh } = usePrints((dt, size) => {
    if (shown.current.current !== index) {
      shown.current = { current: index, previous: shown.current.current };
      fade.current.value = still ? 1 : 0;
      fade.current.target = 1;
    }
    const fading = fade.current.step(dt);
    if (playing && !still) drift.current += dt;
    if (!scene) return { prints: null, moving: fading };
    const placed = { rect: { x: 0, y: 0, ...size }, zoom: 1.18, shiftX: Math.sin(drift.current / 9), shiftY: Math.sin(drift.current / 13) };
    return {
      prints: [{ src: covers[shown.current.previous]!.large, ...placed }, { src: covers[index]!.large, ...placed, opacity: Math.min(1, fade.current.value) }],
      moving: fading || (playing && !still),
    };
  });
  useEffect(refresh, [index, playing]);
  return marker;
}

function PlayerDemo() {
  const [now, setNow] = useState<Now>({ index: 0, playing: false });
  return (
    <PhotoStage className="demo demo-player" photo={covers[now.index]!} scene={covers.map(({ large }) => large)}>
      <Pictures {...now} />
      <Player tracks={tracks} startAt={48} onChange={setNow} />
    </PhotoStage>
  );
}

const places = wallPhotos.map(({ title, by }) => ({ name: title, hint: by, Icon: Mountain }));
function SearchDemo() {
  const [photo, setPhoto] = useState(wallPhotos.find(({ id }) => id === 'marmolada')!);
  return (
    <PhotoStage className="demo demo-top" photo={photo}>
      <GlassSearch items={places} label="Find a photo" placeholder="Find a photo, such as leaf" onSelect={({ name }) => setPhoto(wallPhotos.find(({ title }) => title === name) ?? photo)} />
    </PhotoStage>
  );
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
function MenuDemo() {
  const [view, setView] = useState(plainView);
  const zoom = (by: number) => setView((now) => ({ ...now, zoom: clamp(now.zoom + by, 1, 2.4) }));
  const light = (by: number) => setView((now) => ({ ...now, brightness: clamp(now.brightness + by, 0.55, 1.45) }));
  return (
    <PhotoStage className="demo demo-menu" photo={photos.fruit} scene={[photos.fruit.large]}>
      <LivePhoto photo={photos.fruit} view={view} />
      <GlassMenu
        label="Adjust photo"
        items={[
          { name: 'Zoom in', Icon: ZoomIn, onSelect: () => zoom(0.35) }, { name: 'Zoom out', Icon: ZoomOut, onSelect: () => zoom(-0.35) },
          { name: 'Brighter', Icon: Sun, onSelect: () => light(0.15) }, { name: 'Darker', Icon: Moon, onSelect: () => light(-0.15) },
          { name: 'Reset', Icon: RotateCcw, onSelect: () => setView(plainView) },
        ]}
      />
    </PhotoStage>
  );
}

function SpeedDialDemo() {
  const [added, setAdded] = useState('');
  const add = (what: string) => () => setAdded(what);
  return (
    <PhotoStage className="demo demo-corner" photo={photos.namib}>
      <SpeedDial label="Add" actions={[{ name: 'Note', Icon: FileText, onSelect: add('Note') }, { name: 'Photo', Icon: Camera, onSelect: add('Photo') }, { name: 'Place', Icon: MapPin, onSelect: add('Place') }]} />
      <p role="status" className="visually-hidden">{added && `${added} added`}</p>
    </PhotoStage>
  );
}

const notices = [
  { id: 'share', title: 'Marta shared 14 photos', text: 'Table Mountain, yesterday', image: photos.table.small },
  { id: 'comment', title: 'New comment from Ilse', text: '“Which hut is yours?”', image: photos.huts.small },
  { id: 'backup', title: 'Backup finished', text: '212 photos are safe', image: photos.leaf.small },
];

function ControlsDemo() {
  const [view, setView] = useState(plainView);
  return (
    <PhotoStage className="demo" photo={photos.gazania} scene={[photos.gazania.large]}>
      <LivePhoto photo={photos.gazania} view={view} />
      <GlassPanel className="controls-panel" role="group" aria-label="Photo settings" {...liquid(0.49)} shape={{ type: 'rect', radius: 28 }}>
        <GlassSlider label="Brightness" min={0.6} max={1.3} value={view.brightness} onChange={(brightness) => setView({ ...view, brightness })} />
        <GlassSlider label="Zoom" min={1} max={2} value={view.zoom} onChange={(zoom) => setView({ ...view, zoom })} />
        <GlassSwitch label="Slow pan" checked={view.drift} onChange={(drift) => setView({ ...view, drift })} />
      </GlassPanel>
    </PhotoStage>
  );
}

function VideoDemo() {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [ready, setReady] = useState(false);
  // The first picture may have loaded before this page was ready to listen for it.
  useEffect(() => { if (video && video.readyState >= 2) setReady(true); }, [video]);
  return (
    <PhotoStage className="demo demo-low" backdrop={video && ready ? { type: 'video', element: video } : { type: 'image', src: '/video/falls.webp' }}>
      <video ref={setVideo} className="video-picture" src="/video/falls.mp4" poster="/video/falls.webp" muted playsInline preload="metadata" aria-label="Como Falls, Minnesota. No sound." onLoadedData={() => setReady(true)} />
      <VideoControls video={video} />
    </PhotoStage>
  );
}

const size = (px: number) => `clamp(48px, ${(px / 8).toFixed(1)}cqw, ${px}px)`;

/** Ordinary HTML. Nothing in here knows about the glass. */
function Specimen() {
  const [count, setCount] = useState(0);
  return (
    <div className="specimen">
      <h2>This text is still a web page</h2>
      <p>You can select it, search for it or translate it while the lens bends it.</p>
      <div>
        <button type="button" onClick={() => setCount(count + 1)}>Pressed {count} {count === 1 ? 'time' : 'times'}</button>
        <label>Your name <input type="text" autoComplete="off" placeholder="Type under the lens" /></label>
      </div>
    </div>
  );
}

export const demos: Record<string, ComponentType> = {
  'control-centre': ControlCentreDemo,
  player: PlayerDemo,
  dock: () => <PhotoStage className="demo demo-low" photo={photos.marmolada}><Dock items={dockItems} /></PhotoStage>,
  search: SearchDemo,
  menu: MenuDemo,
  'speed-dial': SpeedDialDemo,
  notifications: () => <PhotoStage className="demo" photo={photos.tower}><Notifications notices={notices} /></PhotoStage>,
  'tab-bar': () => <PhotoStage className="demo" photo={photos.table}><TabBar label="Photo sections" items={['Library', 'Albums', 'Places', 'Shared']} /></PhotoStage>,
  controls: ControlsDemo,
  'video-controls': VideoDemo,
  drops: () => (
    <PhotoStage className="demo" photo={photos.stairs}>
      <Drop name="Large drop" style={{ width: size(190), height: size(190), left: '20%', top: '34%' }} />
      <Drop name="Long drop" style={{ width: size(260), height: size(104), left: '31%', top: '20%' }} />
      <Drop name="Medium drop" style={{ width: size(138), height: size(138), left: '50%', top: '40%' }} />
      <Drop name="Small drop" style={{ width: size(84), height: size(84), left: '68%', top: '66%' }} />
    </PhotoStage>
  ),
  lens: () => <PhotoStage className="demo-paper" backdrop={{ type: 'html', content: <Specimen /> }}><Lens /></PhotoStage>,
};
