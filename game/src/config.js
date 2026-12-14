// Ashen Banner Tactics — data tables: classes, terrain and the three campaign maps.
// Everything here is original: names, numbers and maps were written for this game.

export const COLS = 11;
export const ROWS = 8;

// Terrain legend used by the map strings below.
//   . plain    f forest   h hill    r river   b bridge   F fort    e ember crack
export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, def: 0, avoid: 0, passable: true },
  f: { name: 'Forest', cost: 2, def: 2, avoid: 15, passable: true },
  h: { name: 'Hill', cost: 2, def: 1, avoid: 10, passable: true, highGround: true },
  r: { name: 'River', cost: 99, def: 0, avoid: 0, passable: false },
  b: { name: 'Bridge', cost: 1, def: 0, avoid: 0, passable: true },
  F: { name: 'Fort', cost: 1, def: 3, avoid: 10, passable: true, heals: 4 },
  e: { name: 'Ember crack', cost: 1, def: 0, avoid: 0, passable: true, burns: 3 },
};

// Unit classes. range is [min, max] in Manhattan tiles. spd sets the initiative
// queue order (higher acts earlier each round). ability is the Q-key special.
export const CLASSES = {
  knight: {
    label: 'Knight', glyph: 'K', hp: 38, atk: 12, def: 6, move: 4, range: [1, 1], spd: 5,
    color: '#3f7fbf', accent: '#cfe6ff', weapon: 'sword',
    ability: { name: 'Shield Wall', desc: '+5 DEF until next turn', cooldown: 3 },
    blurb: 'Armoured front line. Holds bridges and forts.',
  },
  archer: {
    label: 'Archer', glyph: 'A', hp: 26, atk: 11, def: 3, move: 4, range: [2, 3], spd: 8,
    color: '#3f9e57', accent: '#d8ffd2', weapon: 'bow',
    ability: { name: 'Piercing Shot', desc: 'Ignores DEF, +2 damage', cooldown: 3 },
    blurb: 'Shoots over the front line. Deadly from a hill.',
  },
  mage: {
    label: 'Ember Mage', glyph: 'M', hp: 24, atk: 14, def: 2, move: 3, range: [1, 2], spd: 6,
    color: '#b04fd6', accent: '#f3d9ff', weapon: 'staff',
    ability: { name: 'Ember Nova', desc: 'Splash: 5 dmg to neighbours', cooldown: 4 },
    blurb: 'Fragile, but melts armour with raw ember.',
  },
  cleric: {
    label: 'Cleric', glyph: 'C', hp: 28, atk: 8, def: 3, move: 4, range: [1, 2], spd: 7,
    color: '#e0a83c', accent: '#fff3cf', weapon: 'mace',
    ability: { name: 'Mend', desc: 'Heal an ally for 12 HP', cooldown: 2 },
    blurb: 'Keeps the banner standing. Mend before you swing.',
  },
  scout: {
    label: 'Scout', glyph: 'S', hp: 28, atk: 10, def: 3, move: 6, range: [1, 1], spd: 10,
    color: '#2aa8a0', accent: '#d2fff9', weapon: 'dagger',
    ability: { name: 'Dash', desc: 'Move again after acting', cooldown: 3 },
    blurb: 'Fastest feet on the field. Strikes first, slips away.',
  },
  brute: {
    label: 'Cinder Brute', glyph: 'B', hp: 34, atk: 11, def: 4, move: 3, range: [1, 1], spd: 4,
    color: '#c0453a', accent: '#ffd9d2', weapon: 'axe',
    ability: { name: 'Smash', desc: '+4 damage, once in a while', cooldown: 3 },
    blurb: 'A wall of ash and muscle.',
  },
  hexer: {
    label: 'Ash Hexer', glyph: 'H', hp: 21, atk: 11, def: 2, move: 3, range: [1, 2], spd: 6,
    color: '#8a3a5c', accent: '#ffd2e6', weapon: 'staff',
    ability: { name: 'Hex Bolt', desc: 'Ignores half DEF', cooldown: 3 },
    blurb: 'Whispers curses through the smoke.',
  },
  stalker: {
    label: 'Stalker', glyph: 'T', hp: 23, atk: 9, def: 3, move: 5, range: [1, 1], spd: 9,
    color: '#6b4a8f', accent: '#e4d2ff', weapon: 'dagger',
    ability: { name: 'Ambush', desc: '+3 damage from forest', cooldown: 3 },
    blurb: 'You see the knife a moment too late.',
  },
  warlord: {
    label: 'Cinder Warlord', glyph: 'W', hp: 44, atk: 13, def: 6, move: 4, range: [1, 1], spd: 6,
    color: '#7a1f1f', accent: '#ffb3a3', weapon: 'sword',
    ability: { name: 'War Cry', desc: '+4 damage when hurt', cooldown: 3 },
    blurb: 'The banner of ash itself. Bring him down.',
  },
};

// The five Ember Wardens the player commands, in roster order.
export const ROSTER = [
  { name: 'Bram', cls: 'knight' },
  { name: 'Wren', cls: 'archer' },
  { name: 'Sable', cls: 'mage' },
  { name: 'Odile', cls: 'cleric' },
  { name: 'Fenn', cls: 'scout' },
];

// Three maps. Terrain rows top-to-bottom; spawns are [col, row].
export const MAPS = [
  {
    name: 'Ford of Cinders',
    objective: 'Defeat the Cinder Host at the ford',
    terrain: [
      '..f...r.f..',
      '.f.h..r..f.',
      '....f.r.h..',
      '..h...b...F',
      '.f....b.f..',
      '....h.r....',
      '.f....r..h.',
      '..f...r.f..',
    ],
    player: [[1, 3], [0, 2], [0, 5], [1, 5], [2, 4]],
    enemy: [
      { name: 'Ghor', cls: 'brute', at: [8, 3] },
      { name: 'Vex', cls: 'hexer', at: [9, 2] },
      { name: 'Mire', cls: 'stalker', at: [8, 5] },
      { name: 'Doss', cls: 'brute', at: [9, 4] },
      { name: 'Ilsa', cls: 'hexer', at: [10, 6] },
      { name: 'Rusk', cls: 'stalker', at: [7, 1] },
    ],
  },
  {
    name: 'The Emberwood',
    objective: 'Burn through the ambush in the trees',
    terrain: [
      'f.f..h..f.f',
      '.ff.f..ff..',
      '..f.ee.f.h.',
      'h..f..f..f.',
      '.f..ee..ff.',
      '..ff.f..f..',
      '.h..f.ff.f.',
      'f..f..h..F.',
    ],
    player: [[0, 3], [1, 2], [0, 5], [1, 6], [2, 4]],
    enemy: [
      { name: 'Mire', cls: 'stalker', at: [8, 2] },
      { name: 'Rusk', cls: 'stalker', at: [9, 5] },
      { name: 'Vex', cls: 'hexer', at: [9, 3] },
      { name: 'Ghor', cls: 'brute', at: [7, 4] },
      { name: 'Ilsa', cls: 'hexer', at: [10, 1] },
      { name: 'Doss', cls: 'brute', at: [8, 6] },
      { name: 'Sorn', cls: 'stalker', at: [6, 1] },
    ],
  },
  {
    name: 'Ashen Keep',
    objective: 'Topple the Cinder Warlord at his keep',
    terrain: [
      '..h..FF..h.',
      '.f...FF..f.',
      '....e..e...',
      '.h..f..f.h.',
      '....e..e...',
      '.f...hh..f.',
      '..h......h.',
      '.f...FF..f.',
    ],
    player: [[4, 7], [3, 6], [6, 7], [5, 6], [7, 6]],
    enemy: [
      { name: 'Kaiz', cls: 'warlord', at: [5, 1] },
      { name: 'Ghor', cls: 'brute', at: [4, 2] },
      { name: 'Doss', cls: 'brute', at: [6, 2] },
      { name: 'Vex', cls: 'hexer', at: [3, 1] },
      { name: 'Ilsa', cls: 'hexer', at: [7, 1] },
      { name: 'Mire', cls: 'stalker', at: [2, 4] },
      { name: 'Rusk', cls: 'stalker', at: [8, 4] },
    ],
  },
];

export const HELP_LINES = [
  'Each round, every unit acts once in initiative order (fastest first).',
  'Click a blue tile to move, then click a red-ringed enemy to attack.',
  'Forest +2 DEF, hill +1 DEF and +1 range for archers, fort heals 4 HP.',
  'Ember cracks burn for 3 HP at the start of a unit\u2019s turn.',
  'Q uses the special ability. E waits. Esc cancels. Tab cycles targets.',
  'Keyboard: arrows/WASD move the cursor, Enter confirms, H help, M mute.',
  'Win by defeating every enemy. Lose if all five Wardens fall.',
];
