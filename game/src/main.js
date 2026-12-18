// EMBER COURT — game glue: screens, mouse + keyboard input, animation,
// sound, the rival's turn replay, and the staged screenshot scenes
// (?shot=cover|title|victory|defeat&seed=N renders a real, fixed moment of
// the game so screenshots are honest renders of this code).

import { CARD_BY_ID, RIVALS, SUITS, mulberry32 } from './cards.js';
import {
  attack, attackTargets, canPlay, endTurn, makeCreature, newDuel,
  playCreature, playSpell,
} from './engine.js';
import { W, H, LAYOUT, buttonsFor, draw, handCardRect, heroRect, laneRect } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 20261218) || 20261218;
const shot = params.get('shot');

const emberRng = mulberry32(99);
const view = {
  screen: 'title',
  duel: null,
  selectedHand: null,
  selectedLane: null,
  hoverHand: null,
  hoverButton: null,
  targetLanes: [],
  targetHero: null,
  message: null,
  banner: null,
  floaters: [],
  lunges: {},
  embers: Array.from({ length: 70 }, () => ({
    x: emberRng() * W, y: emberRng() * H, r: 1 + emberRng() * 2.4,
    speed: 9 + emberRng() * 22, phase: emberRng() * Math.PI * 2,
  })),
  time: 0,
  showHelp: false,
  busy: false, // replaying the rival's turn
};

function banner(title, sub = '', seconds = 1.9) {
  view.banner = { title, sub, until: view.time + seconds };
}

function floater(text, x, y, color = '#ffd94d', size = 34) {
  view.floaters.push({ text, x, y, color, size, at: view.time });
}

function laneCentre(side, lane) {
  const r = laneRect(side, lane);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function heroCentre(side) {
  const spot = side === 'player' ? LAYOUT.playerHero : LAYOUT.enemyHero;
  return { x: spot.x, y: spot.y };
}

// Turn engine events into sound, floaters, lunges and log lines.
function presentEvents(events, { instant = false } = {}) {
  const lines = [];
  for (const event of events) {
    const card = event.cardId ? CARD_BY_ID[event.cardId] : null;
    switch (event.type) {
      case 'played':
        lines.push(`${event.side === 'player' ? 'You play' : view.duel.rival.name + ' plays'} ${card.name}.`);
        if (!instant) sfx.play();
        break;
      case 'spell':
        lines.push(`${event.side === 'player' ? 'You cast' : view.duel.rival.name + ' casts'} ${card.name}!`);
        if (!instant) sfx.spell();
        break;
      case 'attack': {
        const key = `${event.side}-${event.lane}`;
        view.lunges[key] = 1;
        setTimeout(() => { view.lunges[key] = 0; }, 260);
        if (!instant) sfx.attack();
        break;
      }
      case 'creature-damage': {
        const c = laneCentre(event.side, event.lane);
        floater(`-${event.amount}`, c.x, c.y - 40, '#ff8fa3', 36);
        break;
      }
      case 'creature-died': {
        const c = laneCentre(event.side, event.lane);
        floater('✦', c.x, c.y, '#ffffff', 44);
        lines.push(`${card.name} falls.`);
        if (!instant) sfx.died();
        break;
      }
      case 'hero-damage': {
        const c = heroCentre(event.side);
        if (event.amount > 0) floater(`-${event.amount} ♥`, c.x + 40, c.y - 30, '#ff5a5a', 40);
        if (event.soaked > 0) floater(`⛨ -${event.soaked}`, c.x + 40, c.y + 6, '#bfe3ff', 26);
        if (!instant && event.amount > 0) sfx.hurt();
        break;
      }
      case 'healed': {
        const c = heroCentre(event.side);
        floater(`+${event.amount} ♥`, c.x + 40, c.y - 30, '#8fe388', 34);
        if (!instant) sfx.heal();
        break;
      }
      case 'armour': {
        const c = heroCentre(event.side);
        floater(`⛨ +${event.amount}`, c.x + 40, c.y - 30, '#bfe3ff', 32);
        break;
      }
      case 'buffed': {
        const c = laneCentre(event.side, event.lane);
        floater('+2/+3', c.x, c.y - 40, '#8fe388', 34);
        break;
      }
      case 'drew':
        lines.push(`${event.side === 'player' ? 'You draw' : view.duel.rival.name + ' draws'} ${event.amount} cards.`);
        break;
      case 'harmony': {
        const suit = SUITS[event.suit];
        if (event.side === 'player') {
          banner('COURT HARMONY!', event.bonus === 'energy'
            ? `Two ${suit.name} cards — +1 energy`
            : `Three ${suit.name} cards — draw a card`);
          if (!instant) sfx.harmony();
        }
        lines.push(`Court Harmony (${suit.name})!`);
        break;
      }
      case 'round':
        lines.push(`Round ${event.round} — your move.`);
        break;
      case 'duel-over':
        break;
    }
  }
  return lines;
}

function afterAction(events) {
  const lines = presentEvents(events);
  if (lines.length) view.message = lines[lines.length - 1];
  clearSelection();
  if (view.duel.phase === 'over') finishDuel();
}

function clearSelection() {
  view.selectedHand = null;
  view.selectedLane = null;
  view.targetLanes = [];
  view.targetHero = null;
}

function finishDuel() {
  const won = view.duel.winner === 'player';
  view.screen = 'over';
  view.message = null;
  if (won) sfx.win(); else sfx.lose();
}

function startDuel(rivalIndex) {
  view.duel = newDuel(seed + rivalIndex * 7919, rivalIndex);
  view.screen = 'duel';
  clearSelection();
  view.floaters = [];
  const rival = RIVALS[rivalIndex];
  banner(rival.name.toUpperCase(), rival.title, 2.2);
  view.message = 'Play a card (click or 1–7), then attack with READY creatures. E ends your turn.';
}

// The rival's whole turn is computed by the engine at once, then replayed
// beat by beat — lunges, numbers, sounds and log lines — so it reads clearly.
function playerEndsTurn() {
  const duel = view.duel;
  if (!duel || duel.phase !== 'play' || view.busy) return;
  clearSelection();
  sfx.endTurn();
  view.busy = true;
  view.message = `${duel.rival.name} considers her hand…`;
  const events = endTurn(duel);
  let delay = 650;
  for (const event of events) {
    setTimeout(() => {
      const lines = presentEvents([event]);
      if (lines.length) view.message = lines[lines.length - 1];
    }, delay);
    delay += event.type === 'attack' ? 620 : 480;
  }
  setTimeout(() => {
    view.busy = false;
    if (duel.phase === 'over') finishDuel();
    else if (!view.message?.startsWith('Round')) view.message = `Round ${duel.round} — your move.`;
  }, delay + 150);
}

// ---- what a selected hand card wants next ----
function spellNeedsTarget(card) {
  return ['bolt', 'smite', 'buff'].includes(card.spell);
}

function refreshTargets() {
  view.targetLanes = [];
  view.targetHero = null;
  const duel = view.duel;
  if (!duel || duel.phase !== 'play') return;
  if (view.selectedLane != null) {
    for (const target of attackTargets(duel, 'player', view.selectedLane)) {
      if (target.hero) view.targetHero = target.side;
      else view.targetLanes.push(target);
    }
  } else if (view.selectedHand != null) {
    const card = CARD_BY_ID[duel.player.hand[view.selectedHand]];
    if (card?.kind === 'spell' && spellNeedsTarget(card)) {
      const sides = card.spell === 'buff' ? ['player'] : card.spell === 'smite' ? ['enemy'] : ['enemy', 'player'];
      for (const side of sides) {
        const hero = side === 'player' ? duel.player : duel.enemy;
        hero.lanes.forEach((creature, lane) => { if (creature) view.targetLanes.push({ side, lane }); });
        if (card.spell === 'bolt') view.targetHero = side === 'enemy' ? 'enemy' : view.targetHero;
      }
    }
  }
}

function selectHand(index) {
  const duel = view.duel;
  const card = CARD_BY_ID[duel.player.hand[index]];
  if (!card) return;
  view.selectedLane = null;
  view.selectedHand = view.selectedHand === index ? null : index;
  sfx.select();
  if (view.selectedHand != null) {
    if (card.cost > duel.player.energy) view.message = `${card.name} needs ${card.cost} energy — you have ${duel.player.energy}.`;
    else if (card.kind === 'creature') view.message = `Choose a lane for ${card.name} (click a lane, or ←/→ then Enter).`;
    else if (spellNeedsTarget(card)) view.message = `Choose a target for ${card.name}.`;
    else view.message = `Press Enter (or click ${card.name} again) to cast it.`;
  }
  refreshTargets();
}

function selectLane(lane) {
  const duel = view.duel;
  const creature = duel.player.lanes[lane];
  if (!creature) return;
  view.selectedHand = null;
  if (!creature.ready) {
    view.message = `${CARD_BY_ID[creature.cardId].name} is still summoning — it attacks next round.`;
    sfx.denied();
    return;
  }
  view.selectedLane = view.selectedLane === lane ? null : lane;
  sfx.select();
  if (view.selectedLane != null) {
    const targets = attackTargets(duel, 'player', lane);
    view.message = targets[0]?.hero
      ? 'The lane is open — click the rival (or Enter) to strike her directly!'
      : 'Click the highlighted foe to attack (Enter for the first target).';
  }
  refreshTargets();
}

function tryPlayCreature(lane) {
  const duel = view.duel;
  const problem = canPlay(duel, 'player', view.selectedHand, lane);
  if (problem) { view.message = problem; sfx.denied(); return; }
  afterAction(playCreature(duel, 'player', view.selectedHand, lane));
}

function tryCastSpell(target) {
  const events = playSpell(view.duel, 'player', view.selectedHand, target);
  if (!events) { view.message = 'That spell cannot be cast there.'; sfx.denied(); return; }
  afterAction(events);
}

function tryAttack(target) {
  const events = attack(view.duel, 'player', view.selectedLane, target);
  if (!events) { view.message = 'That target cannot be attacked — guards first!'; sfx.denied(); return; }
  afterAction(events);
}

function activateButton(id) {
  if (id === 'begin') startDuel(0);
  else if (id === 'next') startDuel(view.duel.rivalIndex + 1);
  else if (id === 'retry') startDuel(view.duel.rivalIndex);
  else if (id === 'again') startDuel(0);
  else if (id === 'title') { view.screen = 'title'; view.duel = null; }
  else if (id === 'end-turn') playerEndsTurn();
}

// ---- mouse ----
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

canvas.addEventListener('mousemove', (event) => {
  const point = canvasPoint(event);
  view.hoverButton = buttonsFor(view).find((b) => inside(point, b))?.id ?? null;
  view.hoverHand = null;
  if (view.screen === 'duel' && view.duel) {
    const hand = view.duel.player.hand;
    for (let i = hand.length - 1; i >= 0; i--) {
      if (inside(point, handCardRect(i, hand.length))) { view.hoverHand = i; break; }
    }
  }
  canvas.style.cursor = view.hoverButton || view.hoverHand != null ? 'pointer' : 'default';
});

canvas.addEventListener('click', (event) => {
  if (view.busy) return;
  const point = canvasPoint(event);
  const button = buttonsFor(view).find((b) => inside(point, b));
  if (button) { activateButton(button.id); return; }
  if (view.screen !== 'duel' || !view.duel || view.duel.phase !== 'play') return;
  const duel = view.duel;

  // hand card?
  const hand = duel.player.hand;
  for (let i = hand.length - 1; i >= 0; i--) {
    if (inside(point, handCardRect(i, hand.length))) {
      const card = CARD_BY_ID[hand[i]];
      if (view.selectedHand === i && card.kind === 'spell' && !spellNeedsTarget(card) && card.cost <= duel.player.energy) {
        tryCastSpell(null);
      } else selectHand(i);
      return;
    }
  }

  // a lane (either side)?
  for (const side of ['enemy', 'player']) {
    for (let lane = 0; lane < 3; lane++) {
      if (!inside(point, laneRect(side, lane))) continue;
      if (view.selectedLane != null && side === 'enemy') { tryAttack({ side, lane }); return; }
      if (view.selectedHand != null) {
        const card = CARD_BY_ID[hand[view.selectedHand]];
        if (card.kind === 'creature' && side === 'player') { tryPlayCreature(lane); return; }
        if (card.kind === 'spell' && spellNeedsTarget(card)) { tryCastSpell({ side, lane }); return; }
      }
      if (side === 'player') selectLane(lane);
      return;
    }
  }

  // a hero?
  for (const side of ['enemy', 'player']) {
    if (!inside(point, heroRect(side))) continue;
    if (view.selectedLane != null && side === 'enemy') { tryAttack({ side, hero: true }); return; }
    if (view.selectedHand != null) {
      const card = CARD_BY_ID[hand[view.selectedHand]];
      if (card.kind === 'spell' && card.spell === 'bolt') { tryCastSpell({ side, hero: true }); return; }
    }
    return;
  }
  clearSelection();
  refreshTargets();
});

// ---- keyboard ----
let laneCursor = 1;
document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); view.message = isMuted() ? 'Sound off.' : 'Sound on.'; return; }
  if (key === 'h') { view.showHelp = !view.showHelp; return; }
  if (view.showHelp) { view.showHelp = false; return; }
  if (view.busy) return;

  if (view.screen === 'title' && (key === 'enter' || key === ' ')) { startDuel(0); return; }
  if (view.screen === 'over' && key === 'enter') {
    activateButton(buttonsFor(view)[0]?.id);
    return;
  }
  if (view.screen !== 'duel' || !view.duel || view.duel.phase !== 'play') return;
  const duel = view.duel;

  if (/^[1-7]$/.test(key)) {
    const index = Number(key) - 1;
    if (index < duel.player.hand.length) selectHand(index);
  } else if (key === 'arrowleft' || key === 'arrowright') {
    laneCursor = Math.max(0, Math.min(2, laneCursor + (key === 'arrowleft' ? -1 : 1)));
    view.message = `Lane ${laneCursor + 1} chosen — Enter to confirm.`;
  } else if (key === 'enter') {
    if (view.selectedHand != null) {
      const card = CARD_BY_ID[duel.player.hand[view.selectedHand]];
      if (card.kind === 'creature') tryPlayCreature(laneCursor);
      else if (!spellNeedsTarget(card)) tryCastSpell(null);
      else {
        const target = view.targetHero && card.spell === 'bolt'
          ? { side: 'enemy', hero: true }
          : view.targetLanes[0];
        if (target) tryCastSpell(target);
      }
    } else if (view.selectedLane != null) {
      tryAttack(attackTargets(duel, 'player', view.selectedLane)[0]);
    }
  } else if (key === 'e') {
    playerEndsTurn();
  } else if (key === 'escape') {
    clearSelection();
    refreshTargets();
  }
  event.preventDefault();
});

// ---- staged screenshot scenes (real renders, fixed state) ----
function stageShot(name) {
  if (name === 'title') { view.screen = 'title'; return; }
  const rivalIndex = name === 'victory' ? 2 : name === 'defeat' ? 1 : 1;
  const duel = newDuel(seed, rivalIndex);
  view.duel = duel;
  view.screen = 'duel';
  const place = (side, lane, cardId, ready = true) => {
    const creature = makeCreature(cardId, side);
    creature.ready = ready;
    creature.justPlayed = false;
    (side === 'player' ? duel.player : duel.enemy).lanes[lane] = creature;
    return creature;
  };
  duel.round = 5;
  duel.player.hp = 19; duel.enemy.hp = 14;
  duel.player.energy = 6; duel.player.maxEnergy = 6;
  duel.player.hand = ['searing-bolt', 'phoenix-herald', 'wild-growth', 'tide-sprite', 'starfall'];
  duel.enemy.hand = ['ash-fox', 'reef-warden', 'undertow', 'briar-scout'];
  place('player', 0, 'ember-knight');
  place('player', 1, 'ash-fox');
  const golem = place('player', 2, 'moss-golem');
  golem.hp = 4;
  place('enemy', 0, 'mist-serpent');
  const warden = place('enemy', 1, 'reef-warden');
  warden.hp = 2;
  place('enemy', 2, 'star-acolyte');
  duel.stats = { cardsPlayed: 9, damageDealt: 16, creaturesSlain: 3, harmonies: 2 };
  view.selectedHand = 1; // Phoenix Herald, enlarged in the preview
  view.message = 'Choose a lane for Phoenix Herald — or chain an Ember card for Court Harmony!';
  if (name === 'victory') {
    duel.enemy.hp = 0;
    duel.winner = 'player';
    duel.phase = 'over';
    duel.round = 8;
    duel.player.hp = 11;
    duel.stats = { cardsPlayed: 17, damageDealt: 34, creaturesSlain: 7, harmonies: 4 };
    view.screen = 'over';
    view.selectedHand = null;
    view.message = null;
  }
  if (name === 'defeat') {
    duel.player.hp = 0;
    duel.winner = 'enemy';
    duel.phase = 'over';
    duel.round = 9;
    duel.enemy.hp = 6;
    duel.stats = { cardsPlayed: 15, damageDealt: 22, creaturesSlain: 5, harmonies: 3 };
    view.screen = 'over';
    view.selectedHand = null;
    view.message = null;
  }
  view.time = 2.5; // freeze the embers for a stable render
}

if (shot) stageShot(shot);

// ---- main loop ----
let last = performance.now();
function frame(now) {
  if (!shot) view.time += Math.min(0.05, (now - last) / 1000);
  last = now;
  view.floaters = view.floaters.filter((f) => view.time - f.at < 1.2);
  draw(ctx, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
