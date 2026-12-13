// SPDX-License-Identifier: MIT
// Emberfall Banner — all balance data in one place: terrain, unit classes,
// the three stages (maps, rosters, objectives) and screen layout constants.
// world.js reads this; render.js and hud.js draw from it. No rules live here.

export const FIELD = { width: 1280, height: 720 };
export const BOARD = { x: 24, y: 84, tile: 56, cols: 14, rows: 10 };
export const PANEL = { x: 824, y: 84, w: 432, h: 560 };
export const STEP = 1 / 60;

// Terrain: cost to enter (Infinity = impassable on foot), defense added to
// the unit standing there, avoid = hit chance subtracted from attackers.
// A ranged unit on a hill shoots one tile farther; a fort mends its holder.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, avoid: 0 },
  'f': { name: 'Emberwood', cost: 2, def: 2, avoid: 20 },
  'h': { name: 'Hill', cost: 2, def: 1, avoid: 10, highGround: true },
  '~': { name: 'River', cost: Infinity, def: 0, avoid: 0 },
  '=': { name: 'Ford Bridge', cost: 1, def: 0, avoid: 0 },
  'F': { name: 'Banner Fort', cost: 1, def: 3, avoid: 25, mends: 4 },
  'r': { name: 'Ashen Ruin', cost: 1, def: 2, avoid: 15 },
};

// Classes: hp/atk/def/spd/move, weapon range [min,max] in Manhattan tiles,
// crit chance, and the one-line ability the HUD shows. Silhouettes differ by
// `look` (see unit-art.js): shield, bow, hat, cross, hood, axe, sting, hex,
// wings, crown.
export const CLASSES = {
  knight: { label: 'Banner Knight', look: 'shield', hp: 40, atk: 12, def: 7, spd: 5, move: 4, range: [1, 1], crit: 5,
    ability: 'Aegis Aura: adjacent allies +2 DEF' },
  archer: { label: 'Longbow Archer', look: 'bow', hp: 27, atk: 11, def: 3, spd: 8, move: 5, range: [2, 3], crit: 10,
    ability: 'Skyfall: +8 ATK vs flying · hill = +1 range' },
  mage: { label: 'Ember Mage', look: 'hat', hp: 25, atk: 14, def: 2, spd: 6, move: 4, range: [1, 2], crit: 8,
    ability: 'Emberburst: splash ½ dmg to foes beside target, ignores ½ DEF' },
  healer: { label: 'Lantern Healer', look: 'cross', hp: 27, atk: 4, def: 3, spd: 7, move: 5, range: [1, 2], crit: 0, heal: 16,
    ability: 'Mend: restore 16 HP to an ally at range 1–2' },
  scout: { label: 'Thorn Scout', look: 'hood', hp: 30, atk: 10, def: 3, spd: 11, move: 6, range: [1, 1], crit: 30,
    ability: 'Pathfinder: woods cost 1 · crits often' },
  brute: { label: 'Ashbound Brute', look: 'axe', hp: 32, atk: 11, def: 4, spd: 4, move: 4, range: [1, 1], crit: 5,
    ability: 'Heavy axe, slow feet' },
  stinger: { label: 'Cinder Stinger', look: 'sting', hp: 23, atk: 9, def: 3, spd: 10, move: 6, range: [1, 1], crit: 20,
    ability: 'Fast, and crits sting' },
  hexer: { label: 'Gloam Hexer', look: 'hex', hp: 21, atk: 11, def: 2, spd: 6, move: 4, range: [1, 2], crit: 8,
    ability: 'Hexbolts ignore ½ DEF' },
  wyvern: { label: 'Cinder Wyvern', look: 'wings', hp: 26, atk: 10, def: 3, spd: 9, move: 6, range: [1, 1], crit: 10, flying: true,
    ability: 'Flies over river and wood' },
  boss: { label: 'Warlord', look: 'crown', hp: 50, atk: 13, def: 6, spd: 7, move: 4, range: [1, 2], crit: 12,
    ability: 'Holds the fort. Defeat him to win.' },
};

// The banner party. Stats grow a little after every stage won.
export const PARTY = [
  { cls: 'knight', name: 'Ser Branna' },
  { cls: 'archer', name: 'Tilo' },
  { cls: 'mage', name: 'Maera' },
  { cls: 'healer', name: 'Ansel' },
  { cls: 'scout', name: 'Wren' },
];

// Stages: 14x10 maps. Objective 'rout' = defeat every enemy; 'boss' =
// defeat the named boss (the rest may still stand). par = turns for 3 stars.
export const STAGES = [
  {
    name: 'Stage 1 · Ember Ford',
    objective: 'rout', objectiveText: 'Rout the ashbound raiders',
    par: 6,
    intro: 'Raiders hold the ford. Cross the bridge, use the woods, and drive them off.',
    map: [
      '....ff....f...',
      '..f....hh...f.',
      '.....f....h...',
      '~~=~~~~~~.....',
      '~~=~~..f...ff.',
      '....h.....f...',
      '.f....rr......',
      '....f....hh.f.',
      '..h......f....',
      '....ff........',
    ],
    partyAt: [[2, 7], [0, 9], [3, 9], [1, 8], [4, 8]],
    foes: [
      { cls: 'brute', name: 'Ashbound Brute', at: [10, 2] },
      { cls: 'stinger', name: 'Cinder Stinger', at: [8, 4] },
      { cls: 'hexer', name: 'Gloam Hexer', at: [11, 5] },
      { cls: 'brute', name: 'Ashbound Brute', at: [12, 7] },
      { cls: 'stinger', name: 'Cinder Stinger', at: [9, 8] },
      { cls: 'wyvern', name: 'Cinder Wyvern', at: [12, 1] },
    ],
  },
  {
    name: 'Stage 2 · Ashenwood',
    objective: 'boss', objectiveText: 'Defeat Captain Rusk',
    par: 7,
    intro: 'Captain Rusk burns the old wood from his ruin. Maera’s splash loves a crowd.',
    map: [
      '.ff...ff..f...',
      'ff..h...ff..h.',
      '.f..ff.....ff.',
      '....f..rr..f..',
      '..h....rF.....',
      '.....ff....h..',
      '.ff.....ff....',
      '....h..f...ff.',
      '..f......h....',
      '.....ff....f..',
    ],
    partyAt: [[2, 8], [0, 9], [3, 9], [1, 9], [4, 8]],
    foes: [
      { cls: 'boss', name: 'Captain Rusk', at: [8, 4], hp: 42, atk: 12, def: 5 },
      { cls: 'brute', name: 'Ashbound Brute', at: [7, 3] },
      { cls: 'hexer', name: 'Gloam Hexer', at: [9, 5] },
      { cls: 'stinger', name: 'Cinder Stinger', at: [6, 6] },
      { cls: 'wyvern', name: 'Cinder Wyvern', at: [11, 2] },
      { cls: 'stinger', name: 'Cinder Stinger', at: [11, 7] },
      { cls: 'brute', name: 'Ashbound Brute', at: [12, 5] },
    ],
  },
  {
    name: 'Stage 3 · Bannerfall Keep',
    objective: 'boss', objectiveText: 'Defeat Warlord Vex Morrow',
    par: 8,
    intro: 'Vex Morrow holds the keep and the stolen banner. Take it back.',
    map: [
      '....h....h....',
      '.ff....rr...f.',
      '.....rFFr.....',
      '..f..rFFr..h..',
      '......==......',
      '.h...~==~...f.',
      '....f~==~..h..',
      '..ff..==...ff.',
      '.....f....f...',
      '.h....ff......',
    ],
    partyAt: [[2, 8], [0, 9], [3, 9], [1, 9], [4, 8]],
    foes: [
      { cls: 'boss', name: 'Warlord Vex Morrow', at: [7, 2] },
      { cls: 'brute', name: 'Keep Brute', at: [5, 3] },
      { cls: 'brute', name: 'Keep Brute', at: [8, 3] },
      { cls: 'hexer', name: 'Gloam Hexer', at: [6, 1] },
      { cls: 'hexer', name: 'Gloam Hexer', at: [8, 1] },
      { cls: 'wyvern', name: 'Cinder Wyvern', at: [11, 4] },
      { cls: 'stinger', name: 'Cinder Stinger', at: [4, 6] },
      { cls: 'stinger', name: 'Cinder Stinger', at: [10, 7] },
    ],
  },
];

export const COLORS = {
  ink: '#f3e9d2', dim: '#b8a888', panel: '#1c2438', panelEdge: '#3d4a6b',
  gold: '#f2b64f', ember: '#ff7a3c', player: '#4f9cf9', enemy: '#f0564f',
  moveTile: 'rgba(79,156,249,0.42)', attackTile: 'rgba(240,86,79,0.45)',
  healTile: 'rgba(92,214,140,0.45)', threatTile: 'rgba(186,110,255,0.30)',
};
