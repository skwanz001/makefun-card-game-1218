// GLASS TABLE - card definitions: three suits in a burning / drinking / dousing cycle.
// Ember burns Root, Root drinks Tide, Tide douses Ember. Advantaged hits deal +2.
'use strict';

const SUITS = {
  ember: { name: 'Ember', glyph: '▲', color: '#e4572e', dark: '#8f2d12', beats: 'root', verb: 'burns' },
  root:  { name: 'Root',  glyph: '◆', color: '#4d908e', dark: '#1f4d2e', beats: 'tide', verb: 'drinks' },
  tide:  { name: 'Tide',  glyph: '●', color: '#277da1', dark: '#123f5c', beats: 'ember', verb: 'douses' },
};
// Root is green in spirit; keep its felt colour clearly green, not teal.
SUITS.root.color = '#43aa5b';

function suitAdvantage(attackerSuit, defenderSuit) {
  if (!attackerSuit || !defenderSuit) return 0;
  if (SUITS[attackerSuit].beats === defenderSuit) return 2;
  if (SUITS[defenderSuit].beats === attackerSuit) return -1;
  return 0;
}

// kind: 'creature' (atk/hp, stays on the board) or 'spell' (one-shot effect).
// target: 'none' | 'enemy' (creature or hero) | 'friend' (own creature) | 'all-enemies'
// keyword: 'rush' can attack the turn it is played, 'guard' must be attacked first,
//          'drain' heals its hero for the damage it deals.
const CARD_POOL = [
  // --- Ember: fast, fragile, burn ---
  { id: 'cinder-imp',   name: 'Cinder Imp',    suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, art: '👺', keyword: 'rush',  text: 'RUSH. Attacks at once.' },
  { id: 'ash-fox',      name: 'Ash Fox',       suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, art: '🦊', text: 'Quick paws, hot teeth.' },
  { id: 'kiln-brute',   name: 'Kiln Brute',    suit: 'ember', kind: 'creature', cost: 4, atk: 5, hp: 4, art: '🦏', text: 'Fired clay, fired temper.' },
  { id: 'ember-dragon', name: 'Ember Dragon',  suit: 'ember', kind: 'creature', cost: 6, atk: 7, hp: 6, art: '🐉', text: 'The table fears its shadow.' },
  { id: 'spark-lance',  name: 'Spark Lance',   suit: 'ember', kind: 'spell', cost: 2, art: '⚡', target: 'enemy', amount: 3, text: 'Deal 3 damage.' },
  { id: 'wildfire',     name: 'Wildfire',      suit: 'ember', kind: 'spell', cost: 4, art: '🔥', target: 'all-enemies', amount: 2, text: 'Deal 2 damage to ALL enemy creatures.' },
  // --- Tide: control, shields, draw ---
  { id: 'puddle-sprite', name: 'Puddle Sprite', suit: 'tide', kind: 'creature', cost: 1, atk: 1, hp: 3, art: '🐸', text: 'Small pond, big opinions.' },
  { id: 'reef-turtle',   name: 'Reef Turtle',   suit: 'tide', kind: 'creature', cost: 3, atk: 2, hp: 6, art: '🐢', keyword: 'guard', text: 'GUARD. Enemies must attack it first.' },
  { id: 'mist-serpent',  name: 'Mist Serpent',  suit: 'tide', kind: 'creature', cost: 4, atk: 4, hp: 5, art: '🐍', text: 'It strikes from the fog.' },
  { id: 'abyss-whale',   name: 'Abyss Whale',   suit: 'tide', kind: 'creature', cost: 6, atk: 6, hp: 9, art: '🐋', keyword: 'guard', text: 'GUARD. A slow, kind mountain.' },
  { id: 'deep-current',  name: 'Deep Current',  suit: 'tide', kind: 'spell', cost: 2, art: '🌊', target: 'none', amount: 2, text: 'Draw 2 cards.' },
  { id: 'glass-shield',  name: 'Glass Shield',  suit: 'tide', kind: 'spell', cost: 2, art: '🛡️', target: 'none', amount: 6, text: 'Gain 6 Shield. Shield absorbs damage first.' },
  // --- Root: growth, healing, buffs ---
  { id: 'sproutling',   name: 'Sproutling',    suit: 'root', kind: 'creature', cost: 1, atk: 1, hp: 2, art: '🌱', keyword: 'drain', text: 'DRAIN. Its damage heals you.' },
  { id: 'thorn-wolf',   name: 'Thorn Wolf',    suit: 'root', kind: 'creature', cost: 3, atk: 4, hp: 3, art: '🐺', text: 'It runs where hedges bite.' },
  { id: 'old-oakheart', name: 'Old Oakheart',  suit: 'root', kind: 'creature', cost: 5, atk: 4, hp: 8, art: '🌳', keyword: 'drain', text: 'DRAIN. Its damage heals you.' },
  { id: 'briar-giant',  name: 'Briar Giant',   suit: 'root', kind: 'creature', cost: 6, atk: 8, hp: 7, art: '🦣', text: 'Every step plants a thicket.' },
  { id: 'sunfeast',     name: 'Sunfeast',      suit: 'root', kind: 'spell', cost: 2, art: '🍯', target: 'none', amount: 5, text: 'Heal your hero for 5.' },
  { id: 'overgrow',     name: 'Overgrow',      suit: 'root', kind: 'spell', cost: 2, art: '🌿', target: 'friend', amount: 3, text: 'Give a friendly creature +3/+3.' },
];

const CARD_BY_ID = {};
for (const card of CARD_POOL) CARD_BY_ID[card.id] = card;

let nextInstanceId = 1;
function makeInstance(cardId) {
  const base = CARD_BY_ID[cardId];
  return {
    uid: nextInstanceId++,
    id: base.id, name: base.name, suit: base.suit, kind: base.kind,
    cost: base.cost, art: base.art, text: base.text,
    atk: base.atk || 0, hp: base.hp || 0, maxHp: base.hp || 0,
    keyword: base.keyword || null, target: base.target || 'none',
    amount: base.amount || 0, ready: false, justPlayed: false,
  };
}

// A 24-card deck: two copies of most cards, one of each 6-cost giant.
function buildDeck(rng) {
  const ids = [];
  for (const card of CARD_POOL) {
    ids.push(card.id);
    if (card.cost < 6) ids.push(card.id);
  }
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = ids[i]; ids[i] = ids[j]; ids[j] = tmp;
  }
  return ids.map(makeInstance);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
