// SPDX-License-Identifier: MIT
// Screenshot scenes behind ?shot=cover|forecast|boss|victory. Each stages a
// real moment of the game — same world, same rules, same renderer — with a
// seeded battle already under way, so the frame is honest and repeatable.

import { PHASE } from './world.js';

function place(world, name, x, y, hp, acted = false) {
  const u = world.units.find((unit) => unit.name === name && !unit.placed);
  u.placed = true;
  u.x = x; u.y = y; u.px = x; u.py = y; u.fromX = x; u.fromY = y;
  if (hp != null) u.hp = hp;
  u.acted = acted;
  return u;
}

export function stageShot(name, world) {
  world.units.forEach((u) => { u.placed = false; });
  if (name === 'forecast') {
    // Stage 2: Maera lines up an Emberburst on Captain Rusk in his fort,
    // splash foes beside him, forecast card open.
    world.growth = 1;
    world.loadStage(1);
    world.units.forEach((u) => { u.placed = false; });
    place(world, 'Ser Branna', 6, 5, 36);
    place(world, 'Tilo', 4, 3, 27);
    const maera = place(world, 'Maera', 6, 4, 25);
    place(world, 'Ansel', 5, 5, 24);
    place(world, 'Wren', 7, 6, 22, true);
    const rusk = place(world, 'Captain Rusk', 8, 4, 34);
    place(world, 'Ashbound Brute', 8, 3, 32);
    place(world, 'Gloam Hexer', 9, 4, 18);
    place(world, 'Cinder Stinger', 6, 7, 15);
    world.turn = 4;
    world.log = [
      'Wren crits Cinder Stinger for 13!',
      'Captain Rusk counters Ser Branna for 5.',
      'Ansel mends Ser Branna for 16 HP.',
    ];
    world.say('Maera’s Emberburst will splash the brute and hexer beside Rusk.', 99);
    world.cursor = { x: 8, y: 4 };
    world.hover = { x: 8, y: 4 };
    world.bannerT = 0;
    world.select(maera);
    world.forecastTarget = rusk.id;
    return;
  }
  if (name === 'boss') {
    // Stage 3, enemy phase: Vex Morrow in the keep, his purple danger
    // zone shown, the party battered at the bridge.
    world.growth = 2;
    world.loadStage(2);
    world.units.forEach((u) => { u.placed = false; });
    place(world, 'Ser Branna', 6, 5, 29);
    place(world, 'Tilo', 4, 7, 21);
    place(world, 'Maera', 5, 8, 19);
    place(world, 'Ansel', 6, 8, 27);
    place(world, 'Wren', 8, 5, 17);
    const vex = place(world, 'Warlord Vex Morrow', 7, 3, 38);
    place(world, 'Keep Brute', 5, 3, 26);
    place(world, 'Keep Brute', 9, 3, 32);
    world.turn = 5;
    world.phase = PHASE.ENEMY;
    world.aiQueue = [];
    world.aiWait = 999; // hold the moment for the camera
    world.log = [
      'Tilo hits Cinder Wyvern for 17 (Skyfall +8).',
      'Gloam Hexer hits Wren for 9.',
      'Ser Branna holds the bridge. Aegis Aura up.',
    ];
    world.say('Enemy phase — Vex Morrow’s danger zone covers the keep gate.', 99);
    world.showBanner('Enemy Phase · Turn 5');
    world.bannerT = 99;
    world.cursor = { x: 7, y: 3 };
    world.select(vex);
    return;
  }
  if (name === 'victory') {
    // The banner retaken: Vex fallen, party at the fort, stars and tally.
    world.growth = 2;
    world.loadStage(2);
    world.units.forEach((u) => { u.placed = false; });
    place(world, 'Ser Branna', 6, 3, 24);
    place(world, 'Tilo', 5, 4, 21);
    place(world, 'Maera', 7, 4, 16);
    place(world, 'Ansel', 6, 4, 27);
    place(world, 'Wren', 8, 3, 19);
    const vex = world.boss();
    vex.hp = 0; vex.dead = true; vex.deathT = 0;
    world.turn = 7;
    world.stars = 3;
    world.stats = { dealt: 412, taken: 148, kills: 19, turns: 19, healed: 96 };
    world.phase = PHASE.VICTORY;
    world.log = [
      'Maera hits Warlord Vex Morrow for 11.',
      'Wren crits Warlord Vex Morrow for 16!',
      'Warlord Vex Morrow falls!',
    ];
    world.bannerT = 0;
    world.say('The stolen banner is raised over Bannerfall Keep once more.', 99);
    world.select(world.units[0]);
    return;
  }
  // cover: Stage 1 mid-battle — Ser Branna selected, blue move tiles and
  // red strike range out, party and raiders trading blows at the ford.
  world.startGame();
  world.units.forEach((u) => { u.placed = false; });
  const branna = place(world, 'Ser Branna', 5, 6, 33);
  place(world, 'Tilo', 3, 6, 27);
  place(world, 'Maera', 7, 7, 22);
  place(world, 'Ansel', 3, 8, 27);
  place(world, 'Wren', 7, 5, 24, true);
  place(world, 'Ashbound Brute', 8, 6, 24);
  place(world, 'Cinder Stinger', 8, 4, 15);
  place(world, 'Gloam Hexer', 11, 5, 21);
  place(world, 'Cinder Wyvern', 10, 2, 26);
  place(world, 'Ashbound Brute', 12, 7, 32);
  const fallen = world.units.find((u) => u.name === 'Cinder Stinger' && !u.placed);
  if (fallen) { fallen.hp = 0; fallen.dead = true; fallen.deathT = 0; }
  world.turn = 3;
  world.log = [
    'Wren crits Cinder Stinger for 14!',
    'Ashbound Brute hits Ser Branna for 4.',
    'Tilo hits Gloam Hexer for 9.',
  ];
  world.say('Ser Branna to move — blue tiles move, red tiles strike. Woods guard, hills extend bows.', 99);
  world.bannerT = 0;
  world.cursor = { x: 7, y: 6 };
  world.hover = { x: 7, y: 6 };
  world.select(branna);
}
