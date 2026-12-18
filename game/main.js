// GLASS TABLE - boot, input (mouse + keyboard), rival turn pacing, screenshot hooks.
'use strict';

const params = new URLSearchParams(location.search);
let difficulty = params.get('difficulty') || 'standard';
let game = createGame(difficulty, Number(params.get('seed') || 7));
let aiTimer = null;

const handlers = {
  onDifficulty(value) { difficulty = value; ensureAudio(); SFX.draw(); showTitle(difficulty, handlers); },
  onStart() { ensureAudio(); SFX.summon(); startDuel(); },
  onRematch() { ensureAudio(); SFX.turn(); startDuel(); },
  onToggleSound() { soundOn = !soundOn; render(); },
  onEndTurn() { endPlayerTurn(); },
  onHandCard(index) { clickHandCard(index); },
  onBoardCard(side, index) { clickBoardCard(side, index); },
  isTargetable(side, card) {
    if (game.phase !== 'player') return false;
    if (game.targeting) {
      const t = game.targeting;
      if (t.kind === 'spell-enemy') return side === 'rival';
      if (t.kind === 'spell-friend') return side === 'you';
    }
    if (game.selectedBoard >= 0 && side === 'rival') {
      const attacker = game.you.board[game.selectedBoard];
      if (!attacker) return false;
      if (hasGuard(game.rival) && card.keyword !== 'guard') return false;
      return true;
    }
    return false;
  },
};

function render() { renderAll(game, handlers); }

function startDuel() {
  const seed = params.get('seed') ? Number(params.get('seed')) : Math.floor(Math.random() * 1e9);
  game = createGame(difficulty, seed);
  hideOverlay();
  logEvent(game, 'The glass table is set. Both hands face up — no secrets here.');
  beginPlayerTurn(game);
  render();
}

function flash(text, kind) { floatNumber(text, 560, 352, kind || 'info'); }

function clickHandCard(index) {
  if (game.phase !== 'player') return;
  ensureAudio();
  const card = game.you.hand[index];
  if (!card) return;
  if (game.selectedHand === index) { // second click plays a no-target card
    tryPlaySelected(null);
    return;
  }
  game.selectedHand = index;
  game.selectedBoard = -1;
  game.targeting = null;
  const problem = canPlay(game, game.you, card);
  if (problem) { SFX.error(); flash(problem, 'info'); render(); return; }
  SFX.draw();
  if (card.kind === 'creature' || card.target === 'none' || card.target === 'all-enemies') {
    tryPlaySelected(null);
  } else {
    game.targeting = { kind: card.target === 'enemy' ? 'spell-enemy' : 'spell-friend', handIndex: index };
    flash(card.target === 'enemy' ? 'Choose a target — creature or Vesk himself (click his bar)' : 'Choose a friendly creature', 'info');
    render();
  }
}

function tryPlaySelected(target) {
  const index = game.selectedHand;
  const card = game.you.hand[index];
  if (!card) return;
  const rivalLifeBefore = game.rival.life;
  const yourLifeBefore = game.you.life;
  const result = playCard(game, game.you, index, target);
  if (!result.ok) { SFX.error(); flash(result.why, 'info'); render(); return; }
  game.selectedHand = -1; game.targeting = null;
  if (result.card.kind === 'creature') { game.summonedUid = result.card.uid; SFX.summon(); }
  else SFX.play();
  if (result.bonus) { SFX.resonance(); flash('RESONANCE +2!', 'heal'); }
  if (game.rival.life < rivalLifeBefore) { heroFloat('rival', '-' + (rivalLifeBefore - game.rival.life)); SFX.hurt(); shakeStage(); }
  if (game.you.life > yourLifeBefore) { heroFloat('you', '+' + (game.you.life - yourLifeBefore), 'heal'); SFX.heal(); }
  render();
  maybeGameOver();
}

function clickBoardCard(side, index) {
  if (game.phase !== 'player') return;
  ensureAudio();
  const who = side === 'you' ? game.you : game.rival;
  const card = who.board[index];
  if (!card) return;

  if (game.targeting) {
    const t = game.targeting;
    if (t.kind === 'spell-enemy' && side === 'rival') { game.selectedHand = t.handIndex; tryPlaySelected({ creature: card, who }); return; }
    if (t.kind === 'spell-friend' && side === 'you') { game.selectedHand = t.handIndex; tryPlaySelected({ creature: card, who }); return; }
    SFX.error(); flash('That is not a valid target', 'info'); return;
  }
  if (side === 'you') {
    if (!card.ready) { SFX.error(); flash(card.justPlayed ? card.name + ' just arrived — it attacks next turn (RUSH excepted)' : card.name + ' already attacked', 'info'); return; }
    game.selectedBoard = game.selectedBoard === index ? -1 : index;
    game.selectedHand = -1;
    if (game.selectedBoard >= 0) flash(card.name + ' ⚔' + card.atk + ' — click an enemy creature, or Vesk\'s bar to strike him', 'info');
    SFX.draw(); render();
    return;
  }
  if (game.selectedBoard >= 0) doAttack({ creature: card, who });
}

function doAttack(target) {
  const rivalLifeBefore = game.rival.life;
  const result = attackWith(game, game.you, game.selectedBoard, target);
  if (!result.ok) { SFX.error(); flash(result.why, 'info'); render(); return; }
  game.selectedBoard = -1;
  SFX.attack();
  if (game.rival.life < rivalLifeBefore) heroFloat('rival', '-' + (rivalLifeBefore - game.rival.life));
  else if (target.creature) floatNumber('-' + result.dealt, 560, 250);
  shakeStage();
  render();
  maybeGameOver();
}

// Clicking a hero bar: strike Vesk, or aim a damage spell at him.
function clickHeroBar(side) {
  if (game.phase !== 'player' || side !== 'rival') return;
  if (game.targeting && game.targeting.kind === 'spell-enemy') {
    game.selectedHand = game.targeting.handIndex;
    tryPlaySelected({ hero: true, who: game.rival });
  } else if (game.selectedBoard >= 0) {
    doAttack({ hero: true, who: game.rival });
  }
}

function endPlayerTurn() {
  if (game.phase !== 'player') return;
  ensureAudio();
  game.selectedHand = -1; game.selectedBoard = -1; game.targeting = null;
  game.phase = 'rival';
  game.suitsPlayedThisTurn = {}; game.resonanceUsed = false;
  startTurn(game, game.rival);
  logEvent(game, 'Vesk draws and considers the glass…');
  SFX.turn();
  render();
  aiTimer = setTimeout(rivalStep, 750);
}

function rivalStep() {
  if (game.phase !== 'rival') return;
  const yourLifeBefore = game.you.life;
  const action = aiTakeOneAction(game);
  if (action) {
    if (action.indexOf('attack') === 0) { SFX.attack(); shakeStage(); }
    else if (action === 'summon') SFX.summon();
    else SFX.play();
    if (game.you.life < yourLifeBefore) { heroFloat('you', '-' + (yourLifeBefore - game.you.life)); SFX.hurt(); }
    render();
    if (maybeGameOver()) return;
    aiTimer = setTimeout(rivalStep, 800);
    return;
  }
  game.turn += 1;
  beginPlayerTurn(game);
  SFX.turn();
  flash('YOUR TURN — Vesk intends: ' + game.intent.label, 'info');
  render();
}

function maybeGameOver() {
  if (game.phase !== 'over') return false;
  if (aiTimer) clearTimeout(aiTimer);
  render();
  setTimeout(() => { showEnd(game, handlers); if (game.winner === 'you') SFX.win(); else SFX.lose(); }, 650);
  return true;
}

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { soundOn = !soundOn; render(); return; }
  if (game.phase === 'title' && (key === 'enter' || key === ' ')) { event.preventDefault(); handlers.onStart(); return; }
  if (game.phase === 'over' && key === 'enter') { handlers.onRematch(); return; }
  if (game.phase !== 'player') return;
  if (key >= '1' && key <= '7') clickHandCard(Number(key) - 1);
  else if (key === ' ' || key === 'enter') { event.preventDefault(); endPlayerTurn(); }
  else if (key === 'escape') { game.selectedHand = -1; game.selectedBoard = -1; game.targeting = null; render(); }
});

// --- Screenshot / playtest hooks: real game states, reached through game code ---
function setBoard(who, ids, ready) {
  who.board = [null, null, null];
  ids.forEach((id, i) => {
    if (!id) return;
    const c = makeInstance(id);
    c.ready = !!ready; c.justPlayed = !ready;
    who.board[i] = c;
  });
}
function setHand(who, ids) { who.hand = ids.map(makeInstance); }

function setupShot(name) {
  game = createGame(difficulty, 7);
  hideOverlay();
  if (name === 'title') { game.phase = 'title'; render(); showTitle(difficulty, handlers); return; }
  game.turn = 5;
  game.you.life = 14; game.you.shield = 4; game.you.energy = 5; game.you.maxEnergy = 7;
  game.rival.life = 11; game.rival.energy = 4; game.rival.maxEnergy = 6;
  setBoard(game.rival, ['kiln-brute', 'reef-turtle', 'thorn-wolf'], true);
  setBoard(game.you, ['ash-fox', 'mist-serpent', 'sproutling'], true);
  game.you.board[1].hp = 3;
  setHand(game.rival, ['ember-dragon', 'spark-lance', 'sunfeast', 'puddle-sprite']);
  setHand(game.you, ['cinder-imp', 'spark-lance', 'overgrow', 'deep-current', 'briar-giant']);
  game.phase = 'player';
  game.intent = planIntent(game);
  logEvent(game, 'Ash Fox hits Reef Turtle — Tide douses Ember, only 2 gets through.');
  logEvent(game, 'RESONANCE! Second Tide card: +1 energy, +2 power.');
  logEvent(game, 'Your turn 5. Vesk intends: ' + game.intent.label);
  if (name === 'win' || name === 'loss') {
    game.you.life = name === 'win' ? 9 : 0;
    game.rival.life = name === 'win' ? 0 : 13;
    game.winner = name === 'win' ? 'you' : 'rival';
    game.phase = 'over';
    game.stats = { cardsPlayed: 17, damageDealt: 24, creaturesSummoned: 9, resonances: 3 };
    render();
    showEnd(game, handlers);
    return;
  }
  render();
}

// Scale the fixed 1280x800 stage to fit smaller windows; screenshots use it 1:1.
function fitStage() {
  const scale = Math.min(1, innerWidth / 1300, innerHeight / 820);
  $('stage').style.transform = 'scale(' + scale + ')';
}
addEventListener('resize', fitStage);

$('rival-bar').addEventListener('click', () => clickHeroBar('rival'));
const shot = params.get('shot');
if (shot) setupShot(shot);
else { game.phase = 'title'; render(); showTitle(difficulty, handlers); }
fitStage();
