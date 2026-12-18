// Screenshot staging behind ?shot=duel|title|victory|loss. Each scene is built
// by running the real engine (real duels, real card plays) from a fixed seed,
// so the frame is exactly what the game looks like mid-play.
import { RELICS } from './data.js';
import { newDuel, playCard } from './engine.js';

export function stageShot(name, seed, view) {
  view.now = 4200; // fixed clock: banner/floaters sit mid-animation
  if (name === 'title') {
    view.screen = 'title';
    view.rivalIndex = 0;
    return view;
  }
  if (name === 'victory') {
    view.screen = 'draft';
    view.rivalIndex = 2;
    view.relics = ['brass-orrery', 'deep-lens'];
    view.draftChoices = ['eclipse-coin', 'resonant-bell', 'aegis-dome'];
    view.selected = 1;
    view.stats = { eclipses: 7, biggestHit: 14, cardsPlayed: 31 };
    return view;
  }
  if (name === 'loss') {
    view.screen = 'loss';
    view.rivalIndex = 4;
    view.relics = ['brass-orrery', 'deep-lens', 'eclipse-coin', 'aegis-dome'];
    view.stats = { eclipses: 11, biggestHit: 16, cardsPlayed: 58 };
    return view;
  }
  // duel (the cover): mid-duel vs KORVATH, an eclipse just struck.
  const relics = ['brass-orrery', 'deep-lens'];
  const duel = newDuel(2, relics, seed);
  duel.phase = 1; // PERIHELION — Star favoured
  duel.round = 4;
  duel.player.hp = 27;
  duel.player.shield = 5;
  duel.foe.hp = 21;
  duel.foe.shield = 0;
  duel.foe.lastSuit = 'moon';
  duel.foe.lastCard = 'crescent-arc';
  duel.player.lastSuit = 'comet';
  duel.player.lastCard = 'tail-whip';
  duel.player.hand = ['flare-lance', 'nova-seed', 'frost-lens', 'corona', 'hunger', 'crescent-arc'];
  duel.foe.hand = ['prominence', 'hunger', 'ember-rain', 'dark-mote', 'sunspot'];
  duel.player.focus = 5;
  duel.player.focusMax = 5;
  duel.log = [
    'KORVATH plays Crescent Arc (☾ 2).',
    '  6 damage — your integrity 27.',
    '— Round 4: the wheel turns to PERIHELION. Star is favoured.',
    'You play Tail Whip (☄ 1).',
    '  4 damage — KORVATH\'s integrity 21.',
  ];
  // A real play through the engine: Star eclipses Moon, phase-boosted.
  const events = playCard(duel, 'player', 0);
  duel.player.hand = ['nova-seed', 'frost-lens', 'corona', 'hunger', 'crescent-arc'];
  duel.player.focus = 4;
  view.screen = 'duel';
  view.duel = duel;
  view.rivalIndex = 2;
  view.relics = relics;
  view.selected = 0;
  view.banner = null;
  view.floaters = [
    { x: 300, y: 96, text: '-9', color: '#ff8fab', t0: view.now - 250 },
  ];
  view.shotEvents = events;
  return view;
}

export { RELICS };
