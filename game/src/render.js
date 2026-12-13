// SPDX-License-Identifier: MIT
// The battlefield: terrain tiles with hand-drawn decor (emberwood, hills,
// river and ford bridge, banner fort, ruins), move / attack / heal / danger
// overlays that never hide the board, path preview, units with HP bars,
// damage floaters, particles and the phase banner. Reads world, never
// changes it.

import { BOARD, COLORS } from './config.js';
import { PHASE } from './world.js';
import { drawUnit } from './unit-art.js';

const tileXY = (x, y) => [BOARD.x + x * BOARD.tile, BOARD.y + y * BOARD.tile];
// Stable per-tile pseudo-random for decor speckles.
const hash = (x, y, salt = 0) => {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
};

export function drawBackdrop(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#141b2e'); g.addColorStop(0.55, '#1a2338'); g.addColorStop(1, '#101626');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  // drifting embers behind everything
  for (let i = 0; i < 42; i++) {
    const x = (hash(i, 3) * 1280 + world.time * (6 + hash(i, 5) * 14)) % 1280;
    const y = (hash(i, 7) * 720 - world.time * (4 + hash(i, 9) * 9)) % 720;
    ctx.globalAlpha = 0.12 + hash(i, 11) * 0.3;
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath(); ctx.arc(x, y < 0 ? y + 720 : y, 1 + hash(i, 13) * 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTile(ctx, world, x, y) {
  const [px, py] = tileXY(x, y);
  const s = BOARD.tile;
  const ch = world.tileChar(x, y);
  const checker = (x + y) % 2 === 0;
  const base = { '.': checker ? '#5d7d43' : '#54743d', f: checker ? '#46663a' : '#3f5f35',
    h: checker ? '#7d7a52' : '#736f4a', '~': '#2e5f8a', '=': '#8a6a44',
    F: '#7c7f8c', r: checker ? '#6d675a' : '#645e51' }[ch];
  ctx.fillStyle = base; ctx.fillRect(px, py, s, s);
  // speckles
  ctx.fillStyle = 'rgba(255,255,240,0.07)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(px + 5 + hash(x, y, i) * (s - 12), py + 5 + hash(y, x, i + 9) * (s - 12), 3, 2);
  }
  if (ch === 'f') {
    for (const [ox, oy, r] of [[16, 20, 13], [38, 16, 11], [27, 36, 14]]) {
      ctx.fillStyle = '#5a4028'; ctx.fillRect(px + ox - 2, py + oy + r - 4, 4, 8);
      ctx.beginPath(); ctx.arc(px + ox, py + oy, r, 0, Math.PI * 2); ctx.fillStyle = '#2f5527'; ctx.fill();
      ctx.beginPath(); ctx.arc(px + ox - 3, py + oy - 4, r * 0.68, 0, Math.PI * 2); ctx.fillStyle = '#3c6b31'; ctx.fill();
      ctx.beginPath(); ctx.arc(px + ox - 5, py + oy - 7, r * 0.34, 0, Math.PI * 2); ctx.fillStyle = '#55853f'; ctx.fill();
      // ember fruit
      ctx.fillStyle = '#ffb35c';
      ctx.beginPath(); ctx.arc(px + ox + 4, py + oy + 2, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ch === 'h') {
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 46); ctx.lineTo(px + 28, py + 12); ctx.lineTo(px + 50, py + 46);
    ctx.closePath(); ctx.fillStyle = '#8f8a63'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px + 28, py + 12); ctx.lineTo(px + 36, py + 25); ctx.lineTo(px + 28, py + 29); ctx.lineTo(px + 21, py + 24);
    ctx.closePath(); ctx.fillStyle = '#e8e4d2'; ctx.fill();
    ctx.strokeStyle = 'rgba(60,56,36,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 28, py + 12); ctx.lineTo(px + 28, py + 46); ctx.stroke();
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(190,225,255,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wy = py + 13 + i * 16;
      const off = Math.sin(world.time * 2 + x * 1.7 + i * 2.1) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 7 + off, wy);
      ctx.quadraticCurveTo(px + 18 + off, wy - 4, px + 29 + off, wy);
      ctx.quadraticCurveTo(px + 40 + off, wy + 4, px + 49 + off, wy);
      ctx.stroke();
    }
  } else if (ch === '=') {
    ctx.fillStyle = '#a07a4e'; ctx.fillRect(px + 2, py + 6, s - 4, s - 12);
    ctx.strokeStyle = '#6e4f2c'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(px + 3, py + 14 + i * 11); ctx.lineTo(px + s - 3, py + 14 + i * 11); ctx.stroke();
    }
    ctx.fillStyle = '#5a4028';
    ctx.fillRect(px + 2, py + 3, s - 4, 4); ctx.fillRect(px + 2, py + s - 7, s - 4, 4);
  } else if (ch === 'F') {
    ctx.fillStyle = '#8f93a3'; ctx.fillRect(px + 3, py + 12, s - 6, s - 16);
    ctx.fillStyle = '#a8adbd';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4 + i * 13, py + 5, 9, 9);
    ctx.strokeStyle = 'rgba(40,44,60,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px + 3, py + 30); ctx.lineTo(px + s - 3, py + 30); ctx.stroke();
    // the banner itself, waving
    const wave = Math.sin(world.time * 4 + x) * 3;
    ctx.strokeStyle = '#4a3620'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + 28, py + 34); ctx.lineTo(px + 28, py + 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + 28, py + 3);
    ctx.quadraticCurveTo(px + 40, py + 5 + wave, px + 50, py + 9 + wave);
    ctx.quadraticCurveTo(px + 40, py + 13 + wave, px + 28, py + 15);
    ctx.closePath(); ctx.fillStyle = '#c73e36'; ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(px + 35, py + 9 + wave * 0.5, 3, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 'r') {
    ctx.fillStyle = '#8d8676';
    ctx.fillRect(px + 10, py + 14, 9, 34); ctx.fillRect(px + 37, py + 22, 9, 26);
    ctx.fillStyle = '#a29a86';
    ctx.fillRect(px + 8, py + 10, 13, 6); ctx.fillRect(px + 35, py + 18, 13, 6);
    ctx.fillRect(px + 20, py + 42, 16, 6);
    ctx.strokeStyle = 'rgba(50,46,38,0.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px + 14, py + 18); ctx.lineTo(px + 14, py + 46); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(16,22,16,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
}

function overlayTiles(ctx, tiles, fill, stroke) {
  for (const k of tiles) {
    const [x, y] = k.split(',').map(Number);
    const [px, py] = tileXY(x, y);
    ctx.fillStyle = fill;
    ctx.fillRect(px + 1.5, py + 1.5, BOARD.tile - 3, BOARD.tile - 3);
    ctx.strokeStyle = stroke; ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
  }
}

export function drawBoard(ctx, world) {
  // board frame
  ctx.fillStyle = '#0e1424';
  ctx.beginPath();
  ctx.roundRect(BOARD.x - 8, BOARD.y - 8, BOARD.cols * BOARD.tile + 16, BOARD.rows * BOARD.tile + 16, 12);
  ctx.fill();
  ctx.strokeStyle = '#3d4a6b'; ctx.lineWidth = 2; ctx.stroke();

  for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++) drawTile(ctx, world, x, y);

  // overlays: danger (purple) under move (blue) under attack (red)
  overlayTiles(ctx, world.threatTiles, COLORS.threatTile, 'rgba(199,146,255,0.75)');
  overlayTiles(ctx, [...world.moveTiles.keys()], COLORS.moveTile, 'rgba(140,195,255,0.9)');
  overlayTiles(ctx, world.attackTiles, COLORS.attackTile, 'rgba(255,150,140,0.9)');
  overlayTiles(ctx, world.healTiles, COLORS.healTile, 'rgba(140,255,180,0.9)');

  // path preview to the hovered blue tile
  const sel = world.selectedUnit();
  const hoverNode = world.moveTiles.get(`${world.hover.x},${world.hover.y}`);
  if (sel && hoverNode && hoverNode.path.length > 1) {
    ctx.fillStyle = '#ffffff';
    for (const step of hoverNode.path.slice(1)) {
      const [px, py] = tileXY(step.x, step.y);
      ctx.beginPath(); ctx.arc(px + BOARD.tile / 2, py + BOARD.tile / 2, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    const [px, py] = tileXY(world.hover.x, world.hover.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    ctx.strokeRect(px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6);
  }

  // cursor
  if (world.phase === PHASE.PLAYER) {
    const [px, py] = tileXY(world.cursor.x, world.cursor.y);
    ctx.strokeStyle = 'rgba(255,209,102,0.95)'; ctx.lineWidth = 2.4;
    const c = 11, x0 = px + 2, y0 = py + 2, x1 = px + BOARD.tile - 2, y1 = py + BOARD.tile - 2;
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
      ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c);
    }
    ctx.stroke();
  }

  // units, back row first so front units overlap correctly
  const units = [...world.units].filter((u) => !u.dead || u.deathT > 0)
    .sort((a, b) => a.py - b.py);
  for (const u of units) {
    const cx = BOARD.x + (u.px + 0.5) * BOARD.tile
      + (u.lunge > 0 ? u.lungeDx * Math.sin((0.32 - u.lunge) / 0.32 * Math.PI) * 13 : 0);
    const cy = BOARD.y + (u.py + 0.52) * BOARD.tile
      + (u.lunge > 0 ? u.lungeDy * Math.sin((0.32 - u.lunge) / 0.32 * Math.PI) * 13 : 0);
    const bob = u.dead ? 0 : Math.sin(world.time * 2.6 + u.id * 1.7) * 1.6;
    if (sel && u.id === sel.id && !u.dead) {
      const pulse = 0.65 + Math.sin(world.time * 6) * 0.35;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 20, 22, 8, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,209,102,${pulse})`; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.save();
    if (u.side === 'player' && u.acted && world.phase === PHASE.PLAYER) ctx.globalAlpha = 0.55;
    drawUnit(ctx, u, cx, cy, BOARD.tile, world.time, bob);
    ctx.restore();
    if (u.dead) continue;
    // HP bar + number
    const bw = 40, bx = cx - bw / 2, by = cy - (u.boss ? 44 : 38);
    ctx.fillStyle = 'rgba(10,14,24,0.78)';
    ctx.beginPath(); ctx.roundRect(bx - 1.5, by - 1.5, bw + 3, 9, 3); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#5cd68c' : frac > 0.25 ? '#f2b64f' : '#f0564f';
    if (frac > 0) { ctx.beginPath(); ctx.roundRect(bx, by, bw * frac, 6, 2.5); ctx.fill(); }
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(10,14,24,0.9)'; ctx.lineWidth = 3;
    ctx.strokeText(`${u.hp}`, cx, by + 3.2);
    ctx.fillText(`${u.hp}`, cx, by + 3.2);
    // ready / done marker for the party
    if (u.side === 'player' && world.phase === PHASE.PLAYER) {
      ctx.beginPath(); ctx.arc(cx + 19, by + 2, 6, 0, Math.PI * 2);
      ctx.fillStyle = u.acted ? '#5a6478' : '#ffd166'; ctx.fill();
      ctx.strokeStyle = '#141b2e'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#141b2e'; ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.fillText(u.acted ? '✓' : '!', cx + 19, by + 2.6);
    }
    if (u.boss) {
      ctx.font = 'bold 12px Georgia, serif';
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = 'rgba(10,14,24,0.92)'; ctx.lineWidth = 3.5;
      ctx.strokeText(`♛ ${u.name}`, cx, by - 13);
      ctx.fillText(`♛ ${u.name}`, cx, by - 13);
    }
  }

  // particles + floaters
  for (const p of world.particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(BOARD.x + p.x * BOARD.tile, BOARD.y + p.y * BOARD.tile, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of world.floaters) {
    const rise = (f.t / f.life) * 34;
    const alpha = f.t < 0.12 ? f.t / 0.12 : 1 - Math.max(0, (f.t - f.life + 0.35) / 0.35);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = `bold ${f.big ? 25 : 17}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fx = BOARD.x + (f.x + 0.5) * BOARD.tile;
    const fy = BOARD.y + (f.y + 0.28) * BOARD.tile - rise;
    ctx.strokeStyle = 'rgba(10,14,24,0.92)'; ctx.lineWidth = 4.5;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;

  // phase banner ribbon across the board
  if (world.bannerT > 0) {
    const a = Math.min(1, world.bannerT / 0.45);
    const cy = BOARD.y + BOARD.rows * BOARD.tile / 2;
    ctx.globalAlpha = a * 0.92;
    const g = ctx.createLinearGradient(BOARD.x, 0, BOARD.x + BOARD.cols * BOARD.tile, 0);
    g.addColorStop(0, 'rgba(14,20,36,0)');
    g.addColorStop(0.18, 'rgba(14,20,36,0.94)');
    g.addColorStop(0.82, 'rgba(14,20,36,0.94)');
    g.addColorStop(1, 'rgba(14,20,36,0)');
    ctx.fillStyle = g;
    ctx.fillRect(BOARD.x, cy - 42, BOARD.cols * BOARD.tile, 84);
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(BOARD.x + 90, cy - 42, BOARD.cols * BOARD.tile - 180, 2);
    ctx.fillRect(BOARD.x + 90, cy + 40, BOARD.cols * BOARD.tile - 180, 2);
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(world.banner, BOARD.x + BOARD.cols * BOARD.tile / 2, cy + 2);
    ctx.globalAlpha = 1;
  }
}
