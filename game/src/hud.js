// SPDX-License-Identifier: MIT
// Everything around the board: title bar with stage + objective + phase,
// the turn-order panel (speed order, ready/done), the selected-unit card,
// the damage-forecast card (damage, hit, crit, counter, splash, and why),
// battle log, buttons, and the title / help / stage-clear / victory /
// defeat overlays. Reads world; buttons are geometry main.js hit-tests.

import { BOARD, COLORS, PANEL } from './config.js';
import { PHASE } from './world.js';
import { drawClassGlyph } from './unit-art.js';

export const BUTTONS = [
  { id: 'end', label: 'End Turn  (E)', x: PANEL.x, y: 544, w: 208, h: 36 },
  { id: 'wait', label: 'Wait  (Q)', x: PANEL.x + 216, y: 544, w: 104, h: 36 },
  { id: 'help', label: 'Help  (H)', x: PANEL.x + 328, y: 544, w: 104, h: 36 },
];

function card(ctx, x, y, w, h, fill = COLORS.panel) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 1.6; ctx.stroke();
}
function text(ctx, str, x, y, font, color = COLORS.ink, align = 'left') {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, lineH, font, color) {
  ctx.font = font;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      text(ctx, line, x, yy, font, color); yy += lineH; line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(ctx, line, x, yy, font, color);
  return yy + lineH;
}
const SANS = 'system-ui, sans-serif';
const SERIF = 'Georgia, serif';

export function drawTopBar(ctx, world) {
  card(ctx, 16, 10, 1248, 56, '#182136');
  text(ctx, '⚑ EMBERFALL BANNER', 34, 38, `bold 25px ${SERIF}`, COLORS.gold);
  text(ctx, `${world.stage.name} — ${world.stage.objectiveText}`,
    640, 30, `bold 19px ${SANS}`, COLORS.ink, 'center');
  const foes = world.alive('enemy').length;
  const ready = world.alive('player').filter((u) => !u.acted).length;
  text(ctx, world.stage.objective === 'boss'
    ? (world.boss() ? `Boss HP ${world.boss().hp} · foes standing ${foes}` : 'Boss felled — the stage is won')
    : `Foes remaining ${foes} · party ready ${ready}/${world.alive('player').length}`,
    640, 52, `14px ${SANS}`, COLORS.dim, 'center');
  const phaseLabel = {
    [PHASE.PLAYER]: `▶ PLAYER PHASE · TURN ${world.turn}`,
    [PHASE.ENEMY]: `▶ ENEMY PHASE · TURN ${world.turn}`,
    [PHASE.TITLE]: 'A TURN-BASED TACTICS TALE',
    [PHASE.STAGE_CLEAR]: 'STAGE CLEARED',
    [PHASE.VICTORY]: 'VICTORY',
    [PHASE.DEFEAT]: 'DEFEAT',
  }[world.phase];
  const pw = 300;
  ctx.beginPath(); ctx.roundRect(1248 - pw, 20, pw, 36, 18);
  ctx.fillStyle = world.phase === PHASE.ENEMY ? '#5c2320' : '#1f3a5f'; ctx.fill();
  ctx.strokeStyle = world.phase === PHASE.ENEMY ? COLORS.enemy : COLORS.player;
  ctx.lineWidth = 1.8; ctx.stroke();
  text(ctx, phaseLabel, 1248 - pw / 2, 39, `bold 16.5px ${SANS}`, '#ffffff', 'center');
}

function drawObjective(ctx, world) {
  card(ctx, PANEL.x, PANEL.y, PANEL.w, 46, '#241d33');
  text(ctx, '★ OBJECTIVE', PANEL.x + 14, PANEL.y + 15, `bold 12px ${SANS}`, COLORS.gold);
  text(ctx, `${world.stage.objectiveText}  ·  par ${world.stage.par} turns`,
    PANEL.x + 14, PANEL.y + 33, `bold 16.5px ${SANS}`, COLORS.ink);
}

function drawTurnOrder(ctx, world) {
  const y0 = 138, h = 232;
  card(ctx, PANEL.x, y0, PANEL.w, h);
  text(ctx, 'TURN ORDER', PANEL.x + 14, y0 + 14, `bold 13px ${SANS}`, COLORS.gold);
  text(ctx, 'by SPD · ● ready  ✓ done', PANEL.x + PANEL.w - 14, y0 + 14,
    `12.5px ${SANS}`, COLORS.dim, 'right');
  const order = world.turnOrder();
  const rowH = Math.min(16.5, (h - 30) / Math.max(1, order.length));
  order.forEach((u, i) => {
    const y = y0 + 30 + i * rowH + rowH / 2;
    const isSel = world.selected === u.id;
    const activeSide = world.phase === PHASE.ENEMY ? 'enemy' : 'player';
    if (isSel) {
      ctx.beginPath(); ctx.roundRect(PANEL.x + 6, y - rowH / 2 + 1, PANEL.w - 12, rowH - 2, 5);
      ctx.fillStyle = 'rgba(255,209,102,0.18)'; ctx.fill();
    }
    const dimmed = u.side !== activeSide || u.acted;
    ctx.globalAlpha = dimmed ? 0.5 : 1;
    drawClassGlyph(ctx, u.look, PANEL.x + 22, y, 15, u.side === 'player' ? '#6db3ff' : '#ff8a7a');
    text(ctx, u.name, PANEL.x + 38, y, `${isSel ? 'bold ' : ''}13.5px ${SANS}`, COLORS.ink);
    const short = { knight: 'Knight', archer: 'Archer', mage: 'Mage', healer: 'Healer', scout: 'Scout',
      brute: 'Brute', stinger: 'Stinger', hexer: 'Hexer', wyvern: 'Wyvern', boss: 'Warlord' }[u.cls];
    text(ctx, short, PANEL.x + 214, y, `12px ${SANS}`, COLORS.dim);
    text(ctx, `SPD ${u.spd}`, PANEL.x + 344, y, `12px ${SANS}`, COLORS.dim, 'right');
    // mini HP
    const bw = 52, bx = PANEL.x + PANEL.w - 78;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(bx, y - 4, bw, 8, 3); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#5cd68c' : frac > 0.25 ? '#f2b64f' : '#f0564f';
    if (frac > 0) { ctx.beginPath(); ctx.roundRect(bx, y - 4, bw * frac, 8, 3); ctx.fill(); }
    text(ctx, u.acted && u.side === activeSide ? '✓' : `${u.hp}`,
      PANEL.x + PANEL.w - 14, y, `bold 12px ${SANS}`, u.acted ? COLORS.dim : COLORS.ink, 'right');
    ctx.globalAlpha = 1;
  });
}

function statChip(ctx, x, y, label, value, w = 64) {
  ctx.beginPath(); ctx.roundRect(x, y, w, 34, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.stroke();
  text(ctx, label, x + w / 2, y + 10, `bold 10px ${SANS}`, COLORS.dim, 'center');
  text(ctx, value, x + w / 2, y + 24, `bold 15px ${SANS}`, COLORS.ink, 'center');
}

function drawUnitCard(ctx, world) {
  const y0 = 378, h = 158;
  card(ctx, PANEL.x, y0, PANEL.w, h);
  const u = world.selectedUnit() || world.unitAt(world.cursor.x, world.cursor.y);
  if (!u) {
    text(ctx, 'Select a blue unit to move and strike.', PANEL.x + 16, y0 + 30, `15px ${SANS}`, COLORS.dim);
    text(ctx, 'Select a red unit to see its danger zone.', PANEL.x + 16, y0 + 56, `15px ${SANS}`, COLORS.dim);
    text(ctx, 'Woods & ruins guard, hills extend bows,', PANEL.x + 16, y0 + 96, `14px ${SANS}`, COLORS.dim);
    text(ctx, 'the fort mends whoever holds it.', PANEL.x + 16, y0 + 118, `14px ${SANS}`, COLORS.dim);
    return;
  }
  drawClassGlyph(ctx, u.look, PANEL.x + 26, y0 + 26, 30, u.side === 'player' ? '#6db3ff' : '#ff8a7a');
  text(ctx, u.name, PANEL.x + 50, y0 + 20, `bold 19px ${SANS}`, COLORS.ink);
  text(ctx, `${u.label}${u.boss ? ' · BOSS' : ''} · HP ${u.hp}/${u.maxHp}`,
    PANEL.x + 50, y0 + 40, `13.5px ${SANS}`, u.side === 'player' ? '#6db3ff' : '#ff8a7a');
  const bw = PANEL.w - 32;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(PANEL.x + 16, y0 + 52, bw, 9, 4); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#5cd68c' : frac > 0.25 ? '#f2b64f' : '#f0564f';
  if (frac > 0) { ctx.beginPath(); ctx.roundRect(PANEL.x + 16, y0 + 52, bw * frac, 9, 4); ctx.fill(); }
  const stats = [
    ['MOV', `${u.move}`], ['RANGE', u.range[0] === u.range[1] ? `${u.range[0]}` : `${u.range[0]}–${u.range[1]}`],
    ['ATK', `${u.atk}`], ['DEF', `${u.def}`], ['SPD', `${u.spd}`], ['CRIT', `${u.crit}%`],
  ];
  stats.forEach(([label, value], i) => statChip(ctx, PANEL.x + 16 + i * 68, y0 + 70, label, value));
  wrap(ctx, `✦ ${u.ability}`, PANEL.x + 16, y0 + 122, PANEL.w - 32, 19, `14px ${SANS}`, COLORS.gold);
  const terrain = world.terrainAt(u.x, u.y);
  const terrainText = u.flying ? 'Airborne: +10 avoid, ignores terrain'
    : `Standing on ${terrain.name}${terrain.def ? ` (+${terrain.def} DEF)` : ''}${terrain.avoid ? ` (−${terrain.avoid} enemy hit)` : ''}${terrain.mends ? ` · mends ${terrain.mends}/turn` : ''}${terrain.highGround && u.range[1] > 1 ? ' · +1 range' : ''}`;
  text(ctx, terrainText, PANEL.x + 16, y0 + h - 14, `13px ${SANS}`, COLORS.dim);
}

function drawForecast(ctx, world) {
  const attacker = world.selectedUnit();
  const defender = world.forecastTarget ? world.byId(world.forecastTarget) : null;
  if (!attacker || !defender) return false;
  const y0 = 378, h = 158;
  card(ctx, PANEL.x, y0, PANEL.w, h, '#2a1f2e');
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(PANEL.x, y0, PANEL.w, h, 10); ctx.stroke();
  if (attacker.heal) {
    text(ctx, '✚ MEND FORECAST', PANEL.x + 16, y0 + 18, `bold 13px ${SANS}`, '#7dffb0');
    text(ctx, `${attacker.name} → ${defender.name}`, PANEL.x + 16, y0 + 44, `bold 19px ${SANS}`, COLORS.ink);
    const amount = Math.min(attacker.heal, defender.maxHp - defender.hp);
    text(ctx, `Restores ${amount} HP  (${defender.hp} → ${defender.hp + amount})`,
      PANEL.x + 16, y0 + 76, `16px ${SANS}`, '#7dffb0');
    text(ctx, 'Click the ally again or press Enter to mend · Esc back',
      PANEL.x + 16, y0 + h - 18, `13.5px ${SANS}`, COLORS.dim);
    return true;
  }
  const fc = world.forecast(attacker, defender);
  text(ctx, '⚔ DAMAGE FORECAST', PANEL.x + 16, y0 + 18, `bold 13px ${SANS}`, COLORS.gold);
  text(ctx, `${attacker.name} → ${defender.name}${fc.lethal ? '  ☠ LETHAL' : ''}`,
    PANEL.x + 16, y0 + 42, `bold 18.5px ${SANS}`, COLORS.ink);
  const chips = [
    ['DMG', `${fc.dmg}`], ['HIT', `${fc.hit}%`], ['CRIT', `${fc.crit}%`],
    ['FOE HP', `${defender.hp}→${Math.max(0, defender.hp - fc.dmg)}`],
  ];
  chips.forEach(([label, value], i) => statChip(ctx, PANEL.x + 16 + i * 104, y0 + 56, label, value, 96));
  let yy = y0 + 106;
  if (fc.counter) {
    text(ctx, `Counter: ${fc.counter.dmg} dmg · ${fc.counter.hit}% hit · your HP ${attacker.hp}→${Math.max(0, attacker.hp - fc.counter.dmg)}`,
      PANEL.x + 16, yy, `14.5px ${SANS}`, '#ff9a8a'); yy += 20;
  } else {
    text(ctx, defender.heal ? 'No counter — healers do not strike back.'
      : fc.lethal ? 'No counter — the blow ends it.' : 'No counter — out of their range.',
      PANEL.x + 16, yy, `14.5px ${SANS}`, '#7dffb0'); yy += 20;
  }
  if (fc.splash.length) {
    text(ctx, `Emberburst splash: ${fc.splash.map((s) => `${s.unit.name} −${s.dmg}`).join(', ')}`,
      PANEL.x + 16, yy, `14px ${SANS}`, '#ffb35c'); yy += 20;
  }
  if (fc.notes.length && yy < y0 + h - 34) {
    text(ctx, fc.notes.join(' · '), PANEL.x + 16, yy, `13px ${SANS}`, COLORS.dim);
  }
  text(ctx, 'Click the foe again or press Enter to strike · Esc back',
    PANEL.x + 16, y0 + h - 15, `13.5px ${SANS}`, COLORS.gold);
  return true;
}

function drawButtons(ctx, world, hoverButton) {
  for (const b of BUTTONS) {
    const enabled = b.id === 'help' || world.phase === PHASE.PLAYER;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9);
    ctx.fillStyle = !enabled ? '#232c44' : hoverButton === b.id ? '#35507e' : '#2a3d63';
    ctx.fill();
    ctx.strokeStyle = enabled ? COLORS.player : COLORS.panelEdge; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, `bold 15px ${SANS}`,
      enabled ? '#ffffff' : COLORS.dim, 'center');
  }
}

function drawLog(ctx, world) {
  const y0 = 588, h = 56;
  card(ctx, PANEL.x, y0, PANEL.w, h, '#151d30');
  const lines = world.log.slice(-3);
  if (!lines.length) {
    text(ctx, 'Battle log — every hit, miss and counter, explained.',
      PANEL.x + 14, y0 + h / 2, `13.5px ${SANS}`, COLORS.dim);
    return;
  }
  lines.forEach((line, i) => {
    text(ctx, line, PANEL.x + 14, y0 + 14 + i * 16, `13px ${SANS}`,
      i === lines.length - 1 ? COLORS.ink : COLORS.dim);
  });
}

export function drawHud(ctx, world, hoverButton) {
  drawTopBar(ctx, world);
  drawObjective(ctx, world);
  drawTurnOrder(ctx, world);
  if (!drawForecast(ctx, world)) drawUnitCard(ctx, world);
  drawButtons(ctx, world, hoverButton);
  drawLog(ctx, world);
  // bottom hint bar + stage intro message
  card(ctx, 16, 656, 1248, 52, '#151d30');
  const hint = world.messageT > 0 && world.message
    ? world.message
    : 'Click a unit → blue tiles move, red tiles strike · hover a foe for its forecast · Tab next unit · E end turn · Esc undo move · H help · M mute';
  text(ctx, hint, 640, 683, `15px ${SANS}`, world.messageT > 0 ? COLORS.gold : COLORS.dim, 'center');
}

// ---------- overlays ----------
function dim(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(8,11,20,${alpha})`; ctx.fillRect(0, 0, 1280, 720);
}

export function drawTitle(ctx, world) {
  dim(ctx, 0.68);
  const cx = 640;
  text(ctx, '⚑', cx, 128, `54px ${SERIF}`, COLORS.gold, 'center');
  text(ctx, 'EMBERFALL BANNER', cx, 196, `bold 68px ${SERIF}`, COLORS.ink, 'center');
  text(ctx, 'A turn-based tactics tale in three stages', cx, 240, `italic 21px ${SERIF}`, COLORS.gold, 'center');
  wrap(ctx, 'The ashbound warlord stole the banner that kept the valley warm. '
    + 'Lead Ser Branna’s five — knight, archer, ember mage, lantern healer, thorn scout — '
    + 'across ford, burning wood and keep. Mind the terrain, read every forecast, and take it back.',
    cx - 360, 292, 720, 27, `17.5px ${SANS}`, COLORS.ink);
  const rows = [
    '🖱  Click a unit: blue tiles = move, red = strike range. Click a foe to preview damage, again to strike.',
    '⌨  Arrows/WASD cursor · Enter confirm · Tab next unit · E end turn · Q wait · Esc undo · H help',
    '🌲  Woods and ruins guard · hills extend bows · the fort mends · archers fell wyverns · mages splash crowds.',
  ];
  rows.forEach((row, i) => text(ctx, row, cx, 404 + i * 34, `16px ${SANS}`, COLORS.dim, 'center'));
  const pulse = 0.75 + Math.sin(world.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, '▶  Click or press Enter to raise the banner', cx, 548, `bold 24px ${SANS}`, COLORS.gold, 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'Stage 1 · Ember Ford — rout the raiders', cx, 592, `15px ${SANS}`, COLORS.dim, 'center');
}

export function drawHelp(ctx) {
  dim(ctx, 0.72);
  card(ctx, 240, 86, 800, 548, '#182136');
  text(ctx, 'HOW TO COMMAND', 640, 124, `bold 30px ${SERIF}`, COLORS.gold, 'center');
  const left = [
    ['Your phase', 'Each of the five may move once and act once, in any order. Gold ! = ready, ✓ = done.'],
    ['Move & strike', 'Click a unit: blue tiles are its move (terrain costs apply), red its weapon range. Click a blue tile to move, then a foe in range.'],
    ['Forecast', 'Clicking a foe first shows damage, hit, crit, their counter and splash — and why (woods, aura, high ground). Click again / Enter to commit, Esc to step back. Esc also undoes a move.'],
    ['Enemy phase', 'Foes act in SPD order (see TURN ORDER). They hunt healers, finish the wounded and respect counters. Click a foe on your phase to see its purple danger zone.'],
  ];
  const right = [
    ['Terrain', 'Emberwood +2 DEF, −20 hit, cost 2 · Hill +1 DEF, ranged +1 range · Ruin +2 DEF · Banner Fort +3 DEF, −25 hit, mends 4/turn · River blocks all but wyverns.'],
    ['Combos', 'Knight aura shields neighbours · archer +8 vs wyverns, best from hills · mage splash punishes crowds, ignores ½ DEF · healer mends 16 at range 2 · scout crits and slips through woods.'],
    ['Winning', 'Rout every foe, or fell the boss where named. Three stages; the party grows stronger and heals between them. Lose everyone and the banner falls.'],
    ['Keys', 'Arrows/WASD + Enter play fully by keyboard · Tab next ready unit · 1–5 select · E end turn · Q wait · R restart stage · M mute · H close help.'],
  ];
  const column = (items, x) => {
    let y = 168;
    for (const [head, body] of items) {
      text(ctx, head, x, y, `bold 16px ${SANS}`, COLORS.gold);
      y = wrap(ctx, body, x, y + 22, 356, 20, `14px ${SANS}`, COLORS.ink) + 14;
    }
  };
  column(left, 276);
  column(right, 668);
  text(ctx, 'Click or press H / Esc to return to the battle', 640, 606, `15px ${SANS}`, COLORS.dim, 'center');
}

export function drawEndOverlay(ctx, world) {
  if (![PHASE.STAGE_CLEAR, PHASE.VICTORY, PHASE.DEFEAT].includes(world.phase)) return;
  dim(ctx, 0.34);
  const cx = BOARD.x + BOARD.cols * BOARD.tile / 2;
  const cy = 360;
  card(ctx, cx - 300, cy - 168, 600, 336, '#182136');
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.roundRect(cx - 300, cy - 168, 600, 336, 12); ctx.stroke();
  if (world.phase === PHASE.DEFEAT) {
    text(ctx, 'THE BANNER FALLS', cx, cy - 104, `bold 42px ${SERIF}`, '#ff8a7a', 'center');
    text(ctx, `${world.stage.name} — the party is broken on turn ${world.turn}.`,
      cx, cy - 56, `17px ${SANS}`, COLORS.ink, 'center');
    text(ctx, 'Hold the woods, guard Ansel, and read the counters.',
      cx, cy - 26, `15.5px ${SANS}`, COLORS.dim, 'center');
    text(ctx, '▶ Click or press Enter to retry the stage', cx, cy + 52, `bold 20px ${SANS}`, COLORS.gold, 'center');
    return;
  }
  const victory = world.phase === PHASE.VICTORY;
  text(ctx, victory ? '⚑ THE BANNER RISES AGAIN' : `${world.stage.name.split('·')[1].trim().toUpperCase()} CLEARED`,
    cx, cy - 112, `bold ${victory ? 36 : 40}px ${SERIF}`, COLORS.gold, 'center');
  const stars = '★'.repeat(world.stars) + '☆'.repeat(3 - world.stars);
  text(ctx, stars, cx, cy - 62, `40px ${SANS}`, COLORS.gold, 'center');
  text(ctx, `Cleared in ${world.turn} turns (par ${world.stage.par})`,
    cx, cy - 24, `16.5px ${SANS}`, COLORS.ink, 'center');
  const s = world.stats;
  text(ctx, `Damage dealt ${s.dealt} · taken ${s.taken} · foes felled ${s.kills} · HP mended ${s.healed}`,
    cx, cy + 8, `15px ${SANS}`, COLORS.dim, 'center');
  text(ctx, victory
    ? 'Emberfall is warm again. The valley sings of the five.'
    : 'The party rests, heals, and grows stronger (+HP, +ATK).',
    cx, cy + 44, `15.5px ${SANS}`, COLORS.ink, 'center');
  text(ctx, victory ? '▶ Click or press Enter to play again'
    : `▶ Click or press Enter — ${world.stageIndex === 0 ? 'Stage 2 · Ashenwood' : 'Stage 3 · Bannerfall Keep'}`,
    cx, cy + 96, `bold 20px ${SANS}`, COLORS.gold, 'center');
}
