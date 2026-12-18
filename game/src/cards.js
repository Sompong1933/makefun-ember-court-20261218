// EMBER COURT card pool. Four suits (courts), each with its own colour and
// glyph. Creatures fight in three lanes; spells bend the duel. Keywords:
//   swift  — may attack the turn it is played
//   guard  — enemy attacks must target a guard first
//   drain  — damage it deals also heals its hero
//   spark  — deals 1 damage to the enemy hero when played
// Playing a second card of the same suit in one turn triggers Court Harmony
// (+1 energy); a third also draws a card. That rule lives in engine.js.

export const SUITS = {
  ember: { name: 'Ember', glyph: '◆', color: '#ff7a3c', deep: '#7a2b12', glow: '#ffb37a' },
  tide:  { name: 'Tide',  glyph: '●', color: '#3cc8ff', deep: '#124a6b', glow: '#a5e6ff' },
  thorn: { name: 'Thorn', glyph: '▲', color: '#7ddc5a', deep: '#2c5a1a', glow: '#c2f2a5' },
  star:  { name: 'Star',  glyph: '✦', color: '#c99aff', deep: '#4a2a7a', glow: '#e6d2ff' },
};

// art: which emblem render.js draws in the card's window (all original,
// drawn from plain shapes — no images anywhere in the game).
export const CARDS = [
  // ---- Ember: fast, aggressive, burns bright ----
  { id: 'cinder-imp',    name: 'Cinder Imp',    suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, art: 'imp',    text: 'Swift.', keys: ['swift'] },
  { id: 'ash-fox',       name: 'Ash Fox',       suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, art: 'fox',    text: 'Swift.', keys: ['swift'] },
  { id: 'kiln-brute',    name: 'Kiln Brute',    suit: 'ember', kind: 'creature', cost: 3, atk: 4, hp: 4, art: 'brute',  text: 'Spark: 1 to the rival.', keys: ['spark'] },
  { id: 'ember-knight',  name: 'Ember Knight',  suit: 'ember', kind: 'creature', cost: 4, atk: 5, hp: 5, art: 'knight', text: 'Guard.', keys: ['guard'] },
  { id: 'phoenix-herald',name: 'Phoenix Herald',suit: 'ember', kind: 'creature', cost: 6, atk: 7, hp: 6, art: 'bird',   text: 'Swift. Spark: 1 to the rival.', keys: ['swift', 'spark'] },
  { id: 'searing-bolt',  name: 'Searing Bolt',  suit: 'ember', kind: 'spell', cost: 2, art: 'bolt',   text: 'Deal 3 damage to any creature or hero.', spell: 'bolt', power: 3 },
  { id: 'ashfall',       name: 'Ashfall',       suit: 'ember', kind: 'spell', cost: 4, art: 'ash',    text: 'Deal 2 damage to every rival creature.', spell: 'ashfall', power: 2 },

  // ---- Tide: patient, draining, hard to drown ----
  { id: 'tide-sprite',   name: 'Tide Sprite',   suit: 'tide', kind: 'creature', cost: 1, atk: 1, hp: 3, art: 'sprite', text: 'Drain.', keys: ['drain'] },
  { id: 'reef-warden',   name: 'Reef Warden',   suit: 'tide', kind: 'creature', cost: 2, atk: 2, hp: 4, art: 'warden', text: 'Guard.', keys: ['guard'] },
  { id: 'mist-serpent',  name: 'Mist Serpent',  suit: 'tide', kind: 'creature', cost: 3, atk: 3, hp: 4, art: 'serpent',text: 'Drain.', keys: ['drain'] },
  { id: 'drowned-queen', name: 'Drowned Queen', suit: 'tide', kind: 'creature', cost: 5, atk: 5, hp: 7, art: 'queen',  text: 'Guard. Drain.', keys: ['guard', 'drain'] },
  { id: 'second-wind',   name: 'Second Wind',   suit: 'tide', kind: 'spell', cost: 2, art: 'wave',   text: 'Restore 5 life to your hero.', spell: 'heal', power: 5 },
  { id: 'undertow',      name: 'Undertow',      suit: 'tide', kind: 'spell', cost: 3, art: 'wave',   text: 'Deal 4 damage to a creature.', spell: 'smite', power: 4 },

  // ---- Thorn: grows, guards, outlasts ----
  { id: 'briar-scout',   name: 'Briar Scout',   suit: 'thorn', kind: 'creature', cost: 1, atk: 2, hp: 2, art: 'scout',  text: 'A thorn in every lane.', keys: [] },
  { id: 'moss-golem',    name: 'Moss Golem',    suit: 'thorn', kind: 'creature', cost: 3, atk: 3, hp: 6, art: 'golem',  text: 'Guard.', keys: ['guard'] },
  { id: 'thorn-duelist', name: 'Thorn Duelist', suit: 'thorn', kind: 'creature', cost: 3, atk: 4, hp: 3, art: 'duelist',text: 'Swift.', keys: ['swift'] },
  { id: 'elder-treant',  name: 'Elder Treant',  suit: 'thorn', kind: 'creature', cost: 6, atk: 6, hp: 9, art: 'treant', text: 'Guard.', keys: ['guard'] },
  { id: 'wild-growth',   name: 'Wild Growth',   suit: 'thorn', kind: 'spell', cost: 2, art: 'leaf',   text: 'Give a friendly creature +2/+3.', spell: 'buff', power: 2 },
  { id: 'seed-cache',    name: 'Seed Cache',    suit: 'thorn', kind: 'spell', cost: 2, art: 'leaf',   text: 'Draw 2 cards.', spell: 'draw', power: 2 },

  // ---- Star: strange, shielded, far-seeing ----
  { id: 'star-acolyte',  name: 'Star Acolyte',  suit: 'star', kind: 'creature', cost: 2, atk: 2, hp: 3, art: 'acolyte',text: 'Spark: 1 to the rival.', keys: ['spark'] },
  { id: 'void-lancer',   name: 'Void Lancer',   suit: 'star', kind: 'creature', cost: 4, atk: 6, hp: 3, art: 'lancer', text: 'Swift.', keys: ['swift'] },
  { id: 'oracle-owl',    name: 'Oracle Owl',    suit: 'star', kind: 'creature', cost: 3, atk: 2, hp: 5, art: 'owl',    text: 'Drain.', keys: ['drain'] },
  { id: 'comet-dragon',  name: 'Comet Dragon',  suit: 'star', kind: 'creature', cost: 7, atk: 8, hp: 8, art: 'dragon', text: 'Swift. Guard.', keys: ['swift', 'guard'] },
  { id: 'starfall',      name: 'Starfall',      suit: 'star', kind: 'spell', cost: 5, art: 'star',   text: 'Deal 5 damage to any creature or hero.', spell: 'bolt', power: 5 },
  { id: 'aegis-of-dawn', name: 'Aegis of Dawn', suit: 'star', kind: 'spell', cost: 2, art: 'shield', text: 'Gain 6 armour. Armour soaks damage first.', spell: 'armour', power: 6 },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// The three courtiers of the ladder. Each duel is won by reducing the rival
// to 0 life; beat all three to take the Ember Crown.
export const RIVALS = [
  { name: 'Sister Brume',   title: 'Keeper of the Tide Gate',  hp: 20, suits: ['tide', 'thorn'],  aggression: 0.35, blurb: 'Patient as the tide. She will outlast you if you let her.' },
  { name: 'Captain Vasko',  title: 'The Kiln Captain',         hp: 24, suits: ['ember', 'star'],  aggression: 0.6,  blurb: 'He burns his own hand to burn yours faster.' },
  { name: 'The Ashen Queen',title: 'Sovereign of the Ember Court', hp: 28, suits: ['ember', 'star', 'tide'], aggression: 0.8, blurb: 'Every suit answers to her. Take her crown.' },
];

export const PLAYER_NAME = 'You, the Challenger';

// Build a 30-card deck leaning on the given suits, with a splash of the rest.
export function buildDeck(rng, suits) {
  const pool = [];
  for (const card of CARDS) {
    const copies = suits.includes(card.suit) ? 2 : 1;
    for (let i = 0; i < copies; i++) pool.push(card.id);
  }
  // Trim the priciest extras so early turns always have a play.
  const deck = pool
    .map((id) => ({ id, jitter: rng() }))
    .sort((a, b) => (CARD_BY_ID[a.id].cost + a.jitter * 5) - (CARD_BY_ID[b.id].cost + b.jitter * 5))
    .slice(0, 30)
    .map((entry) => entry.id);
  return shuffle(rng, deck);
}

export function shuffle(rng, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Small deterministic RNG so ?seed= and the screenshot scenes are stable.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
