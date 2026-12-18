// GLASS TABLE - Vesk, the rival. His plan is telegraphed: at the start of your
// turn you see his open hand AND his intent, so every loss is one you could read.
'use strict';

// What Vesk will try to do on his next turn, from his hand and next energy.
function planIntent(game) {
  const rival = game.rival;
  const nextEnergy = Math.min(3 + game.turn, 8);
  const affordable = rival.hand.filter((c) => c.cost <= nextEnergy);
  const bigCreature = affordable.filter((c) => c.kind === 'creature')
    .sort((a, b) => b.cost - a.cost)[0];
  const burn = affordable.find((c) => c.id === 'spark-lance' || c.id === 'wildfire');
  const readyAttackers = boardCreatures(rival).filter((c) => c.atk > 0);
  const boardDamage = readyAttackers.reduce((sum, c) => sum + c.atk, 0);

  if (burn && boardCreatures(game.you).length >= 2 && burn.id === 'wildfire') {
    return { kind: 'burn-all', suit: burn.suit, label: '🔥 WILDFIRE your board for 2 — spread out or shield up!' };
  }
  if (bigCreature && freeSlot(rival) >= 0 && bigCreature.cost >= 4) {
    return { kind: 'summon', suit: bigCreature.suit, cardName: bigCreature.name,
      label: SUITS[bigCreature.suit].glyph + ' SUMMON ' + bigCreature.name + ' (' + bigCreature.atk + '/' + bigCreature.hp + ', cost ' + bigCreature.cost + ')' };
  }
  if (boardDamage >= 5) {
    return { kind: 'strike-hero', suit: readyAttackers[0].suit,
      label: '⚔ STRIKE your hero for ' + boardDamage + ' — play a GUARD or remove an attacker!' };
  }
  if (burn) {
    return { kind: 'burn', suit: burn.suit, label: '⚡ SPARK LANCE for 3 — keep small creatures out of reach!' };
  }
  if (bigCreature && freeSlot(rival) >= 0) {
    return { kind: 'summon', suit: bigCreature.suit, cardName: bigCreature.name,
      label: SUITS[bigCreature.suit].glyph + ' SUMMON ' + bigCreature.name + ' (' + bigCreature.atk + '/' + bigCreature.hp + ')' };
  }
  const heal = affordable.find((c) => c.id === 'sunfeast' || c.id === 'glass-shield');
  if (heal && rival.life <= 12) {
    return { kind: 'mend', suit: heal.suit, label: '🍯 MEND himself — press the attack before he recovers!' };
  }
  return { kind: 'develop', suit: null, label: '🂠 Develop his board and draw — take the tempo!' };
}

// One AI decision at a time so main.js can animate each step with a pause.
// Returns a description of the action taken, or null when Vesk is done.
function aiTakeOneAction(game) {
  const rival = game.rival;
  const you = game.you;
  const ruthless = game.difficulty === 'ruthless';
  const casual = game.difficulty === 'casual';

  // 1) Lethal / burn first when it ends the game or clears a wide board.
  const lanceAt = rival.hand.findIndex((c) => c.id === 'spark-lance' && c.cost <= rival.energy);
  if (lanceAt >= 0 && you.life + you.shield <= 3 && !hasGuard(you)) {
    playCard(game, rival, lanceAt, { hero: true, who: you });
    return 'lance-hero';
  }
  const wildAt = rival.hand.findIndex((c) => c.id === 'wildfire' && c.cost <= rival.energy);
  if (wildAt >= 0 && boardCreatures(you).filter((c) => c.hp <= 2).length >= 2) {
    playCard(game, rival, wildAt, null);
    return 'wildfire';
  }

  // 2) Summon the biggest affordable creature (casual Vesk sometimes dawdles).
  const summonable = rival.hand
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.kind === 'creature' && !canPlay(game, rival, c))
    .sort((a, b) => b.c.cost - a.c.cost);
  if (summonable.length && freeSlot(rival) >= 0 && !(casual && game.rng() < 0.25)) {
    playCard(game, rival, summonable[0].i, null);
    return 'summon';
  }

  // 3) Useful spells: mend when hurt, shield when behind, draw when empty-handed.
  const spellAt = (id) => rival.hand.findIndex((c) => c.id === id && c.cost <= rival.energy);
  if (spellAt('sunfeast') >= 0 && rival.life <= 12) { playCard(game, rival, spellAt('sunfeast'), null); return 'mend'; }
  if (spellAt('glass-shield') >= 0 && rival.life <= 10) { playCard(game, rival, spellAt('glass-shield'), null); return 'shield'; }
  if (spellAt('deep-current') >= 0 && rival.hand.length <= 3) { playCard(game, rival, spellAt('deep-current'), null); return 'draw'; }
  const growAt = spellAt('overgrow');
  if (growAt >= 0 && boardCreatures(rival).length) {
    const best = boardCreatures(rival).sort((a, b) => b.atk - a.atk)[0];
    playCard(game, rival, growAt, { creature: best, who: rival });
    return 'overgrow';
  }
  if (lanceAt >= 0) {
    const targets = boardCreatures(you).filter((c) => c.hp <= 3).sort((a, b) => b.atk - a.atk);
    if (targets.length && (ruthless || targets[0].atk >= 3)) {
      playCard(game, rival, lanceAt, { creature: targets[0], who: you });
      return 'lance-creature';
    }
  }

  // 4) Attack with every ready creature: favourable trades, else the hero.
  for (let i = 0; i < BOARD_SLOTS; i++) {
    const attacker = rival.board[i];
    if (!attacker || !attacker.ready) continue;
    const guards = boardCreatures(you).filter((c) => c.keyword === 'guard');
    const pool = guards.length ? guards : boardCreatures(you);
    const killable = pool.filter((c) => attacker.atk + suitAdvantage(attacker.suit, c.suit) >= c.hp)
      .sort((a, b) => b.atk - a.atk);
    if (killable.length && (ruthless || attacker.hp > killable[0].atk || killable[0].atk >= 4)) {
      attackWith(game, rival, i, { creature: killable[0], who: you });
      return 'attack-creature';
    }
    if (guards.length) {
      attackWith(game, rival, i, { creature: guards[0], who: you });
      return 'attack-guard';
    }
    attackWith(game, rival, i, { hero: true, who: you });
    return 'attack-hero';
  }
  return null;
}
