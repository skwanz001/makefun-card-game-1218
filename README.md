# GLASS TABLE — Ember · Tide · Root Duel

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/skwanz001/makefun-card-game-1218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/skwanz001/makefun-card-game-1218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

Entry for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

A card duel with **no secrets**: both hands lie face up on the glass table,
and Vesk the Glasswright telegraphs his **intent** at the start of every one
of your turns — "SUMMON Ember Dragon", "STRIKE your hero for 11", "WILDFIRE
your board". You win by reading him and countering, not by luck of the draw.

## How to play

- You and Vesk start at **♥20 life**. Reduce him to 0 before he does it to you.
- Each turn you draw a card and refill **⚡ energy** (3, growing to 8).
  Card costs are the gold circles; a hand holds up to 7 cards, the board
  3 creatures per side.
- **Click a card** in your hand to play it. Creatures stay on the board
  (⚔ attack / ♥ health); spells resolve at once — burn, shield, draw,
  heal, or grow a friendly creature +3/+3.
- **Click a glowing creature**, then click an enemy creature — or Vesk's
  portrait bar to strike him directly. Creatures attack from the turn after
  they arrive, unless they have **RUSH**. **GUARD** creatures must be
  attacked first; **DRAIN** creatures heal their hero for the damage dealt.
- **Suit cycle:** ▲ Ember burns ◆ Root, ◆ Root drinks ● Tide, ● Tide
  douses ▲ Ember. An advantaged hit deals **+2 damage** (a disadvantaged
  one −1) — suits are told apart by colour *and* shape on every card.
- **Resonance:** the second card of the same suit you play in one turn
  refunds +1⚡ and gains +2 power. Sequencing your hand is half the game.
- Three difficulties on the title screen: Casual (Vesk ♥17), Standard
  (♥20), Ruthless (♥24 and sharper trades).

## Controls

- Mouse: click cards, creatures and targets; **END TURN** button.
- Keys **1–7** pick a hand card, **Space/Enter** ends the turn,
  **Esc** cancels a selection, **M** toggles sound, **Enter** rematches.

## Running it

Static files, no build step, no network: open `game/index.html` in desktop
Chrome, or serve the folder with `node serve.ts` (http://localhost:8080).
Sound is synthesized with Web Audio; all art is CSS and text glyphs.

Source layout: `game/cards.js` (suits and the 18-card pool), `game/engine.js`
(duel rules), `game/ai.js` (Vesk's telegraphed intent and play),
`game/render.js` (table, cards, title/win/loss screens), `game/audio.js`
(synthesized sound), `game/main.js` (input and turn pacing),
`game/style.css`, `game/index.html`. `main.ts` hands `game/` and
`screenshots/` in with the kit's `vendor/makefun-game.ts` dossier builder.
