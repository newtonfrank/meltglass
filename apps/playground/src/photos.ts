/**
 * Every photograph on the site. All are CC0, from Wikimedia Commons; `CREDITS.md` lists the sources.
 * The wall shows them in this order, so neighbours were chosen to differ in colour and scale.
 */
export interface Photo {
  id: string;
  title: string;
  by: string;
  /** Page on Wikimedia Commons. */
  source: string;
  width: number;
  height: number;
  /** Shape of its tile on the wall, width over height. */
  tile: number;
  /** Average colour, shown while the picture loads. */
  colour: string;
  small: string;
  large: string;
}

const photo = (id: string, title: string, by: string, file: string, width: number, height: number, tile: number, colour: string): Photo => ({
  id, title, by, width, height, tile, colour,
  source: `https://commons.wikimedia.org/wiki/File:${file}`, small: `/photos/${id}-560.webp`, large: `/photos/${id}.webp`,
});

export const photos = {
  curve: photo('curve', 'Curved facade', 'Samuel Zeller', 'Abstract_spiral_pattern_(Unsplash).jpg', 1920, 1280, 1.5, '#4c4c4c'),
  lake: photo('lake', 'Mountain lake', 'Ezra Jeffrey', 'The_Wind_off_the_mountain_(Unsplash).jpg', 1920, 2890, 0.72, '#496872'),
  branch: photo('branch', 'Branch against the sky', 'Anton Darius / Sollers', 'Anton_Darius_-_Sollers_2017-04-30_(Unsplash).jpg', 1920, 2400, 0.8, '#799ca2'),
  rooftiles: photo('rooftiles', 'Broken roof tiles', 'W.carter', 'Broken_red_roof_tiles_3.jpg', 1920, 1280, 1.25, '#9d5541'),
  frames: photo('frames', 'High Trestle bridge', 'Tony Webster', 'High_Trestle_Trail_Bridge,_Madrid,_Iowa,_United_States_(Unsplash_F9o7u-CnDJk).jpg', 1920, 1280, 1.5, '#02344d'),
  dunes: photo('dunes', 'Ridges of sand', 'Andrew DesLauriers', 'Lonely_Desert_Hike_(Unsplash).jpg', 1920, 1870, 1, '#7d777c'),
  veins: photo('veins', 'Veined leaves', 'Paweł Wiśniewski', 'Green_and_white_leaf_pattern_(Unsplash).jpg', 1920, 1272, 1.4, '#3a4c46'),
  steel: photo('steel', 'Steel beams', 'Marco Krenn', 'Steel_architecture_in_prag_(Unsplash).jpg', 1920, 1272, 0.8, '#b6b6b6'),
  huts: photo('huts', 'Boat huts', 'W.carter', 'Beach_huts_at_St%C3%A5ngehuvud_3.jpg', 1920, 1080, 1.5, '#79666a'),
  fruit: photo('fruit', 'Pineapple and squash', 'Pumpkins', 'Fruit_collection_(Unsplash).jpg', 1920, 1280, 1.2, '#569381'),
  matterhorn: photo('matterhorn', 'Matterhorn at sunset', 'Sam Ferrara', 'Matterhorn_sunset_2016_(Unsplash).jpg', 1920, 1280, 1.5, '#906c75'),
  stairs: photo('stairs', 'Circular staircase', 'Wilfredo Rodríguez', 'Circular_staircase_of_the_Vatican_Museums_02.jpg', 1920, 1280, 1, '#666664'),
  shallows: photo('shallows', 'Clear shallows', 'Yiorgos Theo', 'Yiorgos_Theo_2014_(Unsplash).png', 1920, 1200, 1.5, '#63a0ad'),
  gazania: photo('gazania', 'Gazania', 'Wilfredo Rodríguez', 'Gazania_krebsiana,_Quebec_city,_Quebec,_Canada_131.jpg', 1920, 1322, 1, '#e9790a'),
  wedge: photo('wedge', 'Concrete wedge', 'Eric Karim Cornelis', 'Exploring_Amsterdams_Architecture._(Unsplash).jpg', 1920, 1280, 1.33, '#b3bbcd'),
  leaf: photo('leaf', 'Leaf, close up', 'Vadim Gromov', 'Leaf_texture_in_macro_(Unsplash).jpg', 1920, 1280, 0.8, '#767e2a'),
  namib: photo('namib', 'Namib desert', 'Keith Hardy', 'Namib_Desert,_Namibia_(Unsplash).jpg', 1920, 1286, 1.5, '#b59c87'),
  tower: photo('tower', 'Reservoir tower', 'Jebulon', 'Watch_tower_of_the_dam,_Embalse_de_los_Bermejales,_Andalusia,_Spain.jpg', 1920, 2886, 0.7, '#3b9baf'),
  table: photo('table', 'Table Mountain', 'Bruno Wolff', 'Table_Mountain_(Unsplash).jpg', 1920, 1276, 1.25, '#6b6965'),
  marmolada: photo('marmolada', 'Marmolada', 'Marco Bonomo', 'Marmolada,_Italy.jpg', 1920, 1280, 1.4, '#757f99'),
} as const satisfies Record<string, Photo>;

export const wallPhotos: readonly Photo[] = Object.values(photos);
