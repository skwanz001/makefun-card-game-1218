// GLASS TABLE - rendering: every screen is drawn from game state, big and readable.
'use strict';

const $ = (id) => document.getElementById(id);
const SUIT_SOFT = { ember: '#ffd9c2', tide: '#c4e4f2', root: '#cdeecf' };

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

function cardElement(card, opts) {
  opts = opts || {};
  const suit = SUITS[card.suit];
  const node = el('div', 'card' + (opts.extraClass ? ' ' + opts.extraClass : ''));
  node.style.setProperty('--suit', suit.color);
  node.style.setProperty('--suit-dark', suit.dark);
  node.style.setProperty('--suit-soft', SUIT_SOFT[card.suit]);
  node.dataset.uid = card.uid;
  let html = '<div class="cost">' + card.cost + '</div>' +
    '<div class="suit-badge" title="' + suit.name + '">' + suit.glyph + '</div>' +
    '<div class="art">' + card.art + '</div>' +
    '<div class="name">' + card.name + '</div>';
  if (card.keyword) html += '<div class="keyword">' + card.keyword.toUpperCase() + '</div>';
  html += '<div class="text">' + card.text + '</div>';
  if (card.kind === 'creature') {
    html += '<div class="stats"><span class="atk">⚔' + card.atk + '</span>' +
      '<span class="hp' + (card.hp < card.maxHp ? ' hurt' : '') + '">♥' + card.hp + '</span></div>';
  } else {
    html += '<div class="spell-tag">✦ SPELL ✦</div>';
  }
  node.innerHTML = html;
  node.title = card.name + ' — ' + suit.name + ' ' + card.kind + ', cost ' + card.cost + '. ' + card.text;
  return node;
}

function energyPips(who) {
  let pips = '';
  for (let i = 0; i < 8; i++) pips += '<span class="pip' + (i < who.energy ? ' on' : '') + '"></span>';
  return '<div class="energy"><b>⚡' + who.energy + '/' + who.maxEnergy + '</b>' + pips + '</div>';
}

function heroBarHTML(who, portrait, sub) {
  return '<div class="portrait">' + portrait + '</div>' +
    '<div><div class="hero-name">' + who.name + '</div><div class="hero-sub">' + sub + '</div></div>' +
    '<div class="life">♥ ' + Math.max(0, who.life) + '<small>/' + who.maxLife + ' LIFE</small></div>' +
    (who.shield > 0 ? '<div class="shield-chip">🛡 ' + who.shield + '</div>' : '') +
    energyPips(who);
}

function renderAll(game, handlers) {
  // Rival bar + telegraphed intent
  $('rival-bar').innerHTML = heroBarHTML(game.rival, '🧙', 'open hand · deck ' + game.rival.deck.length + ' cards');
  let intent = $('intent');
  if (!intent) { intent = el('div'); intent.id = 'intent'; $('stage').appendChild(intent); }
  if (game.phase === 'player' && game.intent) {
    intent.style.display = 'block';
    intent.innerHTML = '<b>VESK INTENDS:</b> ' + game.intent.label;
  } else if (game.phase === 'rival') {
    intent.style.display = 'block';
    intent.innerHTML = '<b>VESK IS PLAYING…</b> watch his hand shrink';
  } else {
    intent.style.display = 'none';
  }

  // Rival hand, face up: the whole point of the Glass Table.
  const rivalHand = $('rival-hand'); rivalHand.innerHTML = '';
  game.rival.hand.forEach((card) => rivalHand.appendChild(cardElement(card, {})));
  if (!game.rival.hand.length) rivalHand.appendChild(el('div', 'slot', 'EMPTY HAND'));

  renderBoard(game, game.rival, $('rival-board'), 'rival', handlers);
  renderBoard(game, game.you, $('your-board'), 'you', handlers);

  // Midline: suit cycle, banner, turn
  $('suit-legend').innerHTML =
    '<span style="color:#ff9a6b">▲ Ember</span> burns <span style="color:#7dd87d">◆ Root</span> drinks ' +
    '<span style="color:#7cc4e8">● Tide</span> douses <span style="color:#ff9a6b">▲</span> · <b>+2 dmg</b>';
  $('banner').textContent = game.phase === 'player' ? '✦ YOUR TURN ' + game.turn + ' ✦'
    : game.phase === 'rival' ? '✦ VESK\'S TURN ' + game.turn + ' ✦' : '';
  $('turn-box').textContent = 'TURN ' + game.turn + ' · ' + game.difficulty.toUpperCase();

  // Your hand
  const yourHand = $('your-hand'); yourHand.innerHTML = '';
  game.you.hand.forEach((card, i) => {
    const classes = [];
    if (i === game.selectedHand) classes.push('selected');
    if (card.cost > game.you.energy) classes.push('unaffordable');
    if (game.justDrawnUid === card.uid) classes.push('dealt');
    const node = cardElement(card, { extraClass: classes.join(' '), keyHint: i + 1 });
    node.addEventListener('click', () => handlers.onHandCard(i));
    yourHand.appendChild(node);
  });
  game.justDrawnUid = null;

  // Your bar + end turn
  $('your-bar').innerHTML = heroBarHTML(game.you, '🦉', 'deck ' + game.you.deck.length + ' · resonance +1⚡/+2');
  const endBtn = el('button', '', game.phase === 'rival' ? 'VESK…' : 'END TURN ⏎');
  endBtn.id = 'end-turn';
  endBtn.disabled = game.phase !== 'player';
  endBtn.addEventListener('click', handlers.onEndTurn);
  $('your-bar').appendChild(endBtn);
  let soundBtn = $('sound-btn');
  if (!soundBtn) {
    soundBtn = el('button', 'small-btn');
    soundBtn.id = 'sound-btn';
    soundBtn.title = 'Toggle sound (M)';
    soundBtn.addEventListener('click', handlers.onToggleSound);
    $('stage').appendChild(soundBtn);
  }
  soundBtn.textContent = soundOn ? '🔊 SOUND' : '🔇 MUTED';

  // Side panels: how suits work (left), duel log (right)
  let legend = $('legend-box');
  if (!legend) { legend = el('div'); legend.id = 'legend-box'; $('stage').appendChild(legend); }
  legend.innerHTML = '<h3>THE GLASS TABLE</h3>' +
    'Both hands face <b>up</b>.<br>Read Vesk\'s intent,<br>then counter it.<br><br>' +
    '⚔ click a glowing creature,<br>then click its target.<br>' +
    '🛡 GUARD blocks your hero.<br>🌱 DRAIN heals its hero.';
  $('log').innerHTML = game.log.map((line) => '<li>' + line + '</li>').join('');
}

function renderBoard(game, who, container, side, handlers) {
  container.innerHTML = '';
  who.board.forEach((card, i) => {
    if (!card) { container.appendChild(el('div', 'slot', '· SLOT ·')); return; }
    const classes = [];
    if (side === 'you' && card.ready && game.phase === 'player') classes.push('ready');
    if (side === 'you' && i === game.selectedBoard) classes.push('selected');
    if (!card.ready && card.justPlayed) classes.push('sleepy');
    if (game.summonedUid === card.uid) classes.push('summoned');
    if (handlers.isTargetable(side, card)) classes.push('targetable');
    const node = cardElement(card, { extraClass: classes.join(' ') });
    node.addEventListener('click', () => handlers.onBoardCard(side, i));
    container.appendChild(node);
  });
  if (side === 'you') game.summonedUid = null;
}

// Floating damage / heal numbers over a hero bar or a board card.
function floatNumber(text, x, y, kind) {
  const node = el('div', 'float-num' + (kind ? ' ' + kind : ''), text);
  node.style.left = x + 'px'; node.style.top = y + 'px';
  $('fx-layer').appendChild(node);
  setTimeout(() => node.remove(), 1100);
}

function heroFloat(side, text, kind) {
  floatNumber(text, side === 'rival' ? 600 : 600, side === 'rival' ? 46 : 690, kind);
}

function shakeStage() {
  const stage = $('stage');
  stage.classList.remove('shake');
  void stage.offsetWidth;
  stage.classList.add('shake');
}

function confettiBurst() {
  const colors = ['#e4572e', '#277da1', '#43aa5b', '#ffd94d', '#fff3d6'];
  for (let i = 0; i < 90; i++) {
    const piece = el('div', 'confetti');
    piece.style.left = (Math.random() * 1260) + 'px';
    piece.style.background = colors[i % colors.length];
    piece.style.animationDuration = (1.6 + Math.random() * 1.8) + 's';
    piece.style.animationDelay = (Math.random() * 0.7) + 's';
    $('fx-layer').appendChild(piece);
    setTimeout(() => piece.remove(), 4600);
  }
}

function showTitle(difficulty, handlers) {
  const overlay = $('overlay');
  overlay.className = 'show';
  const showcase = ['ember-dragon', 'reef-turtle', 'thorn-wolf']
    .map((id) => makeInstance(id));
  overlay.innerHTML = '<div class="overlay-bg"></div><div class="overlay-panel">' +
    '<div class="game-title">GLASS TABLE</div>' +
    '<div class="game-subtitle">▲ EMBER · ● TIDE · ◆ ROOT — A DUEL WITH NO SECRETS</div>' +
    '<div class="title-cards" id="title-cards"></div>' +
    '<div class="how-to">Both hands lie <b>face up</b> and Vesk telegraphs his <b>intent</b> every turn. ' +
    'Spend ⚡ energy on creatures and spells, exploit the suit cycle for <b>+2 damage</b>, chain two cards of one suit for <b>RESONANCE</b>, ' +
    'and drop the Glasswright from <b>♥20 to 0</b> before he does it to you.</div>' +
    '<div class="difficulty-row" id="difficulty-row"></div>' +
    '<button id="start-duel">⚔ START THE DUEL</button>' +
    '<div class="controls-line">Mouse: click cards &amp; targets · Keys 1–7: pick a card · Space: end turn · Esc: cancel · M: sound</div>' +
    '</div>';
  const cardsBox = $('title-cards');
  showcase.forEach((card) => cardsBox.appendChild(cardElement(card, {})));
  const row = $('difficulty-row');
  [['casual', '🌱 CASUAL · Vesk ♥17'], ['standard', '⚔ STANDARD · Vesk ♥20'], ['ruthless', '🔥 RUTHLESS · Vesk ♥24']]
    .forEach(([value, label]) => {
      const btn = el('button', 'diff-btn' + (value === difficulty ? ' chosen' : ''), label);
      btn.addEventListener('click', () => handlers.onDifficulty(value));
      row.appendChild(btn);
    });
  $('start-duel').addEventListener('click', handlers.onStart);
}

function showEnd(game, handlers) {
  const won = game.winner === 'you';
  const overlay = $('overlay');
  overlay.className = 'show';
  overlay.innerHTML = '<div class="overlay-bg"></div><div class="overlay-panel">' +
    '<div class="end-title ' + (won ? 'win' : 'lose') + '">' + (won ? '🏆 VICTORY!' : '💔 DEFEAT') + '</div>' +
    '<div class="end-line">' + (won
      ? 'The Glasswright\'s table cracks — every card he showed you became his undoing.'
      : 'Vesk sweeps the shards aside. His intent was written plain… this time.') + '</div>' +
    '<div class="end-line">Final life — <b>YOU ♥' + Math.max(0, game.you.life) + '</b> vs <b>VESK ♥' +
      Math.max(0, game.rival.life) + '</b> · ' + game.difficulty.toUpperCase() + ' · ' + game.turn + ' turns</div>' +
    '<div class="stats-row">' +
      '<div class="stat-box"><div class="num">' + game.stats.damageDealt + '</div><div class="lbl">DAMAGE DEALT</div></div>' +
      '<div class="stat-box"><div class="num">' + game.stats.creaturesSummoned + '</div><div class="lbl">CREATURES SUMMONED</div></div>' +
      '<div class="stat-box"><div class="num">' + game.stats.resonances + '</div><div class="lbl">RESONANCES</div></div>' +
      '<div class="stat-box"><div class="num">' + game.stats.cardsPlayed + '</div><div class="lbl">CARDS PLAYED</div></div>' +
    '</div>' +
    '<button id="rematch">↻ REMATCH</button>' +
    '<div class="controls-line">Press Enter for a rematch · read the intent, counter the suit, chain the resonance</div>' +
    '</div>';
  $('rematch').addEventListener('click', handlers.onRematch);
  if (won) confettiBurst();
}

function hideOverlay() { $('overlay').className = ''; $('overlay').innerHTML = ''; }
