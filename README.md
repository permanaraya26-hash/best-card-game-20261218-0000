# PERIHELION — a card duel for the comet's true name

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/permanaraya26-hash/best-card-game-20261218-0000/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/permanaraya26-hash/best-card-game-20261218-0000/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

The comet returns once a lifetime, and six rival astronomers each claim they
charted it first. Duel them across the observatory table for its true name.

**The signature mechanic:** an orbit phase wheel turns every round —
APPROACH, PERIHELION, RECESSION, APHELION — revaluing the four suits
(☄ Comet, ★ Star, ☾ Moon, ● Void) as it goes: the favoured suit gains +2
potency, the opposite suit −1. Your telescope reveals every other card in
the rival's hand, so every play is a read: eclipse the rival's last suit
with its counter for +2, chain one suit for resonance, and time your big
cards for the phase that loves them. The rival reads you back — it pierces
heavy shields, presses when you are wounded, and hunts its own eclipses.

## Content

- 36 unique cards across 4 suits (strike, pierce, guard, drain, draw, surge, mend)
- 4 orbit phases on the turning wheel
- 6 rival astronomers with distinct decks, temperaments, and traits
- 12 relics to draft between duels (pick 1 of 3 after every victory)
- Synthesized WebAudio sound, card lift/flip polish, damage floaters, screen shake

## How to play

Mouse or keyboard: keys **1–7** (or click) play a card, **←/→ + Enter**
selects, **Space** ends the turn. Cards cost Focus, which refills and grows
each round. Shields weather (halve) between turns. Win a duel to draft a
relic and heal half your wounds; beat all six rivals to claim perihelion.

## Run it

Static files, no build step, no network requests:

```
node serve.ts        # then open http://localhost:8080
```

Hand-in program (copies `game/` + `screenshots/` and writes the dossier):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshot scenes: `?shot=duel|title|victory|loss&seed=1` (see `shots.json`).

## Layout

- `game/index.html` — the page (canvas + screen-reader status line)
- `game/src/data.js` — cards, suits, phases, rivals, relics (title counts read from here)
- `game/src/engine.js` — pure duel rules + rival AI (also drives the balance simulator)
- `game/src/render.js` — canvas renderer and shared input geometry
- `game/src/main.js` — screens, input, rival-turn animation
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — deterministic screenshot staging through the real engine
- `main.ts` / `serve.ts` / `vendor/makefun-game.ts` — make.fun kit entry points

MIT licensed — see `LICENSE`.
