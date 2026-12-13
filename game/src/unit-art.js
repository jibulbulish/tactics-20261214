// SPDX-License-Identifier: MIT
// Unit silhouettes, drawn in code — every class readable at a glance:
// shield knight, bow archer, pointed-hat mage, lantern healer, hooded
// scout; horned brute, mohawk stinger, gloam hexer, winged wyvern and the
// crowned warlord. Player palette is blue/gold, enemy ash-red/iron.

function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function rrect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
}
function line(ctx, x1, y1, x2, y2, color, w) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke();
}

const PAL = {
  player: { cloth: '#2e5fa3', cloth2: '#4f9cf9', trim: '#f2b64f', skin: '#f2c79b', dark: '#1d3355' },
  enemy: { cloth: '#6e2a2a', cloth2: '#a03a34', trim: '#d8d3c8', skin: '#d9a37e', dark: '#33191c' },
};

// Draw one unit centred at (cx, cy) inside a tile of `s` px. `bob` is a
// gentle idle offset; `flash` whitens the sprite right after a hit.
export function drawUnit(ctx, u, cx, cy, s, time, bob = 0) {
  const p = PAL[u.side];
  const scale = u.boss ? 1.3 : 1.1;
  const k = (s / 56) * scale;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(k, k);
  if (u.dead) ctx.globalAlpha = Math.max(0, u.deathT);
  // ground shadow + team ring
  ctx.beginPath(); ctx.ellipse(0, 21, 17, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,14,24,0.35)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 20, 16, 5, 0, 0, Math.PI * 2);
  ctx.strokeStyle = u.side === 'player' ? '#6db3ff' : '#ff7a6e';
  ctx.lineWidth = 2.4; ctx.stroke();

  if (u.look === 'wings') drawWyvern(ctx, p, time);
  else drawHumanoid(ctx, u, p, time);

  if (u.flash > 0) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = Math.min(0.75, u.flash * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-26, -34, 52, 58);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawHumanoid(ctx, u, p, time) {
  const bulky = u.look === 'axe' || u.look === 'crown';
  const w = bulky ? 15 : 12;
  // cape for the warlord, cloak for hooded classes
  if (u.look === 'crown') poly(ctx, [[-w, -8], [w, -8], [w + 6, 20], [-w - 6, 20]], '#4a1420');
  if (u.look === 'hood' || u.look === 'hex') poly(ctx, [[-w, -10], [w, -10], [w + 3, 20], [-w - 3, 20]], p.dark);
  // body / robe
  const robe = u.look === 'cross' || u.look === 'hat' || u.look === 'hex';
  poly(ctx, [[-w, 20], [-w + 2, -8], [w - 2, -8], [w, 20]],
    u.look === 'cross' ? '#e8e2d2' : u.look === 'hat' ? '#4a3577' : robe ? p.dark : p.cloth);
  rrect(ctx, -w + 2, 6, (w - 2) * 2, 4, 2, p.trim); // belt / sash
  if (!robe) rrect(ctx, -7, -8, 14, 13, 4, bulky ? '#8b93a5' : p.cloth2); // cuirass
  // head
  circle(ctx, 0, -16, 8.5, p.skin);
  circle(ctx, -3, -16, 1.3, '#20242e'); circle(ctx, 3, -16, 1.3, '#20242e');
  line(ctx, -2.5, -11.5, 2.5, -11.5, '#8a5a3b', 1.4);

  switch (u.look) {
    case 'shield': { // helmet + plume, tower shield, sword
      ctx.beginPath(); ctx.arc(0, -17, 9, Math.PI, 0); ctx.fillStyle = '#aeb8cc'; ctx.fill();
      poly(ctx, [[-2, -26], [7, -30], [3, -22]], '#f2b64f');
      rrect(ctx, -19, -9, 15, 27, 4, '#2e5fa3');
      rrect(ctx, -17, -7, 11, 23, 3, '#4f9cf9');
      poly(ctx, [[-11.5, -3], [-6, 2], [-11.5, 8], [-17, 2]], '#f2b64f');
      line(ctx, 13, 2, 22, -14, '#dfe6f2', 3.4); line(ctx, 10, 0, 16, 4, '#8a5a3b', 3);
      break;
    }
    case 'bow': { // hood, longbow, quiver
      ctx.beginPath(); ctx.arc(0, -16, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.fillStyle = '#4c9a5a'; ctx.fill();
      poly(ctx, [[-10, -14], [10, -14], [6, -6], [-6, -6]], '#4c9a5a');
      ctx.beginPath(); ctx.arc(15, -4, 17, -1.25, 1.25);
      ctx.strokeStyle = '#a06a35'; ctx.lineWidth = 3.8; ctx.stroke();
      line(ctx, 20.5, -19.5, 20.5, 11.5, '#e8e2d2', 1.2);
      line(ctx, 4, -4, 24, -4, '#d8c9a3', 2); poly(ctx, [[24, -4], [19, -7], [19, -1]], '#dfe6f2');
      rrect(ctx, -16, -8, 6, 16, 2, '#6e4a2a');
      break;
    }
    case 'hat': { // tall ember hat, orb staff
      poly(ctx, [[-11, -20], [11, -20], [2, -42]], '#5b3a8a');
      poly(ctx, [[-11, -20], [11, -20], [8, -15], [-8, -15]], '#7a52b8');
      circle(ctx, 2, -42, 3, '#ff9a3c');
      line(ctx, 14, 18, 17, -16, '#6e4a2a', 3.4);
      const glow = 0.75 + Math.sin(time * 5) * 0.25;
      circle(ctx, 17, -20, 7 * glow, 'rgba(255,140,60,0.35)');
      circle(ctx, 17, -20, 4.2, '#ffb35c');
      break;
    }
    case 'cross': { // lantern staff with a mending cross
      poly(ctx, [[-9, -21], [9, -21], [9, -17], [-9, -17]], '#f2b64f');
      line(ctx, 14, 18, 14, -18, '#8a5a3b', 3.2);
      rrect(ctx, 8, -30, 12, 13, 3, '#3d4a6b');
      rrect(ctx, 12.6, -28, 2.8, 9, 1, '#ffd166');
      rrect(ctx, 9.8, -25.2, 8.4, 2.8, 1, '#ffd166');
      circle(ctx, 14, -23.5, 9, 'rgba(255,209,102,0.22)');
      break;
    }
    case 'hood': { // teal hood, scarf, dagger
      ctx.beginPath(); ctx.arc(0, -16, 10.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fillStyle = '#1f6f6b'; ctx.fill();
      poly(ctx, [[-10, -13], [10, -13], [7, -5], [-7, -5]], '#1f6f6b');
      rrect(ctx, -8, -7, 16, 4.5, 2, '#ffcf5c');
      line(ctx, 11, 4, 21, -6, '#dfe6f2', 3); line(ctx, 9, 6, 13, 2, '#333', 3);
      break;
    }
    case 'axe': { // horned helm, great axe
      ctx.beginPath(); ctx.arc(0, -17, 9.5, Math.PI, 0); ctx.fillStyle = '#5c6474'; ctx.fill();
      poly(ctx, [[-9, -20], [-18, -27], [-8, -14]], '#d8d3c8');
      poly(ctx, [[9, -20], [18, -27], [8, -14]], '#d8d3c8');
      line(ctx, 14, 16, 18, -18, '#6e4a2a', 3.6);
      poly(ctx, [[18, -20], [30, -14], [29, -2], [18, -6]], '#aeb8cc');
      break;
    }
    case 'sting': { // mohawk, twin daggers
      poly(ctx, [[-3, -23], [0, -34], [4, -23]], '#ff7a3c');
      line(ctx, -11, 4, -20, -5, '#dfe6f2', 2.8);
      line(ctx, 11, 4, 20, -5, '#dfe6f2', 2.8);
      rrect(ctx, -9, -6, 18, 5, 2, '#33191c');
      break;
    }
    case 'hex': { // deep hood, floating hex orb
      ctx.beginPath(); ctx.arc(0, -16, 11, Math.PI * 0.85, Math.PI * 2.15); ctx.fillStyle = '#2c2140'; ctx.fill();
      poly(ctx, [[-11, -13], [11, -13], [8, -4], [-8, -4]], '#2c2140');
      circle(ctx, -3, -16, 1.6, '#c792ff'); circle(ctx, 3, -16, 1.6, '#c792ff');
      const bobY = Math.sin(time * 3.4) * 2;
      circle(ctx, 17, -14 + bobY, 8, 'rgba(160,90,255,0.30)');
      circle(ctx, 17, -14 + bobY, 4.6, '#c792ff');
      line(ctx, 13, 18, 15, -6, '#3a2c1c', 3.2);
      break;
    }
    case 'crown': { // crown, plate, greatsword point-down
      poly(ctx, [[-9, -22], [-9, -31], [-4, -25], [0, -33], [4, -25], [9, -31], [9, -22]], '#f2b64f');
      rrect(ctx, -10, -9, 20, 15, 4, '#6b7285');
      poly(ctx, [[0, -6], [4, 0], [0, 6], [-4, 0]], '#f0564f');
      line(ctx, 16, -16, 16, 14, '#dfe6f2', 4.2);
      poly(ctx, [[16, 20], [13, 13], [19, 13]], '#dfe6f2');
      line(ctx, 10, -13, 22, -13, '#f2b64f', 3.4);
      break;
    }
    default: break;
  }
}

function drawWyvern(ctx, p, time) {
  const flap = Math.sin(time * 6) * 6;
  // wings
  poly(ctx, [[-4, -8], [-30, -22 - flap], [-22, -4], [-28, 2], [-6, 4]], '#8a3a34');
  poly(ctx, [[4, -8], [30, -22 - flap], [22, -4], [28, 2], [6, 4]], '#a03a34');
  // tail + body + head
  poly(ctx, [[-3, 8], [-16, 20], [-4, 18]], '#6e2a2a');
  ctx.beginPath(); ctx.ellipse(0, 2, 10, 15, 0, 0, Math.PI * 2); ctx.fillStyle = p.cloth2; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 6, 6, 10, 0, 0, Math.PI * 2); ctx.fillStyle = '#e0a37e'; ctx.fill();
  circle(ctx, 0, -16, 8, '#a03a34');
  poly(ctx, [[-6, -20], [-13, -28], [-3, -23]], '#d8d3c8');
  poly(ctx, [[6, -20], [13, -28], [3, -23]], '#d8d3c8');
  circle(ctx, -3, -17, 1.7, '#ffd166'); circle(ctx, 3, -17, 1.7, '#ffd166');
  poly(ctx, [[-4, -10], [0, -5], [4, -10]], '#f3e9d2');
}

// Tiny class glyph for the turn-order panel.
export function drawClassGlyph(ctx, look, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 16, s / 16);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2; ctx.lineCap = 'round';
  switch (look) {
    case 'shield': poly(ctx, [[-5, -6], [5, -6], [5, 2], [0, 7], [-5, 2]], color); break;
    case 'bow':
      ctx.beginPath(); ctx.arc(0, 0, 7, -1.2, 1.2); ctx.stroke();
      line(ctx, 2.5, -6.5, 2.5, 6.5, color, 1.4); break;
    case 'hat': poly(ctx, [[-6, 5], [6, 5], [1, -8]], color); break;
    case 'cross': rrect(ctx, -1.8, -7, 3.6, 14, 1, color); rrect(ctx, -5.5, -3, 11, 3.6, 1, color); break;
    case 'hood': ctx.beginPath(); ctx.arc(0, 1, 6.5, Math.PI, 0); ctx.fill(); rrect(ctx, -6.5, 1, 13, 4, 2, color); break;
    case 'axe': line(ctx, -4, 7, 3, -6, color, 2.4); poly(ctx, [[3, -8], [8, -4], [7, 2], [2, -1]], color); break;
    case 'sting': line(ctx, -6, 6, 5, -6, color, 2.4); line(ctx, 6, 6, -5, -6, color, 2.4); break;
    case 'hex': circle(ctx, 0, 0, 5.5, color); circle(ctx, 0, 0, 2.2, '#1c2438'); break;
    case 'wings':
      poly(ctx, [[0, -2], [-9, -7], [-6, 3], [0, 2]], color);
      poly(ctx, [[0, -2], [9, -7], [6, 3], [0, 2]], color); break;
    case 'crown': poly(ctx, [[-7, 5], [-7, -4], [-3, 0], [0, -7], [3, 0], [7, -4], [7, 5]], color); break;
    default: circle(ctx, 0, 0, 4, color);
  }
  ctx.restore();
}
