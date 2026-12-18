// GLASS TABLE - duel engine: pure state changes, no DOM. Rendering lives in render.js.
'use strict';

const MAX_LIFE = 20;
const BOARD_SLOTS = 3;
const HAND_LIMIT = 7;

function makeDuelist(name, life, rng) {
  return {
    name, life, maxLife: life, shield: 0,
    energy: 0, maxEnergy: 0,
    deck: buildDeck(rng), hand: [], board: [null, null, null],
    fatigue: 0,
  };
}

function createGame(difficulty, seed) {
  const rng = mulberry32(seed);
  const rivalLife = difficulty === 'casual' ? 17 : difficulty === 'ruthless' ? 24 : 20;
  const game = {
    difficulty, rng, turn: 1, phase: 'title', // title | player | rival | over
    you: makeDuelist('YOU', MAX_LIFE, rng),
    rival: makeDuelist('VESK, THE GLASSWRIGHT', rivalLife, rng),
    selectedHand: -1, selectedBoard: -1, targeting: null,
    suitsPlayedThisTurn: {}, resonanceUsed: false,
    intent: null, log: [], winner: null,
    stats: { cardsPlayed: 0, damageDealt: 0, creaturesSummoned: 0, resonances: 0 },
    lastEvent: '',
  };
  for (let i = 0; i < 5; i++) { drawCard(game, game.you); drawCard(game, game.rival); }
  return game;
}

function drawCard(game, who) {
  if (who.deck.length === 0) {
    who.fatigue += 1;
    damageHero(game, who, who.fatigue, null);
    logEvent(game, who.name + ' is out of cards! Fatigue ' + who.fatigue + '.');
    return null;
  }
  const card = who.deck.pop();
  if (who.hand.length >= HAND_LIMIT) {
    logEvent(game, who.name + "'s hand is full - " + card.name + ' burns away.');
    return null;
  }
  who.hand.push(card);
  return card;
}

function logEvent(game, text) {
  game.log.unshift(text);
  if (game.log.length > 6) game.log.length = 6;
  game.lastEvent = text;
}

// Damage to a hero eats Shield first. Returns life actually lost.
function damageHero(game, who, amount, sourceSuit) {
  let left = amount;
  if (who.shield > 0) {
    const absorbed = Math.min(who.shield, left);
    who.shield -= absorbed; left -= absorbed;
  }
  who.life -= left;
  if (who === game.rival && left > 0) game.stats.damageDealt += left;
  checkGameOver(game);
  return left;
}

function healHero(who, amount) {
  who.life = Math.min(who.maxLife, who.life + amount);
}

function checkGameOver(game) {
  if (game.phase === 'over') return;
  if (game.rival.life <= 0 && game.you.life > 0) { game.winner = 'you'; game.phase = 'over'; }
  else if (game.you.life <= 0) { game.winner = 'rival'; game.phase = 'over'; }
}

function startTurn(game, who) {
  who.maxEnergy = Math.min(3 + game.turn - 1, 8);
  who.energy = who.maxEnergy;
  for (const c of who.board) if (c) { c.ready = true; c.justPlayed = false; }
  drawCard(game, who);
}

function beginPlayerTurn(game) {
  game.phase = 'player';
  game.selectedHand = -1; game.selectedBoard = -1; game.targeting = null;
  game.suitsPlayedThisTurn = {}; game.resonanceUsed = false;
  startTurn(game, game.you);
  game.intent = planIntent(game);
  logEvent(game, 'Your turn ' + game.turn + '. Vesk intends: ' + game.intent.label);
}

function freeSlot(who) { return who.board.indexOf(null); }
function boardCreatures(who) { return who.board.filter(Boolean); }
function hasGuard(who) { return who.board.some((c) => c && c.keyword === 'guard'); }

// Resonance: the second card of the same suit in one turn refunds 1 energy
// and hits / grows by +2. Returns the bonus power for this play (0 or 2).
function resonanceBonus(game, who, card) {
  if (who !== game.you && who !== game.rival) return 0;
  const count = game.suitsPlayedThisTurn[card.suit] || 0;
  game.suitsPlayedThisTurn[card.suit] = count + 1;
  if (count === 1 && !game.resonanceUsed) {
    game.resonanceUsed = true;
    who.energy += 1;
    if (who === game.you) game.stats.resonances += 1;
    logEvent(game, 'RESONANCE! Second ' + SUITS[card.suit].name + ' card: +1 energy, +2 power.');
    return 2;
  }
  return 0;
}

function canPlay(game, who, card) {
  if (card.cost > who.energy) return 'Not enough energy';
  if (card.kind === 'creature' && freeSlot(who) < 0) return 'Board is full (3 creatures)';
  if (card.kind === 'spell' && card.target === 'friend' && boardCreatures(who).length === 0) return 'No friendly creature to grow';
  if (card.kind === 'spell' && card.target === 'all-enemies') {
    const foe = who === game.you ? game.rival : game.you;
    if (boardCreatures(foe).length === 0) return 'No enemy creatures to burn';
  }
  return null;
}

// Play a hand card. target: null | {hero:true, who} | {creature, who}
function playCard(game, who, handIndex, target) {
  const card = who.hand[handIndex];
  if (!card) return { ok: false, why: 'No card there' };
  const problem = canPlay(game, who, card);
  if (problem) return { ok: false, why: problem };
  const foe = who === game.you ? game.rival : game.you;
  who.hand.splice(handIndex, 1);
  who.energy -= card.cost;
  const bonus = resonanceBonus(game, who, card);
  if (who === game.you) game.stats.cardsPlayed += 1;

  if (card.kind === 'creature') {
    card.atk += bonus; card.hp += bonus; card.maxHp += bonus;
    card.justPlayed = true;
    card.ready = card.keyword === 'rush';
    who.board[freeSlot(who)] = card;
    if (who === game.you) game.stats.creaturesSummoned += 1;
    logEvent(game, who.name + ' summons ' + card.name + ' (' + card.atk + '/' + card.hp + ').');
    return { ok: true, card, bonus };
  }

  // Spells resolve immediately.
  const power = card.amount + bonus;
  if (card.id === 'spark-lance' && target) {
    if (target.hero) { damageHero(game, foe, power, card.suit); logEvent(game, 'Spark Lance hits ' + foe.name + ' for ' + power + '!'); }
    else { hurtCreature(game, foe, target.creature, power, card.suit); logEvent(game, 'Spark Lance hits ' + target.creature.name + ' for ' + power + '!'); }
  } else if (card.id === 'wildfire') {
    for (const c of boardCreatures(foe)) hurtCreature(game, foe, c, power, card.suit);
    logEvent(game, 'Wildfire scorches every enemy creature for ' + power + '!');
  } else if (card.id === 'deep-current') {
    drawCard(game, who); drawCard(game, who);
    logEvent(game, who.name + ' rides the Deep Current and draws 2.');
  } else if (card.id === 'glass-shield') {
    who.shield += power;
    logEvent(game, who.name + ' gains ' + power + ' Shield.');
  } else if (card.id === 'sunfeast') {
    healHero(who, power);
    logEvent(game, who.name + ' feasts on sunlight: +' + power + ' life.');
  } else if (card.id === 'overgrow' && target && target.creature) {
    target.creature.atk += power; target.creature.hp += power; target.creature.maxHp += power;
    logEvent(game, target.creature.name + ' overgrows to ' + target.creature.atk + '/' + target.creature.hp + '!');
  }
  sweepDead(game);
  checkGameOver(game);
  return { ok: true, card, bonus };
}

// Suit advantage applies to creature-vs-creature damage, shown before you commit.
function hurtCreature(game, owner, creature, amount, sourceSuit) {
  const dealt = Math.max(0, amount + suitAdvantage(sourceSuit, creature.suit));
  creature.hp -= dealt;
  return dealt;
}

function sweepDead(game) {
  for (const who of [game.you, game.rival]) {
    for (let i = 0; i < BOARD_SLOTS; i++) {
      const c = who.board[i];
      if (c && c.hp <= 0) {
        logEvent(game, c.name + ' shatters into glass dust.');
        who.board[i] = null;
      }
    }
  }
}

// Attack: attacker's creature vs target creature (simultaneous) or vs hero.
function attackWith(game, who, boardIndex, target) {
  const attacker = who.board[boardIndex];
  const foe = who === game.you ? game.rival : game.you;
  if (!attacker || !attacker.ready) return { ok: false, why: 'That creature cannot attack yet' };
  if (target.hero && hasGuard(foe)) return { ok: false, why: 'A GUARD creature blocks the hero!' };
  if (target.creature && hasGuard(foe) && target.creature.keyword !== 'guard') {
    return { ok: false, why: 'A GUARD creature must be attacked first!' };
  }
  attacker.ready = false;
  let dealt = 0;
  if (target.hero) {
    dealt = attacker.atk;
    damageHero(game, foe, dealt, attacker.suit);
    logEvent(game, attacker.name + ' strikes ' + foe.name + ' for ' + dealt + '!');
  } else {
    dealt = hurtCreature(game, foe, target.creature, attacker.atk, attacker.suit);
    const back = Math.max(0, target.creature.atk + suitAdvantage(target.creature.suit, attacker.suit));
    attacker.hp -= back;
    logEvent(game, attacker.name + ' hits ' + target.creature.name + ' for ' + dealt +
      (suitAdvantage(attacker.suit, target.creature.suit) > 0 ? ' (suit bonus!)' : '') +
      ', takes ' + back + ' back.');
  }
  if (attacker.keyword === 'drain' && dealt > 0) {
    healHero(who, dealt);
    logEvent(game, attacker.name + ' drains ' + dealt + ' life back to ' + who.name + '.');
  }
  sweepDead(game);
  checkGameOver(game);
  return { ok: true, dealt };
}
