// EMBER COURT rules engine. Pure state transitions: every action mutates the
// duel and returns a list of events ({type, ...}) that main.js turns into
// animation, floating numbers, sound and the duel log. No DOM in here, so the
// same engine drives the player, the rival AI and the screenshot scenes.

import { CARD_BY_ID, RIVALS, buildDeck, mulberry32 } from './cards.js';

export const LANES = 3;
export const HAND_LIMIT = 7;
export const MAX_ENERGY = 6;

let nextUid = 1;

export function makeCreature(cardId, owner) {
  const card = CARD_BY_ID[cardId];
  return {
    uid: nextUid++, cardId, owner,
    atk: card.atk, hp: card.hp, maxHp: card.hp,
    keys: [...(card.keys ?? [])],
    ready: card.keys?.includes('swift') ?? false, // swift attacks at once
    justPlayed: true,
  };
}

function makeHero(name, hp) {
  return { name, hp, maxHp: hp, armour: 0, energy: 0, maxEnergy: 3, deck: [], hand: [], lanes: [null, null, null] };
}

// A fresh duel against rival `rivalIndex` of the ladder.
export function newDuel(seed, rivalIndex) {
  const rng = mulberry32(seed);
  const rival = RIVALS[rivalIndex];
  const duel = {
    seed, rivalIndex, rival, rng,
    round: 1, turn: 'player', phase: 'play', // play | rival | over
    player: makeHero('You', 28),
    enemy: makeHero(rival.name, rival.hp),
    suitsPlayedThisTurn: [],
    harmonyDone: false,
    stats: { cardsPlayed: 0, damageDealt: 0, creaturesSlain: 0, harmonies: 0 },
    winner: null,
    log: [],
  };
  // The challenger's deck leans Ember/Thorn (with a splash of the other
  // courts) so Court Harmony is a real plan, not an accident.
  duel.player.deck = buildDeck(rng, ['ember', 'thorn']);
  duel.enemy.deck = buildDeck(rng, rival.suits);
  for (let i = 0; i < 5; i++) { drawCard(duel, 'player'); drawCard(duel, 'enemy'); }
  ensureOpeningHand(duel);
  startTurn(duel, 'player');
  duel.log.push(`Round 1 — your move. Play a card, then attack with ready creatures.`);
  return duel;
}

export function heroOf(duel, side) { return side === 'player' ? duel.player : duel.enemy; }
export function foeOf(side) { return side === 'player' ? 'enemy' : 'player'; }

export function drawCard(duel, side) {
  const hero = heroOf(duel, side);
  if (hero.deck.length === 0) { // fatigue: an empty deck bites
    damageHero(duel, side, 1, []);
    return null;
  }
  const id = hero.deck.pop();
  if (hero.hand.length < HAND_LIMIT) hero.hand.push(id);
  return id;
}

// Guarantee the challenger opens with at least two cards costing 3 or less,
// swapping the priciest opener back into the deck if needed.
function ensureOpeningHand(duel) {
  const hand = duel.player.hand;
  const cheap = () => hand.filter((id) => CARD_BY_ID[id].cost <= 3).length;
  let guard = 0;
  while (cheap() < 2 && guard++ < 5) {
    const deckIndex = duel.player.deck.findIndex((id) => CARD_BY_ID[id].cost <= 3);
    if (deckIndex < 0) break;
    const handIndex = hand.reduce((worst, id, i) =>
      (CARD_BY_ID[id].cost > CARD_BY_ID[hand[worst]].cost ? i : worst), 0);
    [hand[handIndex], duel.player.deck[deckIndex]] = [duel.player.deck[deckIndex], hand[handIndex]];
  }
}

function startTurn(duel, side) {
  const hero = heroOf(duel, side);
  // The challenger moves first and keeps a one-energy tempo edge; the
  // courtiers make it up with bigger life totals and focused decks.
  hero.maxEnergy = Math.min(MAX_ENERGY, (side === 'player' ? 2 : 1) + duel.round);
  hero.energy = hero.maxEnergy;
  for (const creature of hero.lanes) {
    if (creature) { creature.ready = true; creature.justPlayed = false; }
  }
  duel.suitsPlayedThisTurn = [];
  duel.harmonyDone = false;
}

// Damage to a hero soaks into armour first. Returns events via `events`.
export function damageHero(duel, side, amount, events) {
  const hero = heroOf(duel, side);
  const soaked = Math.min(hero.armour, amount);
  hero.armour -= soaked;
  const through = amount - soaked;
  hero.hp -= through;
  if (side === 'enemy') duel.stats.damageDealt += through;
  events.push({ type: 'hero-damage', side, amount: through, soaked });
  checkEnd(duel, events);
  return through;
}

function checkEnd(duel, events) {
  if (duel.phase === 'over') return;
  if (duel.enemy.hp <= 0) { duel.winner = 'player'; duel.phase = 'over'; events.push({ type: 'duel-over', winner: 'player' }); }
  else if (duel.player.hp <= 0) { duel.winner = 'enemy'; duel.phase = 'over'; events.push({ type: 'duel-over', winner: 'enemy' }); }
}

function killIfDead(duel, side, lane, events) {
  const hero = heroOf(duel, side);
  const creature = hero.lanes[lane];
  if (creature && creature.hp <= 0) {
    hero.lanes[lane] = null;
    if (side === 'enemy') duel.stats.creaturesSlain++;
    events.push({ type: 'creature-died', side, lane, cardId: creature.cardId });
  }
}

// Court Harmony: the second card of a suit in one turn refunds 1 energy,
// the third also draws. Checked after every card played.
function applyHarmony(duel, side, suit, events) {
  duel.suitsPlayedThisTurn.push(suit);
  const count = duel.suitsPlayedThisTurn.filter((s) => s === suit).length;
  const hero = heroOf(duel, side);
  if (count === 2 && !duel.harmonyDone) {
    duel.harmonyDone = true;
    hero.energy += 1;
    if (side === 'player') duel.stats.harmonies++;
    events.push({ type: 'harmony', side, suit, bonus: 'energy' });
  } else if (count === 3) {
    drawCard(duel, side);
    events.push({ type: 'harmony', side, suit, bonus: 'draw' });
  }
}

// Can `side` play hand card `handIndex` into `lane` (creatures) right now?
export function canPlay(duel, side, handIndex, lane) {
  if (duel.phase === 'over') return 'The duel is over.';
  const hero = heroOf(duel, side);
  const card = CARD_BY_ID[hero.hand[handIndex]];
  if (!card) return 'No such card.';
  if (card.cost > hero.energy) return `Needs ${card.cost} energy — you have ${hero.energy}.`;
  if (card.kind === 'creature' && hero.lanes[lane]) return 'That lane is occupied.';
  return null;
}

// Play a creature into a lane. Returns events, or null if illegal.
export function playCreature(duel, side, handIndex, lane) {
  if (canPlay(duel, side, handIndex, lane)) return null;
  const hero = heroOf(duel, side);
  const cardId = hero.hand.splice(handIndex, 1)[0];
  const card = CARD_BY_ID[cardId];
  hero.energy -= card.cost;
  const creature = makeCreature(cardId, side);
  hero.lanes[lane] = creature;
  if (side === 'player') duel.stats.cardsPlayed++;
  const events = [{ type: 'played', side, lane, cardId }];
  if (creature.keys.includes('spark')) damageHero(duel, foeOf(side), 1, events);
  applyHarmony(duel, side, card.suit, events);
  return events;
}

// Play a spell. `target` is {side, lane} for a creature, {side, hero:true}
// for a hero, or null for untargeted spells (heal/draw/armour/ashfall).
export function playSpell(duel, side, handIndex, target) {
  const hero = heroOf(duel, side);
  const card = CARD_BY_ID[hero.hand[handIndex]];
  if (!card || card.kind !== 'spell' || card.cost > hero.energy || duel.phase === 'over') return null;
  hero.hand.splice(handIndex, 1);
  hero.energy -= card.cost;
  if (side === 'player') duel.stats.cardsPlayed++;
  const events = [{ type: 'spell', side, cardId: card.id, target }];
  const foe = foeOf(side);
  switch (card.spell) {
    case 'bolt': // any creature or hero
      if (target?.hero) damageHero(duel, target.side, card.power, events);
      else if (target) hurtCreature(duel, target.side, target.lane, card.power, events);
      break;
    case 'smite': // a creature only
      if (target && !target.hero) hurtCreature(duel, target.side, target.lane, card.power, events);
      break;
    case 'ashfall':
      for (let lane = 0; lane < LANES; lane++) hurtCreature(duel, foe, lane, card.power, events);
      break;
    case 'heal':
      hero.hp = Math.min(hero.maxHp, hero.hp + card.power);
      events.push({ type: 'healed', side, amount: card.power });
      break;
    case 'armour':
      hero.armour += card.power;
      events.push({ type: 'armour', side, amount: card.power });
      break;
    case 'draw':
      for (let i = 0; i < card.power; i++) drawCard(duel, side);
      events.push({ type: 'drew', side, amount: card.power });
      break;
    case 'buff':
      if (target && !target.hero) {
        const c = heroOf(duel, target.side).lanes[target.lane];
        if (c) { c.atk += 2; c.hp += 3; c.maxHp += 3; events.push({ type: 'buffed', side: target.side, lane: target.lane }); }
      }
      break;
  }
  applyHarmony(duel, side, card.suit, events);
  return events;
}

export function hurtCreature(duel, side, lane, amount, events) {
  const creature = heroOf(duel, side).lanes[lane];
  if (!creature) return;
  creature.hp -= amount;
  events.push({ type: 'creature-damage', side, lane, amount });
  killIfDead(duel, side, lane, events);
}

// Legal attack targets for the creature in `lane`: guards must be answered
// first; otherwise the creature across the lane, or the hero if it is empty.
export function attackTargets(duel, side, lane) {
  const foe = foeOf(side);
  const foeHero = heroOf(duel, foe);
  const guards = [];
  foeHero.lanes.forEach((c, i) => { if (c?.keys.includes('guard')) guards.push({ side: foe, lane: i }); });
  if (guards.length) return guards;
  if (foeHero.lanes[lane]) return [{ side: foe, lane }];
  return [{ side: foe, hero: true }];
}

// Attack with the creature in `lane` at `target`. Creatures trade damage.
export function attack(duel, side, lane, target) {
  const hero = heroOf(duel, side);
  const attacker = hero.lanes[lane];
  if (!attacker || !attacker.ready || duel.phase === 'over') return null;
  const legal = attackTargets(duel, side, lane);
  const ok = legal.some((t) => t.hero === target.hero && t.lane === target.lane && t.side === target.side);
  if (!ok) return null;
  attacker.ready = false;
  const events = [{ type: 'attack', side, lane, target }];
  const foe = foeOf(side);
  if (target.hero) {
    damageHero(duel, foe, attacker.atk, events);
  } else {
    const defender = heroOf(duel, foe).lanes[target.lane];
    hurtCreature(duel, foe, target.lane, attacker.atk, events);
    if (defender) hurtCreature(duel, side, lane, defender.atk, events);
  }
  if (attacker.keys.includes('drain') && attacker.atk > 0) {
    const sipped = Math.ceil(attacker.atk / 2);
    hero.hp = Math.min(hero.maxHp, hero.hp + sipped);
    events.push({ type: 'healed', side, amount: sipped });
  }
  return events;
}

// Hand the turn over. Returns the events of the rival's whole turn when the
// player ends theirs (main.js replays them with delays), else [].
export function endTurn(duel) {
  if (duel.phase !== 'play') return [];
  duel.phase = 'rival';
  duel.turn = 'enemy';
  drawCard(duel, 'enemy');
  startTurn(duel, 'enemy');
  const events = rivalTurn(duel);
  if (duel.phase !== 'over') {
    duel.round++;
    duel.turn = 'player';
    duel.phase = 'play';
    drawCard(duel, 'player');
    startTurn(duel, 'player');
    events.push({ type: 'round', round: duel.round });
  }
  return events;
}

// ---- The rival AI: greedy plays, sensible trades, lethal awareness. ----
function rivalTurn(duel) {
  const events = [];
  const me = duel.enemy;
  const aggression = duel.rival.aggression;

  // Play cards: biggest affordable creature first, spells when they matter.
  let guard = 0;
  while (guard++ < 8 && duel.phase !== 'over') {
    const move = chooseRivalCard(duel);
    if (!move) break;
    const played = move.lane !== undefined
      ? playCreature(duel, 'enemy', move.handIndex, move.lane)
      : playSpell(duel, 'enemy', move.handIndex, move.target);
    if (!played) break;
    events.push(...played);
  }

  // Attack with everything ready, best trade first.
  for (let lane = 0; lane < LANES; lane++) {
    if (duel.phase === 'over') break;
    const attacker = me.lanes[lane];
    if (!attacker?.ready) continue;
    const target = chooseRivalTarget(duel, lane, aggression);
    const swung = attack(duel, 'enemy', lane, target);
    if (swung) events.push(...swung);
  }
  return events;
}

function chooseRivalCard(duel) {
  const me = duel.enemy;
  const emptyLanes = [0, 1, 2].filter((lane) => !me.lanes[lane]);
  let best = null;
  me.hand.forEach((cardId, handIndex) => {
    const card = CARD_BY_ID[cardId];
    if (card.cost > me.energy) return;
    if (card.kind === 'creature') {
      if (!emptyLanes.length) return;
      // Prefer the lane facing the player's strongest creature.
      const lane = emptyLanes.reduce((a, b) =>
        ((duel.player.lanes[b]?.atk ?? 0) > (duel.player.lanes[a]?.atk ?? 0) ? b : a), emptyLanes[0]);
      const value = card.atk + card.hp + card.cost;
      if (!best || value > best.value) best = { handIndex, lane, value };
    } else if (card.spell === 'bolt' || card.spell === 'smite') {
      const target = bestSpellTarget(duel, card);
      if (target) {
        const value = card.power * 2 + 1;
        if (!best || value > best.value) best = { handIndex, target, value };
      }
    } else if (card.spell === 'heal' && me.hp <= me.maxHp - 5) {
      if (!best || 9 > best.value) best = { handIndex, target: null, value: 9 };
    } else if (card.spell === 'ashfall' && duel.player.lanes.filter(Boolean).length >= 2) {
      if (!best || 11 > best.value) best = { handIndex, target: null, value: 11 };
    } else if (card.spell === 'draw' || card.spell === 'armour') {
      if (!best || 6 > best.value) best = { handIndex, target: null, value: 6 };
    } else if (card.spell === 'buff') {
      const lane = me.lanes.findIndex(Boolean);
      if (lane >= 0 && (!best || 8 > best.value)) best = { handIndex, target: { side: 'enemy', lane }, value: 8 };
    }
  });
  return best;
}

function bestSpellTarget(duel, card) {
  // Kill the scariest player creature the spell can finish; else face if lethal-ish.
  let best = null;
  duel.player.lanes.forEach((c, lane) => {
    if (c && c.hp <= card.power && (!best || c.atk > best.atk)) best = { side: 'player', lane, atk: c.atk };
  });
  if (best) return { side: 'player', lane: best.lane };
  if (card.spell === 'bolt' && duel.player.hp + duel.player.armour <= card.power) return { side: 'player', hero: true };
  return null;
}

function chooseRivalTarget(duel, lane, aggression) {
  const targets = attackTargets(duel, 'enemy', lane);
  const attacker = duel.enemy.lanes[lane];
  const heroTarget = targets.find((t) => t.hero);
  if (heroTarget) {
    if (duel.player.hp + duel.player.armour <= attacker.atk) return heroTarget; // lethal
    if (duel.rng() < aggression) return heroTarget;
  }
  // Trade up: kill something bigger than us, or survive the trade.
  const creatureTargets = targets.filter((t) => !t.hero);
  const good = creatureTargets.find((t) => {
    const defender = duel.player.lanes[t.lane];
    return defender && defender.hp <= attacker.atk && (defender.atk >= attacker.atk || attacker.hp > defender.atk);
  });
  return good ?? heroTarget ?? targets[0];
}

// Score shown on the win/loss screens and the HUD.
export function duelScore(duel) {
  const s = duel.stats;
  return s.damageDealt * 10 + s.creaturesSlain * 25 + s.harmonies * 15
    + (duel.winner === 'player' ? 200 + duel.player.hp * 5 : 0);
}
