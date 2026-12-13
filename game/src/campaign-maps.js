// The three campaign maps of Emberline Wardens. Terrain letters:
// . plain   F forest cover   H high ground   R ruin (blocks shots)
// ~ river   L lava           S shrine (hold point on map two)
export const MAP_WIDTH = 10;
export const MAP_HEIGHT = 8;

export const CAMPAIGN_MAPS = [
  {
    id: 'ashford-crossing',
    name: 'Map 1 · Ashford Crossing',
    objective: 'Defeat every raider on the crossing',
    intro: 'Raiders hold the far bank. Use the forest for cover and the hill for range.',
    rows: [
      '..F....F..',
      '.F..RR...H',
      '....RR..F.',
      'H...~~..F.',
      '..F.~~....',
      '.F..~~.HH.',
      '....~~....',
      '..H....F..',
    ],
    heroes: [
      { kind: 'warden', x: 1, y: 3 },
      { kind: 'archer', x: 0, y: 2 },
      { kind: 'pyro', x: 0, y: 5 },
      { kind: 'scout', x: 1, y: 6 },
    ],
    enemies: [
      { kind: 'brute', x: 7, y: 3 },
      { kind: 'stinger', x: 8, y: 5 },
      { kind: 'hexer', x: 9, y: 2 },
      { kind: 'hound', x: 6, y: 6 },
      { kind: 'stinger', x: 8, y: 1 },
    ],
  },
  {
    id: 'shrine-of-embers',
    name: 'Map 2 · Shrine of Embers',
    objective: 'Hold the shrine (S) for 3 rounds — or defeat everyone',
    intro: 'Stand a hero on the glowing shrine at the end of each enemy phase.',
    rows: [
      '.F...LL...',
      '...R.LL.F.',
      '..F..R....',
      '....FS..H.',
      '.H...F....',
      '....R..F..',
      '.F..R...H.',
      '...LL...F.',
    ],
    heroes: [
      { kind: 'warden', x: 1, y: 4 },
      { kind: 'archer', x: 0, y: 3 },
      { kind: 'pyro', x: 0, y: 6 },
      { kind: 'scout', x: 2, y: 5 },
    ],
    enemies: [
      { kind: 'brute', x: 7, y: 3 },
      { kind: 'hound', x: 8, y: 5 },
      { kind: 'hexer', x: 9, y: 4 },
      { kind: 'stinger', x: 7, y: 1 },
      { kind: 'hound', x: 8, y: 2 },
      { kind: 'stinger', x: 6, y: 6 },
    ],
  },
  {
    id: 'the-ashen-throne',
    name: 'Map 3 · The Ashen Throne',
    objective: 'Defeat Brakka the Ashen and her guard',
    intro: 'Brakka hits like a falling gate. Mark her, shield the front line, mind the lava.',
    rows: [
      '..F..LL.H.',
      '.H...LL...',
      '....R...F.',
      '.F..R..HH.',
      '....~~....',
      '..F.~~.R..',
      '.H..~~..F.',
      '....~~....',
    ],
    heroes: [
      { kind: 'warden', x: 1, y: 3 },
      { kind: 'archer', x: 0, y: 2 },
      { kind: 'pyro', x: 0, y: 5 },
      { kind: 'scout', x: 1, y: 6 },
    ],
    enemies: [
      { kind: 'boss', x: 8, y: 3 },
      { kind: 'brute', x: 7, y: 5 },
      { kind: 'hexer', x: 9, y: 1 },
      { kind: 'hound', x: 6, y: 2 },
      { kind: 'stinger', x: 7, y: 6 },
      { kind: 'hound', x: 6, y: 5 },
    ],
  },
];

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) return 'R';
  return map.rows[y][x];
}

export function shrineTileOf(map) {
  for (let y = 0; y < MAP_HEIGHT; y++)
    for (let x = 0; x < MAP_WIDTH; x++)
      if (map.rows[y][x] === 'S') return { x, y };
  return null;
}
