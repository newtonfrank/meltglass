export type PropRow = readonly [name: string, type: string, fallback: string, text: string];
export interface ComponentMeta {
  slug: string;
  name: string;
  /** One line for cards, search and the page description. */
  summary: string;
  /** Files to copy from `components/glass`, the component itself first. */
  files: readonly string[];
  icons: boolean;
  props: readonly PropRow[];
  keys: readonly (readonly [keys: string, action: string])[];
  note: string;
}

const both = (name: string) => [`${name}.tsx`, `${name}.css`];

export const components: readonly ComponentMeta[] = [
  {
    slug: 'control-centre', name: 'Control centre', summary: 'Toggles, round shortcuts and sliders, each on its own piece of glass.',
    files: [...both('control-centre'), ...both('controls')], icons: false,
    props: [
      ['tiles', 'ControlTile[]', 'required', 'Wide toggles with a name, an icon and a status.'],
      ['shortcuts', 'ControlTile[]', '[]', 'Round toggles with only an icon. The name is read by screen readers.'],
      ['levels', 'ControlLevel[]', '[]', 'Sliders from 0 to 1, with a value and an onChange each.'],
      ['onToggle', '(name, on) => void', 'none', 'Runs when a tile or shortcut is switched.'],
    ],
    keys: [['Tab', 'Moves between toggles and sliders'], ['Space or Enter', 'Switches a toggle'], ['Arrow keys', 'Move a slider']],
    note: 'Every tile is in one merge group, so a tile that swells under the pointer joins the one beside it.',
  },
  {
    slug: 'player', name: 'Music player', summary: 'Transport controls with a queue that pulls out of the card.',
    files: both('player'), icons: true,
    props: [
      ['tracks', 'Track[]', 'required', 'Title, artist, cover image and length in seconds.'],
      ['queue', 'boolean', 'true', 'Adds a button that opens the list of tracks.'],
      ['startAt', 'number', '0', 'Where the first track starts, in seconds.'],
      ['onChange', '({ index, playing }) => void', 'none', 'Runs when the track changes or playback starts or stops.'],
      ['onSeek', '(seconds) => void', 'none', 'Runs when the visitor moves the position.'],
    ],
    keys: [['Tab', 'Moves between the controls'], ['Space or Enter', 'Presses a button'], ['Arrow keys', 'Move the position']],
    note: 'The player is silent: it draws the controls and keeps time. Connect onChange and onSeek to your own audio.',
  },
  {
    slug: 'dock', name: 'Dock', summary: 'Icons swell as you pass and join their neighbours when they touch.',
    files: both('dock'), icons: false,
    props: [
      ['items', 'DockItem[]', 'required', 'A name and an icon for each button.'],
      ['label', 'string', "'Dock'", 'Names the dock for screen readers.'],
      ['defaultOpen', 'string', 'first item', 'The item that starts out marked as open.'],
      ['onOpen', '(name) => void', 'none', 'Runs when an icon is pressed.'],
    ],
    keys: [['Left and Right', 'Move between icons'], ['Home and End', 'Go to the first or last icon'], ['Space or Enter', 'Opens the icon']],
    note: 'On phones the icons swell less, so the row still fits.',
  },
  {
    slug: 'search', name: 'Search', summary: 'Results drop out of the field as you type.',
    files: both('search'), icons: true,
    props: [
      ['items', 'SearchItem[]', 'required', 'A name, with an optional hint and icon.'],
      ['label', 'string', 'required', 'Names the field for screen readers.'],
      ['placeholder', 'string', 'none', 'Shown while the field is empty.'],
      ['limit', 'number', '5', 'Most results shown at once.'],
      ['onSelect', '(item) => void', 'none', 'Runs when a result is chosen.'],
    ],
    keys: [['Up and Down', 'Move through the results'], ['Enter', 'Chooses the marked result'], ['Escape', 'Closes the results, then clears the field']],
    note: 'It follows the ARIA combobox pattern, so focus stays in the field and the marked result is announced.',
  },
  {
    slug: 'menu', name: 'Menu', summary: 'A list that melts out of its button.',
    files: both('menu'), icons: true,
    props: [
      ['label', 'string', 'required', 'The text on the button.'],
      ['items', 'MenuItem[]', 'required', 'A name, an optional icon and an onSelect for each row.'],
    ],
    keys: [['Down, Enter or Space', 'Opens the menu on its first item'], ['Up', 'Opens it on its last item'], ['Home and End', 'Go to the first or last item'], ['Escape', 'Closes it and returns to the button']],
    note: 'It follows the ARIA menu button pattern, and a press anywhere else closes it.',
  },
  {
    slug: 'speed-dial', name: 'Speed dial', summary: 'One round button that pours out a few actions.',
    files: both('speed-dial'), icons: true,
    props: [
      ['label', 'string', 'required', 'Names the button for screen readers.'],
      ['actions', 'DialAction[]', 'required', 'A name, an icon and an onSelect for each action. Three or four work best.'],
    ],
    keys: [['Space or Enter', 'Opens or closes the actions'], ['Tab', 'Moves through the open actions'], ['Escape', 'Closes them and returns to the button']],
    note: 'The springs get softer from bottom to top, which is why the drops leave one after another.',
  },
  {
    slug: 'notifications', name: 'Notifications', summary: 'One pile that pulls apart into separate messages.',
    files: both('notifications'), icons: true,
    props: [
      ['notices', 'Notice[]', 'required', 'An id, a title, a line of text and an image.'],
      ['label', 'string', "'Notifications'", 'Names the group for screen readers.'],
      ['onDismiss', '(id) => void', 'none', 'Runs when a message is dismissed.'],
    ],
    keys: [['Tab', 'Moves between the open messages'], ['Space or Enter', 'Opens the pile or dismisses a message']],
    note: 'After a message is dismissed, focus moves to the next one and the number left is announced.',
  },
  {
    slug: 'tab-bar', name: 'Tab bar', summary: 'The highlight stretches toward the tab you point at.',
    files: both('tabs'), icons: false,
    props: [
      ['items', 'string[]', 'required', 'The text of each tab.'],
      ['label', 'string', 'required', 'Names the bar for screen readers.'],
      ['defaultValue', 'string', 'first item', 'The tab that starts out chosen.'],
      ['onChange', '(item) => void', 'none', 'Runs when a tab is chosen.'],
    ],
    keys: [['Tab', 'Moves between the tabs, and the highlight follows'], ['Space or Enter', 'Chooses a tab']],
    note: 'The edge that leads is on a stiffer spring than the edge that follows. That difference is the stretch.',
  },
  {
    slug: 'controls', name: 'Slider and switch', summary: 'Native inputs with a knob that turns to clear glass while you hold it.',
    files: both('controls'), icons: false,
    props: [
      ['label', 'string', 'required', 'Visible text, also used by screen readers.'],
      ['value', 'number', 'required', 'GlassSlider: the current value.'],
      ['min, max, step', 'number', '0, 1, 0.01', 'GlassSlider: the range and how finely it moves.'],
      ['format', '(value) => string', 'percent', 'GlassSlider: turns the value into the text beside the label.'],
      ['checked', 'boolean', 'required', 'GlassSwitch: whether it is on.'],
      ['onChange', '(next) => void', 'required', 'Runs with the new number or boolean.'],
    ],
    keys: [['Arrow keys', 'Move the slider'], ['Home and End', 'Go to the lowest or highest value'], ['Space', 'Flips the switch']],
    note: 'The real input sits on top, invisible, so touch, keyboard and forms behave as they always do.',
  },
  {
    slug: 'video-controls', name: 'Video controls', summary: 'Play and scrub a video that bends under its own controls.',
    files: both('video'), icons: true,
    props: [['video', 'HTMLVideoElement | null', 'required', 'The video these control, or null until it is on the page.']],
    keys: [['Space or Enter', 'Plays or pauses'], ['Arrow keys', 'Move the position']],
    note: 'The stage draws each frame while the video plays and stops drawing when it is paused.',
  },
  {
    slug: 'drops', name: 'Merging drops', summary: 'Drag one drop into another and they become one.',
    files: both('drops'), icons: false,
    props: [
      ['name', 'string', 'required', 'Names the drop for screen readers.'],
      ['style', '{ width, height, left, top }', 'required', 'Its size and where it starts. Any CSS lengths.'],
      ['group', 'string', "'drops'", 'Drops with the same group join.'],
      ['melt', 'number', '78', 'How far apart two drops start to join, in pixels.'],
    ],
    keys: [['Arrow keys', 'Move the focused drop']],
    note: 'The useSpringDrag hook in the same file makes any positioned element draggable this way.',
  },
  {
    slug: 'lens', name: 'Live HTML lens', summary: 'Bends a working web page, which you can still click and type in.',
    files: both('lens'), icons: false,
    props: [],
    keys: [['Arrow keys', 'Move the lens, once its button has focus']],
    note: 'Bending live HTML needs a browser with HTML-in-Canvas. It was tested in Chrome 159. Other browsers show a frosted lens instead.',
  },
];
