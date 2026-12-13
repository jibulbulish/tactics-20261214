// SPDX-License-Identifier: MIT
// Emberfall Banner — boot, loop, and wiring between input, world, renderer,
// HUD and sound. No network, no assets, no library: static files only.

import { BOARD, FIELD } from './config.js';
import { PHASE, World } from './world.js';
import { drawBackdrop, drawBoard } from './render.js';
import { BUTTONS, drawEndOverlay, drawHelp, drawHud, drawTitle } from './hud.js';
import { Input } from './input.js';
import { BannerAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const world = new World(seed);
const audio = new BannerAudio();
let hoverButton = null;
let shake = 0;

if (params.get('shot')) stageShot(params.get('shot'), world);

function fitCanvas() {
  const scale = Math.min(innerWidth / FIELD.width, innerHeight / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale * devicePixelRatio);
  canvas.height = Math.round(FIELD.height * scale * devicePixelRatio);
  canvas.style.width = `${FIELD.width * scale}px`;
  canvas.style.height = `${FIELD.height * scale}px`;
  canvas.style.left = `${(innerWidth - FIELD.width * scale) / 2}px`;
  canvas.style.top = `${(innerHeight - FIELD.height * scale) / 2}px`;
  canvas.style.position = 'fixed';
}
addEventListener('resize', fitCanvas);
fitCanvas();

function announce(text) { status.textContent = text; }
function tileAt(lx, ly) {
  const x = Math.floor((lx - BOARD.x) / BOARD.tile);
  const y = Math.floor((ly - BOARD.y) / BOARD.tile);
  return world.inBounds(x, y) ? { x, y } : null;
}
function buttonAt(lx, ly) {
  const b = BUTTONS.find((btn) => lx >= btn.x && lx <= btn.x + btn.w && ly >= btn.y && ly <= btn.y + btn.h);
  return b ? b.id : null;
}

function advance() {
  // Title / stage-clear / victory / defeat: one click or Enter moves on.
  if (world.phase === PHASE.TITLE) { world.startGame(); announce('Stage 1. Player phase.'); return true; }
  if (world.phase === PHASE.STAGE_CLEAR) { world.nextStage(); announce(world.stage.name); return true; }
  if (world.phase === PHASE.VICTORY) { world.startGame(); announce('New game. Stage 1.'); return true; }
  if (world.phase === PHASE.DEFEAT) { world.restartStage(); announce('Stage restarted.'); return true; }
  return false;
}

function pressButton(id) {
  audio.wake();
  if (id === 'help') { world.help = !world.help; return; }
  if (world.help) return;
  if (id === 'end') { world.endPlayerPhase(); announce('Enemy phase.'); }
  if (id === 'wait') world.waitSelected();
}

new Input(canvas, {
  onHover(lx, ly) {
    hoverButton = buttonAt(lx, ly);
    canvas.style.cursor = hoverButton ? 'pointer' : 'default';
    const tile = tileAt(lx, ly);
    if (tile) { world.hover = tile; world.cursor = tile; }
  },
  onClick(lx, ly) {
    audio.wake();
    if (world.help) { world.help = false; return; }
    const btn = buttonAt(lx, ly);
    if (btn) { pressButton(btn); return; }
    if (advance()) return;
    const tile = tileAt(lx, ly);
    if (tile) world.tapTile(tile.x, tile.y);
  },
  onCancel() {
    audio.wake();
    if (world.help) { world.help = false; return; }
    world.cancel();
  },
  onKey(code, key) {
    audio.wake();
    const k = key.toLowerCase();
    if (k === 'h') { world.help = !world.help; return; }
    if (k === 'm') { audio.muted = !audio.muted; world.say(audio.muted ? 'Sound off.' : 'Sound on.', 2); return; }
    if (world.help) { if (code === 'Escape') world.help = false; return; }
    if (code === 'Enter' || code === 'Space') {
      if (advance()) return;
      if (world.forecastTarget) {
        const target = world.byId(world.forecastTarget);
        if (target) world.tapTile(target.x, target.y);
      } else world.tapTile(world.cursor.x, world.cursor.y);
      return;
    }
    if (code === 'Escape') { world.cancel(); return; }
    const dirs = {
      ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
      ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
    };
    if (dirs[code]) {
      const [dx, dy] = dirs[code];
      world.cursor = {
        x: Math.max(0, Math.min(BOARD.cols - 1, world.cursor.x + dx)),
        y: Math.max(0, Math.min(BOARD.rows - 1, world.cursor.y + dy)),
      };
      world.hover = { ...world.cursor };
      return;
    }
    if (code === 'Tab') { world.cycleReady(); return; }
    if (k === 'e') { world.endPlayerPhase(); announce('Enemy phase.'); return; }
    if (k === 'q') { world.waitSelected(); return; }
    if (k === 'r' && world.phase !== PHASE.TITLE) { world.restartStage(); return; }
    if (['1', '2', '3', '4', '5'].includes(k) && world.phase === PHASE.PLAYER) {
      const unit = world.alive('player')[Number(k) - 1];
      if (unit) { world.cursor = { x: unit.x, y: unit.y }; world.select(unit); }
    }
  },
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!world.help) world.update(dt);
  for (const event of world.events.splice(0)) {
    if (event.sound) audio.play(event.sound);
    if (event.shake) shake = Math.max(shake, event.shake);
  }
  const scale = canvas.width / FIELD.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (shake > 0) {
    shake = Math.max(0, shake - dt);
    ctx.translate((Math.random() - 0.5) * shake * 14, (Math.random() - 0.5) * shake * 14);
  }
  drawBackdrop(ctx, world);
  drawBoard(ctx, world);
  drawHud(ctx, world, hoverButton);
  if (world.phase === PHASE.TITLE) drawTitle(ctx, world);
  drawEndOverlay(ctx, world);
  if (world.help) drawHelp(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
