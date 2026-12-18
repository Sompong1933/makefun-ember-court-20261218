// EMBER COURT renderer. Everything is drawn on one 1280x720 canvas from
// plain shapes and system fonts — no images, no webfonts, no network — so a
// screenshot is a real render of this code and the game plays offline.
// Cards are deliberately large with big cost / attack / life numbers: the
// duel must read at a glance, on a small screen as much as a big one.

import { CARD_BY_ID, RIVALS, SUITS } from './cards.js';
import { duelScore } from './engine.js';

export const W = 1280;
export const H = 720;

export const LAYOUT = {
  laneX: [400, 640, 880],          // centre x of the three lanes
  enemyLaneY: 122, playerLaneY: 304, boardW: 124, boardH: 160,
  handY: 540, handW: 126, handH: 164,
  enemyHero: { x: 86, y: 64, r: 44 },
  playerHero: { x: 86, y: 612, r: 48 },
  endTurn: { x: 1072, y: 548, w: 184, h: 68 },
};

export function laneRect(side, lane) {
  const y = side === 'enemy' ? LAYOUT.enemyLaneY : LAYOUT.playerLaneY;
  return { x: LAYOUT.laneX[lane] - LAYOUT.boardW / 2, y, w: LAYOUT.boardW, h: LAYOUT.boardH };
}

export function handCardRect(index, count) {
  const spacing = Math.min(138, 760 / Math.max(count, 1));
  const total = spacing * (count - 1);
  const cx = 640 - total / 2 + index * spacing;
  const lift = 0;
  return { x: cx - LAYOUT.handW / 2, y: LAYOUT.handY + lift, w: LAYOUT.handW, h: LAYOUT.handH, cx };
}

export function heroRect(side) {
  const h = side === 'enemy' ? LAYOUT.enemyHero : LAYOUT.playerHero;
  return { x: h.x - h.r - 10, y: h.y - h.r - 10, w: (h.r + 10) * 2, h: (h.r + 10) * 2 };
}

// Buttons per screen; main.js hit-tests these same rectangles.
export function buttonsFor(view) {
  if (view.screen === 'title') {
    return [{ id: 'begin', label: '⚔  BEGIN THE DUEL', x: 440, y: 596, w: 400, h: 72 }];
  }
  if (view.screen === 'over') {
    const won = view.duel.winner === 'player';
    const last = view.duel.rivalIndex >= RIVALS.length - 1;
    const buttons = [];
    if (won && !last) buttons.push({ id: 'next', label: 'FACE THE NEXT COURTIER →', x: 390, y: 540, w: 500, h: 66 });
    if (won && last) buttons.push({ id: 'again', label: '♛  DEFEND THE CROWN — PLAY AGAIN', x: 340, y: 540, w: 600, h: 66 });
    if (!won) buttons.push({ id: 'retry', label: '↻  CHALLENGE HER AGAIN', x: 415, y: 540, w: 450, h: 66 });
    buttons.push({ id: 'title', label: 'TITLE', x: 565, y: 622, w: 150, h: 48 });
    return buttons;
  }
  if (view.screen === 'duel') {
    return [{ id: 'end-turn', label: 'END TURN  ⏎', ...LAYOUT.endTurn }];
  }
  return [];
}

const GOLD = '#e8b64c';
const PARCHMENT = '#f3e5c3';
const INK = '#241a12';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = '700', font = 'Georgia, "Times New Roman", serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineHeight, size, color));
  return lines.length;
}

// ---- the hall: pillars, felt, drifting embers ----
function drawHall(ctx, view) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#171233');
  bg.addColorStop(0.55, '#241448');
  bg.addColorStop(1, '#120b28');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // arched windows with ember light
  for (const x of [120, 640, 1160]) {
    const glow = ctx.createRadialGradient(x, 150, 10, x, 150, 300);
    glow.addColorStop(0, 'rgba(255,150,60,0.20)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 300, 0, 600, 460);
    ctx.fillStyle = 'rgba(255,190,110,0.10)';
    ctx.beginPath();
    ctx.moveTo(x - 52, 300); ctx.lineTo(x - 52, 110);
    ctx.quadraticCurveTo(x, 30, x + 52, 110);
    ctx.lineTo(x + 52, 300); ctx.closePath(); ctx.fill();
  }
  // pillars
  for (const x of [36, 1212]) {
    ctx.fillStyle = '#2c1e52';
    ctx.fillRect(x, 0, 32, H);
    ctx.fillStyle = 'rgba(232,182,76,0.35)';
    ctx.fillRect(x, 0, 3, H); ctx.fillRect(x + 29, 0, 3, H);
  }
  // the duelling table: deep teal felt, gold rim
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(640, 372, 560, 262, 0, 0, Math.PI * 2);
  const felt = ctx.createRadialGradient(640, 340, 80, 640, 372, 560);
  felt.addColorStop(0, '#175e57');
  felt.addColorStop(0.75, '#0f4742');
  felt.addColorStop(1, '#09322f');
  ctx.fillStyle = felt;
  ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = GOLD; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(232,182,76,0.45)';
  ctx.beginPath(); ctx.ellipse(640, 372, 536, 240, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // lane slots
  for (const side of ['enemy', 'player']) {
    for (let lane = 0; lane < 3; lane++) {
      const r = laneRect(side, lane);
      roundRect(ctx, r.x - 6, r.y - 6, r.w + 12, r.h + 12, 16);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(243,229,195,0.28)';
      ctx.setLineDash([7, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  text(ctx, '✦', 640, 372, 30, 'rgba(232,182,76,0.5)');

  // drifting embers (seeded, so screenshots are stable)
  for (const p of view.embers) {
    const y = (p.y - view.time * p.speed) % H;
    const yy = y < 0 ? y + H : y;
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(view.time * 1.7 + p.phase));
    ctx.fillStyle = '#ffb37a';
    ctx.beginPath();
    ctx.arc(p.x + Math.sin(view.time + p.phase) * 14, yy, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- card art: original emblems from plain shapes ----
function drawArt(ctx, art, cx, cy, r, suit) {
  const s = SUITS[suit];
  const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, r * 1.5);
  halo.addColorStop(0, s.glow);
  halo.addColorStop(0.55, s.color);
  halo.addColorStop(1, s.deep);
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.28, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();

  ctx.fillStyle = '#1c1230';
  ctx.strokeStyle = '#1c1230';
  const u = r / 30; // unit
  const poly = (pts) => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(cx + px * u, cy + py * u) : ctx.moveTo(cx + px * u, cy + py * u)));
    ctx.closePath(); ctx.fill();
  };
  const disc = (dx, dy, rad) => { ctx.beginPath(); ctx.arc(cx + dx * u, cy + dy * u, rad * u, 0, Math.PI * 2); ctx.fill(); };

  switch (art) {
    case 'imp': poly([[-16, -22], [-6, -8], [-20, -4]]); poly([[16, -22], [6, -8], [20, -4]]); disc(0, 2, 15); break;
    case 'fox': poly([[-18, -20], [-4, -6], [-16, 2]]); poly([[18, -20], [4, -6], [16, 2]]); poly([[-15, -4], [15, -4], [0, 24]]); break;
    case 'brute': disc(0, -6, 14); poly([[-22, 24], [-16, 2], [16, 2], [22, 24]]); break;
    case 'knight': case 'shield': poly([[0, -24], [17, -16], [17, 6], [0, 25], [-17, 6], [-17, -16]]); break;
    case 'bird': poly([[0, -20], [8, -2], [28, -14], [14, 4], [22, 16], [2, 10], [-2, 24], [-6, 8], [-24, 14], [-13, 0], [-27, -12], [-7, -3]]); break;
    case 'bolt': poly([[6, -26], [-14, 4], [-1, 4], [-7, 26], [15, -6], [2, -6]]); break;
    case 'ash': disc(-10, 8, 11); disc(8, 2, 14); disc(0, 16, 12); break;
    case 'sprite': disc(0, -8, 11); poly([[-6, 2], [6, 2], [14, 24], [-14, 24]]); break;
    case 'warden': poly([[-20, 22], [-12, -18], [0, -8], [12, -18], [20, 22]]); break;
    case 'serpent': ctx.lineWidth = 9 * u; ctx.beginPath(); ctx.moveTo(cx - 18 * u, cy + 20 * u); ctx.bezierCurveTo(cx + 22 * u, cy + 8 * u, cx - 22 * u, cy - 8 * u, cx + 12 * u, cy - 18 * u); ctx.stroke(); disc(15, -19, 7); break;
    case 'queen': poly([[-18, 20], [-18, -14], [-7, -2], [0, -24], [7, -2], [18, -14], [18, 20]]); break;
    case 'wave': ctx.lineWidth = 8 * u; for (const dy of [-12, 2, 16]) { ctx.beginPath(); ctx.moveTo(cx - 24 * u, cy + dy * u); ctx.quadraticCurveTo(cx - 8 * u, cy + (dy - 12) * u, cx + 2 * u, cy + dy * u); ctx.quadraticCurveTo(cx + 12 * u, cy + (dy + 12) * u, cx + 24 * u, cy + dy * u); ctx.stroke(); } break;
    case 'scout': poly([[0, -25], [7, -6], [22, -12], [10, 2], [20, 14], [4, 10], [4, 25], [-4, 25], [-4, 10], [-20, 14], [-10, 2], [-22, -12], [-7, -6]]); break;
    case 'golem': poly([[-16, -20], [16, -20], [22, 24], [-22, 24]]); disc(-7, -6, 3.4); disc(7, -6, 3.4); break;
    case 'duelist': ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(cx - 18 * u, cy + 22 * u); ctx.lineTo(cx + 18 * u, cy - 22 * u); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx + 18 * u, cy + 22 * u); ctx.lineTo(cx - 18 * u, cy - 22 * u); ctx.stroke(); disc(0, 0, 5); break;
    case 'treant': disc(0, -12, 17); poly([[-6, 0], [6, 0], [11, 25], [-11, 25]]); break;
    case 'leaf': poly([[0, -25], [17, -4], [8, 16], [0, 25], [-8, 16], [-17, -4]]); break;
    case 'acolyte': disc(0, -12, 10); poly([[-15, 25], [0, -2], [15, 25]]); break;
    case 'lancer': poly([[20, -24], [24, 18], [10, 12], [-16, 22], [-8, 6]]); break;
    case 'owl': disc(0, 0, 18); ctx.fillStyle = '#fff6dd'; disc(-7, -5, 6); disc(7, -5, 6); ctx.fillStyle = '#1c1230'; disc(-7, -5, 2.8); disc(7, -5, 2.8); poly([[-4, 3], [4, 3], [0, 10]]); break;
    case 'dragon': poly([[-24, 6], [-8, -16], [4, -24], [10, -8], [26, -18], [16, 2], [24, 16], [4, 10], [-4, 24], [-10, 8]]); break;
    case 'star': poly([[0, -26], [6, -8], [24, -8], [10, 3], [15, 21], [0, 11], [-15, 21], [-10, 3], [-24, -8], [-6, -8]]); break;
    default: disc(0, 0, 16);
  }
}

// One card face. `creature` (a board state) overrides atk/hp and shows
// readiness; `opts` carries selection / playability / dimming.
export function drawCard(ctx, x, y, w, h, card, opts = {}) {
  const s = SUITS[card.suit];
  const creature = opts.creature;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  // shadow + body
  roundRect(ctx, x + 4, y + 7, w, h, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, '#fdf3d8');
  body.addColorStop(1, '#ecd9ac');
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = body; ctx.fill();
  ctx.lineWidth = opts.selected ? 6 : 3;
  ctx.strokeStyle = opts.selected ? '#ffd94d' : s.deep;
  ctx.stroke();
  // suit band
  ctx.save();
  roundRect(ctx, x, y, w, h, 14); ctx.clip();
  ctx.fillStyle = s.color;
  ctx.fillRect(x, y, w, h * 0.16);
  ctx.fillStyle = s.deep;
  ctx.fillRect(x, y + h * 0.16, w, 3);
  ctx.restore();

  const nameSize = w > 150 ? 20 : 15;
  text(ctx, card.name, x + w / 2 + w * 0.07, y + h * 0.085, nameSize, '#ffffff');
  // art window
  drawArt(ctx, card.art, x + w / 2, y + h * 0.42, w * 0.27, card.suit);
  text(ctx, `${s.glyph} ${s.name.toUpperCase()} ${card.kind === 'spell' ? 'SPELL' : ''}`, x + w / 2, y + h * 0.665, w > 150 ? 15 : 12.5, s.deep);
  wrapText(ctx, card.text, x + w / 2, y + h * 0.745, w - 16, w > 150 ? 15.5 : 12.5, INK, w > 150 ? 19 : 15);

  // cost gem (top-left, overlapping the band)
  ctx.beginPath(); ctx.arc(x + 2, y + 2, w * 0.135, 0, Math.PI * 2);
  ctx.fillStyle = '#2b6cb0'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#bfe3ff'; ctx.stroke();
  text(ctx, String(card.cost), x + 2, y + 3, w * 0.18, '#ffffff');

  if (card.kind === 'creature') {
    const atk = creature ? creature.atk : card.atk;
    const hp = creature ? creature.hp : card.hp;
    const hurt = creature && creature.hp < creature.maxHp;
    const buffed = creature && creature.atk > card.atk;
    // attack (bottom-left, sword) and life (bottom-right, heart)
    ctx.beginPath(); ctx.arc(x + 6, y + h - 6, w * 0.17, 0, Math.PI * 2);
    ctx.fillStyle = '#b7791f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffe9a8'; ctx.stroke();
    text(ctx, String(atk), x + 6, y + h - 5, w * 0.22, buffed ? '#d6ffd0' : '#ffffff');
    ctx.beginPath(); ctx.arc(x + w - 6, y + h - 6, w * 0.17, 0, Math.PI * 2);
    ctx.fillStyle = hurt ? '#c53030' : '#9b2c4a'; ctx.fill(); ctx.strokeStyle = '#ffd3dd'; ctx.stroke();
    text(ctx, String(hp), x + w - 6, y + h - 5, w * 0.22, '#ffffff');
    if (creature?.ready && opts.showReady) {
      roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 16);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,217,77,0.95)'; ctx.stroke();
      text(ctx, '★ READY ★', x + w / 2, y - 14, 14.5, '#ffd94d');
    }
    if (creature?.justPlayed && !creature.ready) text(ctx, 'summoning…', x + w / 2, y + h + 14, 13.5, 'rgba(243,229,195,0.85)');
  }
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h, angle = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(angle);
  roundRect(ctx, -w / 2 + 3, -h / 2 + 5, w, h, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fill();
  const body = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  body.addColorStop(0, '#3b2a6b'); body.addColorStop(1, '#1d1440');
  roundRect(ctx, -w / 2, -h / 2, w, h, 12);
  ctx.fillStyle = body; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
  roundRect(ctx, -w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 9);
  ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(232,182,76,0.6)'; ctx.stroke();
  text(ctx, '◆', 0, -6, w * 0.42, '#ff7a3c');
  text(ctx, 'EMBER', 0, h * 0.24, w * 0.17, PARCHMENT);
  text(ctx, 'COURT', 0, h * 0.37, w * 0.17, PARCHMENT);
  ctx.restore();
}

// Hero medallion: portrait disc, name, big life total, armour, energy gems.
function drawHero(ctx, view, side) {
  const duel = view.duel;
  const hero = side === 'player' ? duel.player : duel.enemy;
  const spot = side === 'player' ? LAYOUT.playerHero : LAYOUT.enemyHero;
  const targeted = view.targetHero === side;
  ctx.save();
  ctx.beginPath(); ctx.arc(spot.x, spot.y, spot.r, 0, Math.PI * 2);
  const disc = ctx.createRadialGradient(spot.x - 12, spot.y - 14, 8, spot.x, spot.y, spot.r);
  disc.addColorStop(0, side === 'player' ? '#2f7d6b' : '#7a2b4a');
  disc.addColorStop(1, side === 'player' ? '#123c33' : '#3c1226');
  ctx.fillStyle = disc; ctx.fill();
  ctx.lineWidth = targeted ? 7 : 4;
  ctx.strokeStyle = targeted ? '#ff5a5a' : GOLD;
  ctx.stroke();
  text(ctx, side === 'player' ? '♞' : '♛', spot.x, spot.y - 8, spot.r * 0.95, PARCHMENT);
  // life badge
  ctx.beginPath(); ctx.arc(spot.x + spot.r - 4, spot.y + spot.r - 8, 24, 0, Math.PI * 2);
  ctx.fillStyle = hero.hp <= 8 ? '#c53030' : '#9b2c4a'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffd3dd'; ctx.stroke();
  text(ctx, String(Math.max(0, hero.hp)), spot.x + spot.r - 4, spot.y + spot.r - 7, 27, '#ffffff');
  if (hero.armour > 0) {
    ctx.beginPath(); ctx.arc(spot.x - spot.r + 2, spot.y + spot.r - 8, 19, 0, Math.PI * 2);
    ctx.fillStyle = '#4a5a6b'; ctx.fill(); ctx.strokeStyle = '#cfe3f5'; ctx.stroke();
    text(ctx, `⛨${hero.armour}`, spot.x - spot.r + 2, spot.y + spot.r - 7, 17, '#ffffff');
  }
  ctx.restore();

  const labelX = spot.x + spot.r + 18;
  text(ctx, hero.name, labelX, spot.y - 24, 25, PARCHMENT, 'left');
  // life bar
  const barW = 210;
  roundRect(ctx, labelX, spot.y - 6, barW, 16, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
  const frac = Math.max(0, hero.hp / hero.maxHp);
  roundRect(ctx, labelX + 2, spot.y - 4, (barW - 4) * frac, 12, 6);
  ctx.fillStyle = frac > 0.35 ? '#e05260' : '#ff2e2e'; ctx.fill();
  text(ctx, `♥ ${Math.max(0, hero.hp)} / ${hero.maxHp}`, labelX, spot.y + 24, 17, '#ffd3dd', 'left');
  if (side === 'player') {
    // energy gems
    for (let i = 0; i < 7; i++) {
      const gx = labelX + 12 + i * 27;
      const lit = i < hero.energy;
      const exists = i < Math.max(hero.maxEnergy, hero.energy);
      if (!exists) continue;
      ctx.beginPath();
      ctx.moveTo(gx, spot.y + 44); ctx.lineTo(gx + 10, spot.y + 55); ctx.lineTo(gx, spot.y + 66); ctx.lineTo(gx - 10, spot.y + 55);
      ctx.closePath();
      ctx.fillStyle = lit ? '#57b6ff' : 'rgba(87,182,255,0.18)';
      ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = '#bfe3ff'; ctx.stroke();
    }
    text(ctx, `◆ ENERGY ${hero.energy}`, labelX + 74, spot.y - 24, 16, '#bfe3ff', 'left');
  } else {
    text(ctx, duel.rival.title, labelX + 38, spot.y + 46, 15.5, 'rgba(243,229,195,0.75)', 'left', '600', 'Georgia, serif');
  }
}

function drawButton(ctx, button, view) {
  const hovered = view.hoverButton === button.id;
  const disabled = button.id === 'end-turn' && view.duel?.phase !== 'play';
  ctx.save();
  if (disabled) ctx.globalAlpha = 0.45;
  roundRect(ctx, button.x, button.y + 5, button.w, button.h, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
  const fill = ctx.createLinearGradient(button.x, button.y, button.x, button.y + button.h);
  fill.addColorStop(0, hovered ? '#c94f2e' : '#a83c22');
  fill.addColorStop(1, '#6e2413');
  roundRect(ctx, button.x, button.y, button.w, button.h, 16);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
  text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + 1, button.h > 60 ? 25 : 19, '#fff3d6');
  ctx.restore();
}

// The full duel table.
function drawDuel(ctx, view) {
  const duel = view.duel;
  drawHall(ctx, view);
  drawHero(ctx, view, 'enemy');
  drawHero(ctx, view, 'player');

  // rival's hand (backs) + both decks
  const enemyHand = duel.enemy.hand.length;
  for (let i = 0; i < enemyHand; i++) {
    drawCardBack(ctx, 1006 + i * 34, 14, 62, 88, (i - enemyHand / 2) * 0.05);
  }
  drawCardBack(ctx, 1188, 196, 66, 94, 0.06);
  text(ctx, `deck ${duel.enemy.deck.length}`, 1221, 308, 15, 'rgba(243,229,195,0.85)');
  drawCardBack(ctx, 1188, 404, 66, 94, -0.06);
  text(ctx, `your deck ${duel.player.deck.length}`, 1221, 516, 15, 'rgba(243,229,195,0.85)');

  // round, crowns, score — top centre
  text(ctx, `ROUND ${duel.round}`, 640, 34, 24, PARCHMENT);
  for (let i = 0; i < RIVALS.length; i++) {
    const taken = i < duel.rivalIndex || (duel.winner === 'player' && i === duel.rivalIndex);
    text(ctx, '♛', 596 + i * 44, 70, 30, taken ? GOLD : 'rgba(243,229,195,0.3)');
  }
  text(ctx, `SCORE ${duelScore(duel)}`, 640, 98, 16, 'rgba(243,229,195,0.8)');

  // creatures on the lanes
  for (const side of ['enemy', 'player']) {
    const hero = side === 'player' ? duel.player : duel.enemy;
    hero.lanes.forEach((creature, lane) => {
      if (!creature) return;
      const r = laneRect(side, lane);
      const lunge = view.lunges?.[`${side}-${lane}`] ?? 0;
      const dy = (side === 'player' ? -1 : 1) * lunge * 46;
      const targeted = view.targetLanes?.some((t) => t.side === side && t.lane === lane);
      if (targeted) {
        roundRect(ctx, r.x - 12, r.y - 12 + dy, r.w + 24, r.h + 24, 18);
        ctx.lineWidth = 5; ctx.strokeStyle = '#ff5a5a'; ctx.stroke();
      }
      drawCard(ctx, r.x, r.y + dy, r.w, r.h, CARD_BY_ID[creature.cardId], {
        creature,
        selected: view.selectedLane === lane && side === 'player',
        showReady: side === 'player' && duel.phase === 'play',
      });
    });
  }


  // the player's hand
  const hand = duel.player.hand;
  hand.forEach((cardId, i) => {
    const card = CARD_BY_ID[cardId];
    const r = handCardRect(i, hand.length);
    const lifted = view.selectedHand === i || view.hoverHand === i;
    const y = r.y - (lifted ? 20 : 0);
    const playable = duel.phase === 'play' && card.cost <= duel.player.energy;
    drawCard(ctx, r.x, y, r.w, r.h, card, { selected: view.selectedHand === i, dim: !playable && duel.phase === 'play' });
    text(ctx, String(i + 1), r.cx, y + r.h + 15, 15, 'rgba(243,229,195,0.75)');
  });

  // enlarged preview of the selected / hovered hand card
  const previewIndex = view.selectedHand ?? view.hoverHand;
  if (previewIndex != null && hand[previewIndex]) {
    drawCard(ctx, 18, 178, 172, 240, CARD_BY_ID[hand[previewIndex]], { selected: true });
  }

  // message / hint line above the hand
  if (view.message) {
    roundRect(ctx, 330, 486, 620, 30, 15);
    ctx.fillStyle = 'rgba(10,6,26,0.72)'; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(232,182,76,0.55)'; ctx.stroke();
    text(ctx, view.message, 640, 502, 17.5, '#ffe9a8');
  }

  for (const button of buttonsFor(view)) drawButton(ctx, button, view);

  // banner (harmony, round, rival name…)
  if (view.banner && view.time < view.banner.until) {
    const a = Math.min(1, (view.banner.until - view.time) / 0.4);
    ctx.save();
    ctx.globalAlpha = a;
    roundRect(ctx, 340, 338, 600, 74, 18);
    ctx.fillStyle = 'rgba(20,10,40,0.88)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
    text(ctx, view.banner.title, 640, 364, 34, '#ffd94d');
    if (view.banner.sub) text(ctx, view.banner.sub, 640, 394, 18, PARCHMENT);
    ctx.restore();
  }

  // floating combat numbers
  for (const f of view.floaters) {
    const age = view.time - f.at;
    if (age > 1.15) continue;
    ctx.save();
    ctx.globalAlpha = 1 - age / 1.15;
    text(ctx, f.text, f.x, f.y - age * 56, f.size ?? 34, f.color);
    ctx.restore();
  }

  if (view.showHelp) drawHelp(ctx);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(8,5,20,0.82)';
  ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 290, 96, 700, 528, 22);
  ctx.fillStyle = '#1d1440'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
  text(ctx, 'HOW TO DUEL', 640, 140, 38, '#ffd94d');
  const lines = [
    'Reduce the rival to 0 ♥ before she does the same to you.',
    'Click a card (or press 1–7), then click a lane to play a creature,',
    'or a target for a spell. Energy refills and grows each round.',
    'Click a READY creature, then its target. A creature strikes the',
    'foe across its lane — or the hero if that lane is empty.',
    'GUARD creatures must be attacked first. SWIFT attacks at once.',
    'DRAIN heals your hero. SPARK singes the rival when played.',
    'COURT HARMONY: a 2nd card of the same suit in one turn refunds',
    '1 energy; a 3rd also draws a card. Chain your suits!',
    'Beat all three courtiers to take the Ember Crown.',
    '',
    'Keys: 1–7 select · ←/→ lane · Enter play/attack · E end turn',
    'H help · M mute · Esc cancel',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 192 + i * 33, 20, PARCHMENT, 'center', '600'));
}

// Title screen: name, the three courtiers, the rules in one panel.
function drawTitle(ctx, view) {
  drawHall(ctx, view);
  ctx.fillStyle = 'rgba(10,6,26,0.45)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '◆', 640, 74, 44, '#ff7a3c');
  text(ctx, 'EMBER COURT', 640, 140, 92, '#ffd94d');
  text(ctx, 'A duel of burning cards — three courtiers, one crown', 640, 196, 25, PARCHMENT, 'center', '600', 'Georgia, serif');

  // the ladder
  RIVALS.forEach((rival, i) => {
    const x = 196 + i * 304;
    roundRect(ctx, x, 232, 280, 204, 18);
    ctx.fillStyle = 'rgba(29,20,64,0.92)'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = GOLD; ctx.stroke();
    text(ctx, '♛', x + 140, 272, 44, GOLD);
    text(ctx, rival.name, x + 140, 316, 27, PARCHMENT);
    text(ctx, rival.title, x + 140, 344, 16, 'rgba(243,229,195,0.75)', 'center', '600');
    text(ctx, `♥ ${rival.hp}`, x + 140, 374, 22, '#ff8fa3');
    wrapText(ctx, rival.blurb, x + 140, 398, 248, 15, 'rgba(243,229,195,0.85)', 19);
  });

  roundRect(ctx, 196, 452, 888, 118, 18);
  ctx.fillStyle = 'rgba(10,6,26,0.78)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(232,182,76,0.6)'; ctx.stroke();
  const rules = [
    'Play creatures into 3 lanes and strike across them — or past them, at the hero.',
    'Chain two cards of one suit for COURT HARMONY: +1 energy, a third draws.',
    'Mouse or keys 1–7 · Enter · E to end your turn · H for help',
  ];
  rules.forEach((line, i) => text(ctx, line, 640, 482 + i * 34, 20.5, PARCHMENT, 'center', '600'));

  for (const button of buttonsFor(view)) drawButton(ctx, button, view);
}

// Win / loss overlay over the final table.
function drawOver(ctx, view) {
  drawDuel(ctx, { ...view, screen: 'duel', message: null, banner: null });
  const duel = view.duel;
  const won = duel.winner === 'player';
  const crowned = won && duel.rivalIndex >= RIVALS.length - 1;
  ctx.fillStyle = won ? 'rgba(30,18,4,0.62)' : 'rgba(6,4,16,0.72)';
  ctx.fillRect(0, 0, W, H);

  roundRect(ctx, 290, 108, 700, 404, 24);
  ctx.fillStyle = 'rgba(24,15,52,0.96)'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = won ? GOLD : '#5a4a7a'; ctx.stroke();

  text(ctx, crowned ? '♛' : won ? '✦' : '☾', 640, 168, 58, won ? GOLD : '#9a8ab5');
  text(ctx, crowned ? 'THE EMBER CROWN IS YOURS' : won ? 'VICTORY' : 'DEFEAT', 640, 232, crowned ? 44 : 64, won ? '#ffd94d' : '#c9bce0');
  text(ctx, won
    ? (crowned ? 'The Ashen Queen bows. The court is yours.' : `${duel.rival.name} yields the lane. The next courtier awaits.`)
    : `${duel.rival.name} keeps her seat — this time.`,
  640, 282, 21, PARCHMENT, 'center', '600');

  const s = duel.stats;
  const rows = [
    ['Rounds fought', duel.round],
    ['Damage dealt', s.damageDealt],
    ['Creatures slain', s.creaturesSlain],
    ['Court Harmonies', s.harmonies],
    ['Life remaining', Math.max(0, duel.player.hp)],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 470, 322 + i * 32, 20, 'rgba(243,229,195,0.85)', 'left', '600');
    text(ctx, String(value), 810, 322 + i * 32, 22, PARCHMENT, 'right');
  });
  text(ctx, `SCORE  ${duelScore(duel)}`, 640, 482, 30, '#ffd94d');

  for (const button of buttonsFor(view)) drawButton(ctx, button, view);
}

export function draw(ctx, view) {
  ctx.clearRect(0, 0, W, H);
  if (view.screen === 'title') drawTitle(ctx, view);
  else if (view.screen === 'over') drawOver(ctx, view);
  else drawDuel(ctx, view);
}
