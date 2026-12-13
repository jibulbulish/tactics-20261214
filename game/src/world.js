// SPDX-License-Identifier: MIT
// Emberfall Banner — the rules. Pure logic, no DOM: grid, terrain, movement
// (Dijkstra over terrain costs), attack ranges, damage forecasts with hit /
// crit / counter / splash, the enemy AI, phases, stages, win and lose.
// main.js feeds it input and time; render.js and hud.js only read it.
// Events (sound, floaters, shake) queue in world.events for the shell.

import { BOARD, CLASSES, PARTY, STAGES, TERRAIN } from './config.js';
import { Rng } from './rng.js';

export const PHASE = {
  TITLE: 'title', PLAYER: 'player', ENEMY: 'enemy',
  STAGE_CLEAR: 'stage-clear', VICTORY: 'victory', DEFEAT: 'defeat',
};

const key = (x, y) => `${x},${y}`;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;
export function makeUnit(side, cls, name, x, y, overrides = {}, growth = 0) {
  const base = CLASSES[cls];
  const u = {
    id: nextId++, side, cls, name, x, y,
    label: base.label, look: base.look, ability: base.ability,
    maxHp: base.hp + growth * 3, atk: base.atk + growth, def: base.def + (growth > 1 ? 1 : 0),
    spd: base.spd, move: base.move, range: [...base.range], crit: base.crit,
    heal: base.heal || 0, flying: !!base.flying,
    acted: false, hasMoved: false, fromX: x, fromY: y,
    px: x, py: y, // render position (tiles, fractional while animating)
    lunge: 0, lungeDx: 0, lungeDy: 0, flash: 0, dead: false, deathT: 0,
  };
  Object.assign(u, overrides);
  u.hp = u.maxHp;
  return u;
}

export class World {
  constructor(seed = 7) {
    this.rng = new Rng(seed);
    this.seed = seed;
    this.phase = PHASE.TITLE;
    this.stageIndex = 0;
    this.growth = 0;
    this.turn = 1;
    this.units = [];
    this.map = [];
    this.selected = null;      // unit id
    this.hover = { x: 0, y: 0 };
    this.cursor = { x: 1, y: 8 };
    this.forecastTarget = null; // unit id the forecast card is showing
    this.moveTiles = new Map(); // key -> {x,y,cost,path}
    this.attackTiles = new Set();
    this.healTiles = new Set();
    this.threatTiles = new Set();
    this.floaters = [];         // {x,y,text,color,t,big}
    this.particles = [];        // {x,y,vx,vy,t,color,size}
    this.events = [];           // sound / shake cues for main.js
    this.log = [];
    this.message = '';
    this.messageT = 0;
    this.banner = '';           // big phase banner text
    this.bannerT = 0;
    this.anim = null;           // {kind:'move'|'attack'|'heal', ...} in flight
    this.aiQueue = [];
    this.aiWait = 0;
    this.help = false;
    this.stats = { dealt: 0, taken: 0, kills: 0, turns: 0, healed: 0 };
    this.stars = 0;
    this.time = 0;
    this.loadStage(0, true);
    this.phase = PHASE.TITLE; // board staged behind the title screen
  }

  // ---------- stage setup ----------
  loadStage(index, silent = false) {
    this.stageIndex = index;
    const stage = STAGES[index];
    this.stage = stage;
    this.map = stage.map.map((row) => [...row]);
    this.units = [];
    PARTY.forEach((p, i) => {
      const [x, y] = stage.partyAt[i];
      this.units.push(makeUnit('player', p.cls, p.name, x, y, {}, this.growth));
    });
    for (const f of stage.foes) {
      const { cls, name, at, ...over } = f;
      if (over.hp) { over.maxHp = over.hp; delete over.hp; }
      const u = makeUnit('enemy', cls, name, at[0], at[1], over);
      u.boss = cls === 'boss';
      this.units.push(u);
    }
    this.turn = 1;
    this.selected = null;
    this.forecastTarget = null;
    this.moveTiles.clear(); this.attackTiles.clear(); this.healTiles.clear(); this.threatTiles.clear();
    this.floaters = []; this.particles = []; this.anim = null; this.aiQueue = [];
    this.log = [];
    this.say(stage.intro, 6);
    if (!silent) this.showBanner(stage.name);
    this.phase = PHASE.PLAYER;
  }

  startGame() {
    this.growth = 0;
    this.stats = { dealt: 0, taken: 0, kills: 0, turns: 0, healed: 0 };
    this.loadStage(0);
    this.showBanner('Stage 1 · Ember Ford');
    this.events.push({ sound: 'phase' });
  }

  nextStage() {
    this.growth += 1;
    this.loadStage(this.stageIndex + 1);
    this.say(`The banner party grows stronger (+HP, +ATK). ${this.stage.intro}`, 6);
    this.events.push({ sound: 'phase' });
  }

  restartStage() { this.loadStage(this.stageIndex); this.showBanner(this.stage.name); }

  // ---------- board queries ----------
  inBounds(x, y) { return x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows; }
  terrainAt(x, y) { return TERRAIN[this.map[y][x]]; }
  tileChar(x, y) { return this.map[y][x]; }
  unitAt(x, y) { return this.units.find((u) => !u.dead && u.x === x && u.y === y) || null; }
  byId(id) { return this.units.find((u) => u.id === id) || null; }
  alive(side) { return this.units.filter((u) => !u.dead && u.side === side); }
  boss() { return this.units.find((u) => u.boss && !u.dead) || null; }

  moveCost(unit, x, y) {
    if (unit.flying) return 1;
    if (unit.cls === 'scout' && this.tileChar(x, y) === 'f') return 1;
    return this.terrainAt(x, y).cost;
  }

  // Dijkstra from the unit: every tile it can end on, with the path there.
  // Enemy-occupied tiles block; ally tiles may be passed, not stopped on.
  reachable(unit) {
    const start = key(unit.x, unit.y);
    const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]]);
    const queue = [best.get(start)];
    while (queue.length) {
      queue.sort((a, b) => a.cost - b.cost);
      const cur = queue.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cur.x + dx, y = cur.y + dy;
        if (!this.inBounds(x, y)) continue;
        const step = this.moveCost(unit, x, y);
        if (!Number.isFinite(step)) continue;
        const occupant = this.unitAt(x, y);
        if (occupant && occupant.side !== unit.side) continue;
        const cost = cur.cost + step;
        if (cost > unit.move) continue;
        const k = key(x, y);
        if (best.has(k) && best.get(k).cost <= cost) continue;
        const node = { x, y, cost, path: [...cur.path, { x, y }] };
        best.set(k, node);
        queue.push(node);
      }
    }
    for (const [k, node] of [...best]) {
      const occupant = this.unitAt(node.x, node.y);
      if (occupant && occupant.id !== unit.id) best.delete(k);
    }
    return best;
  }

  // Weapon range from a tile, hill high-ground included for ranged classes.
  rangeFrom(unit, x, y) {
    let [lo, hi] = unit.range;
    if (hi > 1 && this.terrainAt(x, y).highGround) hi += 1;
    return [lo, hi];
  }

  tilesInRange(unit, x, y) {
    const [lo, hi] = this.rangeFrom(unit, x, y);
    const out = new Set();
    for (let ty = 0; ty < BOARD.rows; ty++) for (let tx = 0; tx < BOARD.cols; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= lo && d <= hi) out.add(key(tx, ty));
    }
    return out;
  }

  targetsFrom(unit, x, y) {
    const tiles = this.tilesInRange(unit, x, y);
    return this.units.filter((u) => !u.dead && u.side !== unit.side && tiles.has(key(u.x, u.y)));
  }

  healTargetsFrom(unit, x, y) {
    if (!unit.heal) return [];
    const tiles = this.tilesInRange(unit, x, y);
    return this.units.filter((u) => !u.dead && u.side === unit.side && u.id !== unit.id
      && u.hp < u.maxHp && tiles.has(key(u.x, u.y)));
  }

  // Purple danger zone: everywhere this enemy could strike next phase.
  threatOf(unit) {
    const out = new Set();
    for (const node of this.reachable(unit).values()) {
      for (const k of this.tilesInRange(unit, node.x, node.y)) out.add(k);
    }
    return out;
  }

  // ---------- combat math ----------
  defenseOf(unit) {
    let def = unit.def + (unit.flying ? 0 : this.terrainAt(unit.x, unit.y).def);
    const guarded = this.units.some((u) => !u.dead && u.side === unit.side && u.cls === 'knight'
      && u.id !== unit.id && manhattan(u, unit) === 1);
    if (guarded) def += 2;
    return { def, guarded };
  }

  strike(attacker, defender) {
    const terrain = this.terrainAt(defender.x, defender.y);
    const avoid = defender.flying ? 10 : terrain.avoid;
    const hit = Math.max(35, Math.min(100, 92 - avoid + (attacker.spd - defender.spd)));
    let atk = attacker.atk;
    const notes = [];
    if (attacker.cls === 'archer' && defender.flying) { atk += 8; notes.push('Skyfall +8 vs flying'); }
    const { def, guarded } = this.defenseOf(defender);
    const pierces = attacker.cls === 'mage' || attacker.cls === 'hexer';
    const effDef = pierces ? Math.floor(def / 2) : def;
    if (pierces && def > 0) notes.push('ignores ½ DEF');
    if (!defender.flying && terrain.def > 0) notes.push(`${terrain.name} +${terrain.def} DEF`);
    if (guarded) notes.push('Aegis Aura +2 DEF');
    if (avoid > 0) notes.push(`${defender.flying ? 'airborne' : terrain.name} −${avoid} hit`);
    const dmg = Math.max(1, atk - effDef);
    return { dmg, hit, crit: attacker.crit, notes };
  }

  // What the forecast card shows before the player commits.
  forecast(attacker, defender) {
    const main = this.strike(attacker, defender);
    const [lo, hi] = this.rangeFrom(defender, defender.x, defender.y);
    const dist = manhattan(attacker, defender);
    const counter = (!defender.heal && dist >= lo && dist <= hi && main.dmg < defender.hp)
      ? this.strike(defender, attacker) : null;
    const splash = attacker.cls === 'mage'
      ? this.units.filter((u) => !u.dead && u.side !== attacker.side && u.id !== defender.id
          && manhattan(u, defender) === 1)
          .map((u) => ({ unit: u, dmg: Math.max(1, Math.floor(this.strike(attacker, u).dmg / 2)) }))
      : [];
    return { attacker, defender, ...main, counter, splash, lethal: main.dmg >= defender.hp };
  }

  applyDamage(target, dmg, source) {
    target.hp -= dmg;
    target.flash = 0.35;
    if (source && source.side === 'player') this.stats.dealt += dmg;
    if (target.side === 'player') this.stats.taken += dmg;
    this.addFloater(target.x, target.y, `−${dmg}`, target.side === 'player' ? '#ff9a8a' : '#ffd166', dmg >= 12);
    this.burst(target.x, target.y, target.side === 'player' ? '#f0564f' : '#ffb35c', 10);
    if (target.hp <= 0 && !target.dead) {
      target.hp = 0; target.dead = true; target.deathT = 0.9;
      if (source && source.side === 'player') this.stats.kills += 1;
      this.addFloater(target.x, target.y - 0.4, 'FALLEN', '#ffffff', true);
      this.burst(target.x, target.y, '#ffffff', 22);
      this.pushLog(`${target.name} falls!`);
      this.events.push({ sound: 'death' });
    }
  }

  // One full exchange: attacker strikes, splash lands, defender counters.
  resolveAttack(attacker, defender) {
    const fc = this.forecast(attacker, defender);
    attacker.lunge = 0.32;
    attacker.lungeDx = Math.sign(defender.x - attacker.x);
    attacker.lungeDy = Math.sign(defender.y - attacker.y);
    this.events.push({ sound: attacker.cls === 'archer' ? 'bow' : (attacker.cls === 'mage' || attacker.cls === 'hexer') ? 'magic' : 'sword' });
    if (this.rng.chance(fc.hit)) {
      const crit = this.rng.chance(fc.crit);
      const dmg = crit ? Math.round(fc.dmg * 1.8) : fc.dmg;
      if (crit) { this.addFloater(defender.x, defender.y - 0.7, 'CRIT!', '#ffdf5c', true); this.events.push({ shake: 0.35, sound: 'crit' }); }
      this.applyDamage(defender, dmg, attacker);
      this.pushLog(`${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (crit!)' : ''}.`);
      this.events.push({ sound: 'hit' });
    } else {
      const why = fc.notes.find((n) => n.includes('hit')) || 'too quick';
      this.addFloater(defender.x, defender.y, 'MISS', '#cfe3ff', true);
      this.pushLog(`${attacker.name} misses ${defender.name} — ${why}.`);
      this.events.push({ sound: 'miss' });
    }
    for (const s of fc.splash) {
      if (!s.unit.dead) { this.applyDamage(s.unit, s.dmg, attacker); this.pushLog(`Emberburst splashes ${s.unit.name} for ${s.dmg}.`); }
    }
    if (!defender.dead && fc.counter) {
      defender.lunge = 0.32;
      defender.lungeDx = Math.sign(attacker.x - defender.x);
      defender.lungeDy = Math.sign(attacker.y - defender.y);
      if (this.rng.chance(fc.counter.hit)) {
        const crit = this.rng.chance(fc.counter.crit);
        const dmg = crit ? Math.round(fc.counter.dmg * 1.8) : fc.counter.dmg;
        this.applyDamage(attacker, dmg, defender);
        this.pushLog(`${defender.name} counters for ${dmg}${crit ? ' (crit!)' : ''}.`);
      } else {
        this.addFloater(attacker.x, attacker.y, 'MISS', '#cfe3ff', true);
        this.pushLog(`${defender.name}’s counter misses.`);
        this.events.push({ sound: 'miss' });
      }
    }
    attacker.acted = true;
    this.checkEnd();
  }

  resolveHeal(healer, ally) {
    const amount = Math.min(healer.heal, ally.maxHp - ally.hp);
    ally.hp += amount;
    this.stats.healed += amount;
    this.addFloater(ally.x, ally.y, `+${amount}`, '#7dffb0', true);
    this.burst(ally.x, ally.y, '#7dffb0', 14);
    this.pushLog(`${healer.name} mends ${ally.name} for ${amount} HP.`);
    this.events.push({ sound: 'heal' });
    healer.acted = true;
    this.checkEnd();
  }

  checkEnd() {
    if (this.phase !== PHASE.PLAYER && this.phase !== PHASE.ENEMY) return;
    const playersLeft = this.alive('player').length;
    const foesLeft = this.alive('enemy').length;
    const bossDown = this.stage.objective === 'boss' && !this.boss();
    if (playersLeft === 0) {
      this.phase = PHASE.DEFEAT;
      this.showBanner('The banner falls…');
      this.events.push({ sound: 'defeat' });
    } else if (foesLeft === 0 || bossDown) {
      this.stats.turns += this.turn;
      this.stars = this.turn <= this.stage.par ? 3 : this.turn <= this.stage.par + 3 ? 2 : 1;
      if (this.stageIndex >= STAGES.length - 1) {
        this.phase = PHASE.VICTORY;
        this.showBanner('THE BANNER RISES AGAIN');
        this.events.push({ sound: 'victory' });
      } else {
        this.phase = PHASE.STAGE_CLEAR;
        this.showBanner(`${this.stage.name} — CLEARED`);
        this.events.push({ sound: 'victory' });
      }
    }
  }

  // ---------- player actions ----------
  selectedUnit() { return this.selected ? this.byId(this.selected) : null; }

  select(unit) {
    this.selected = unit ? unit.id : null;
    this.forecastTarget = null;
    this.refreshOverlays();
    if (unit) this.events.push({ sound: 'select' });
  }

  refreshOverlays() {
    this.moveTiles.clear(); this.attackTiles.clear(); this.healTiles.clear(); this.threatTiles.clear();
    const u = this.selectedUnit();
    if (!u || u.dead) return;
    if (u.side === 'enemy') { this.threatTiles = this.threatOf(u); return; }
    if (this.phase !== PHASE.PLAYER || u.acted) return;
    if (!u.hasMoved) this.moveTiles = this.reachable(u);
    // Red = where it can strike from here; after moving, from the new tile.
    this.attackTiles = u.heal ? new Set() : this.tilesInRange(u, u.x, u.y);
    if (u.heal) this.healTiles = this.tilesInRange(u, u.x, u.y);
  }

  // Click / Enter on a tile. Returns true when something happened.
  tapTile(x, y) {
    if (this.anim) return false;
    this.cursor = { x, y };
    if (this.phase !== PHASE.PLAYER) return false;
    const sel = this.selectedUnit();
    const tapped = this.unitAt(x, y);

    // Confirm a forecast by tapping the target again.
    if (sel && this.forecastTarget && tapped && tapped.id === this.forecastTarget) {
      const target = tapped;
      this.forecastTarget = null;
      this.selected = null; this.refreshOverlays();
      if (sel.heal) this.resolveHeal(sel, target); else this.resolveAttack(sel, target);
      this.afterPlayerAction();
      return true;
    }
    // Choose a target: show its forecast first.
    if (sel && sel.side === 'player' && !sel.acted && tapped && tapped.id !== sel.id) {
      const canHit = !sel.heal && tapped.side === 'enemy' && this.targetsFrom(sel, sel.x, sel.y).includes(tapped);
      const canHeal = sel.heal && tapped.side === 'player' && this.healTargetsFrom(sel, sel.x, sel.y).includes(tapped);
      if (canHit || canHeal) {
        this.forecastTarget = tapped.id;
        this.events.push({ sound: 'select' });
        return true;
      }
    }
    // Move the selected unit onto a blue tile.
    if (sel && sel.side === 'player' && !sel.acted && !sel.hasMoved && this.moveTiles.has(key(x, y))
        && !(x === sel.x && y === sel.y)) {
      const node = this.moveTiles.get(key(x, y));
      sel.fromX = sel.x; sel.fromY = sel.y;
      sel.x = x; sel.y = y; sel.hasMoved = true;
      this.forecastTarget = null;
      this.anim = { kind: 'move', unit: sel, path: node.path, t: 0 };
      this.events.push({ sound: 'move' });
      this.refreshOverlays();
      return true;
    }
    // Select any unit (enemy = inspect its danger zone).
    if (tapped) { this.select(tapped); return true; }
    this.select(null);
    return false;
  }

  cancel() {
    const sel = this.selectedUnit();
    if (this.forecastTarget) { this.forecastTarget = null; return; }
    if (sel && sel.side === 'player' && sel.hasMoved && !sel.acted && !this.anim) {
      // Take the move back: not yet committed to an action.
      sel.x = sel.fromX; sel.y = sel.fromY; sel.px = sel.x; sel.py = sel.y;
      sel.hasMoved = false;
      this.refreshOverlays();
      this.events.push({ sound: 'select' });
      return;
    }
    this.select(null);
  }

  waitSelected() {
    const sel = this.selectedUnit();
    if (!sel || sel.side !== 'player' || sel.acted || this.phase !== PHASE.PLAYER || this.anim) return;
    sel.acted = true;
    this.pushLog(`${sel.name} waits.`);
    this.select(null);
    this.afterPlayerAction();
  }

  cycleReady() {
    const ready = this.alive('player').filter((u) => !u.acted);
    if (!ready.length) return;
    const cur = ready.findIndex((u) => u.id === this.selected);
    const next = ready[(cur + 1) % ready.length];
    this.cursor = { x: next.x, y: next.y };
    this.select(next);
  }

  afterPlayerAction() {
    if (this.phase !== PHASE.PLAYER) return;
    if (this.alive('player').every((u) => u.acted)) this.endPlayerPhase();
  }

  endPlayerPhase() {
    if (this.phase !== PHASE.PLAYER || this.anim) return;
    this.select(null);
    this.phase = PHASE.ENEMY;
    this.showBanner(`Enemy Phase · Turn ${this.turn}`);
    this.events.push({ sound: 'enemyPhase' });
    // Enemies act in speed order — the turn-order panel shows this queue.
    this.aiQueue = this.alive('enemy').sort((a, b) => b.spd - a.spd).map((u) => u.id);
    this.aiWait = 0.7;
  }

  startPlayerPhase() {
    this.turn += 1;
    this.phase = PHASE.PLAYER;
    for (const u of this.units) {
      u.acted = false; u.hasMoved = false; u.fromX = u.x; u.fromY = u.y;
      if (!u.dead && !u.flying && this.terrainAt(u.x, u.y).mends && u.hp < u.maxHp) {
        const amount = Math.min(this.terrainAt(u.x, u.y).mends, u.maxHp - u.hp);
        u.hp += amount;
        this.addFloater(u.x, u.y, `+${amount}`, '#7dffb0', false);
        this.pushLog(`The fort mends ${u.name} for ${amount}.`);
      }
    }
    this.showBanner(`Player Phase · Turn ${this.turn}`);
    this.events.push({ sound: 'phase' });
    const first = this.alive('player')[0];
    if (first) { this.cursor = { x: first.x, y: first.y }; this.select(first); }
  }

  // ---------- enemy AI ----------
  // Score every (destination, target) pair by expected damage, kill value,
  // target frailty and the safety of the tile; otherwise advance on the
  // nearest banner unit. The boss holds his fort until someone is close.
  aiPlan(unit) {
    const players = this.alive('player');
    if (!players.length) return { wait: true };
    const spots = [...this.reachable(unit).values()];
    let best = null;
    for (const spot of spots) {
      const tileDef = unit.flying ? 0 : this.terrainAt(spot.x, spot.y).def;
      for (const target of this.targetsFrom(unit, spot.x, spot.y)) {
        const ghost = { ...unit, x: spot.x, y: spot.y };
        const s = this.strike(ghost, target);
        let score = (s.dmg * s.hit) / 100 + tileDef * 0.6;
        if (s.dmg >= target.hp) score += 14;                 // secure the kill
        if (target.cls === 'healer') score += 3.5;           // hunt the healer
        if (target.cls === 'mage' || target.cls === 'archer') score += 2;
        score += (1 - target.hp / target.maxHp) * 4;         // finish the wounded
        const [lo, hi] = this.rangeFrom(target, target.x, target.y);
        const d = Math.abs(spot.x - target.x) + Math.abs(spot.y - target.y);
        if (!target.heal && d >= lo && d <= hi) {
          const counter = this.strike(target, ghost);
          score -= (counter.dmg * counter.hit) / 160;        // respect the counter
        }
        score += this.rng.range(0, 0.8);
        if (!best || score > best.score) best = { score, spot, target };
      }
    }
    if (best) return { moveTo: best.spot, target: best.target };
    const nearest = Math.min(...players.map((p) => manhattan(unit, p)));
    if (unit.boss && nearest > unit.move + 3) return { wait: true }; // hold the fort
    // Advance: destination minimising distance to the nearest player,
    // preferring defensive ground on ties.
    let bestSpot = null, bestScore = Infinity;
    for (const spot of spots) {
      const d = Math.min(...players.map((p) => Math.abs(spot.x - p.x) + Math.abs(spot.y - p.y)));
      const score = d * 2 - (unit.flying ? 0 : this.terrainAt(spot.x, spot.y).def) + this.rng.range(0, 0.5);
      if (score < bestScore) { bestScore = score; bestSpot = spot; }
    }
    if (bestSpot && (bestSpot.x !== unit.x || bestSpot.y !== unit.y)) return { moveTo: bestSpot };
    return { wait: true };
  }

  aiStep() {
    while (this.aiQueue.length) {
      const unit = this.byId(this.aiQueue.shift());
      if (!unit || unit.dead) continue;
      const plan = this.aiPlan(unit);
      if (plan.moveTo && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y)) {
        unit.fromX = unit.x; unit.fromY = unit.y;
        unit.x = plan.moveTo.x; unit.y = plan.moveTo.y; unit.hasMoved = true;
        this.anim = { kind: 'move', unit, path: plan.moveTo.path, t: 0, then: plan.target || null };
        this.events.push({ sound: 'move' });
      } else if (plan.target) {
        this.anim = { kind: 'attack', unit, target: plan.target, t: 0 };
      } else {
        unit.acted = true;
        this.aiWait = 0.25;
      }
      return;
    }
    if (this.phase === PHASE.ENEMY) this.startPlayerPhase();
  }

  // ---------- feedback helpers ----------
  say(text, seconds = 4) { this.message = text; this.messageT = seconds; }
  showBanner(text) { this.banner = text; this.bannerT = 1.6; }
  pushLog(line) { this.log.push(line); if (this.log.length > 30) this.log.shift(); }
  addFloater(x, y, text, color, big) {
    this.floaters.push({ x, y, text, color, big: !!big, t: 0, life: big ? 1.5 : 1.1 });
  }
  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, Math.PI * 2), v = this.rng.range(0.6, 2.4);
      this.particles.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2,
        t: 0, life: this.rng.range(0.35, 0.8), color, size: this.rng.range(2, 4.5) });
    }
  }

  // Turn-order panel data: everyone alive, speed order, phase side first.
  turnOrder() {
    const sideRank = (u) => (this.phase === PHASE.ENEMY ? (u.side === 'enemy' ? 0 : 1) : (u.side === 'player' ? 0 : 1));
    return this.units.filter((u) => !u.dead)
      .sort((a, b) => sideRank(a) - sideRank(b) || b.spd - a.spd);
  }

  // ---------- time ----------
  update(dt) {
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    if (this.bannerT > 0) this.bannerT -= dt;
    for (const f of this.floaters) f.t += dt;
    this.floaters = this.floaters.filter((f) => f.t < f.life);
    for (const p of this.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt; }
    this.particles = this.particles.filter((p) => p.t < p.life);
    for (const u of this.units) {
      if (u.flash > 0) u.flash -= dt;
      if (u.lunge > 0) u.lunge -= dt;
      if (u.dead && u.deathT > 0) u.deathT -= dt;
      if (!this.anim || this.anim.unit !== u) { u.px = u.x; u.py = u.y; }
    }
    if (this.anim) {
      const a = this.anim;
      if (a.kind === 'move') {
        a.t += dt * 5.2; // tiles per second along the path
        const path = a.path;
        const seg = Math.min(path.length - 2, Math.floor(a.t));
        const frac = Math.min(1, a.t - seg);
        if (path.length > 1) {
          a.unit.px = path[seg].x + (path[seg + 1].x - path[seg].x) * frac;
          a.unit.py = path[seg].y + (path[seg + 1].y - path[seg].y) * frac;
        }
        if (a.t >= path.length - 1) {
          a.unit.px = a.unit.x; a.unit.py = a.unit.y;
          const then = a.then;
          this.anim = null;
          if (then && !then.dead && this.phase === PHASE.ENEMY) {
            this.anim = { kind: 'attack', unit: a.unit, target: then, t: 0 };
          } else if (this.phase === PHASE.ENEMY) {
            a.unit.acted = true;
            this.aiWait = 0.3;
          } else {
            this.refreshOverlays();
          }
        }
      } else if (a.kind === 'attack') {
        a.t += dt;
        if (a.t >= 0.28 && !a.fired) {
          a.fired = true;
          this.resolveAttack(a.unit, a.target);
        }
        if (a.t >= 0.75) {
          this.anim = null;
          if (this.phase === PHASE.ENEMY) this.aiWait = 0.3;
        }
      }
      return;
    }
    if (this.phase === PHASE.ENEMY) {
      this.aiWait -= dt;
      if (this.aiWait <= 0) this.aiStep();
    }
  }
}
