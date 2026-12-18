// PERIHELION — pure duel engine. No DOM, no timers: the same code drives the
// browser game, the screenshot staging, and the bot-vs-bot balance simulator.
import { CARDS, PHASES, PLAYER_DECK, RIVALS, SUITS, cardById, rivalDeck, suitById } from './data.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAMAGING = new Set(['strike', 'pierce', 'drain']);
export const HAND_CAP = 7;
export const SHIELD_CAP = 15;

function shuffled(ids, rng) {
  const deck = ids.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function makeSide(deckIds, hp, rng) {
  return {
    hp, maxHp: hp, shield: 0, focus: 0, focusMax: 3,
    deck: shuffled(deckIds, rng), hand: [], discard: [],
    lastSuit: null, lastCard: null, resonanceSuit: null, resonance: 0, playedThisTurn: 0,
  };
}

export function newDuel(rivalIndex, relics, seed, playerHp = null) {
  const rival = RIVALS[rivalIndex];
  const rng = mulberry32(seed);
  const maxHp = 38 + (relics.includes('iron-astrolabe') ? 8 : 0);
  const state = {
    rivalIndex, rival, relics: relics.slice(), rng,
    round: 1, phase: Math.floor(rng() * PHASES.length),
    player: makeSide(PLAYER_DECK, maxHp, rng),
    foe: makeSide(rivalDeck(rival), rival.hp, rng),
    log: [], over: null, turn: 'player', eclipses: 0, cardsPlayed: 0, biggestHit: 0,
  };
  if (playerHp !== null) state.player.hp = Math.min(maxHp, playerHp);
  if (relics.includes('aegis-dome')) state.player.shield = 7;
  if (rival.trait === 'startShield') state.foe.shield = 6;
  drawCards(state, 'player', relics.includes('deep-lens') ? 6 : 5);
  drawCards(state, 'foe', 5);
  beginTurn(state, 'player');
  state.log.push(`${rival.name} ${rival.title} takes the far side of the table.`);
  state.log.push(`The wheel rests on ${PHASES[state.phase].name} — ${suitById[PHASES[state.phase].favours].name} is favoured.`);
  return state;
}

export function drawCards(state, side, n) {
  const s = state[side];
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (s.deck.length === 0) {
      if (s.discard.length === 0) break;
      s.deck = shuffled(s.discard, state.rng);
      s.discard = [];
      state.log.push(side === 'player' ? 'You reshuffle your discard into a fresh deck.' : `${state.rival.name} reshuffles.`);
    }
    const id = s.deck.pop();
    if (s.hand.length >= HAND_CAP) {
      s.discard.push(id);
      state.log.push(`A card burns away — hand full (${cardById[id].name}).`);
    } else {
      s.hand.push(id);
      drawn++;
    }
  }
  return drawn;
}

function focusForRound(round) {
  return Math.min(6, 3 + Math.floor((round - 1) / 2));
}

export function beginTurn(state, side) {
  const s = state[side];
  s.shield = Math.floor(s.shield / 2); // shields weather between turns
  s.focusMax = focusForRound(state.round) + (side === 'player' && state.relics.includes('focus-prism') ? 1 : 0);
  s.focus = s.focusMax;
  s.resonanceSuit = null;
  s.resonance = 0;
  s.playedThisTurn = 0;
  if (side === 'player' && state.relics.includes('lunar-flask') && state.round > 1) {
    s.hp = Math.min(s.maxHp, s.hp + 2);
  }
}

// How the phase wheel revalues a suit right now, for one side.
export function phaseMod(state, side, suitId) {
  const favoured = PHASES[state.phase].favours;
  if (suitId === favoured) {
    return 2 + (side === 'player' && state.relics.includes('brass-orrery') ? 1 : 0);
  }
  const favIdx = SUITS.findIndex((s) => s.id === favoured);
  const opposite = SUITS[(favIdx + 2) % SUITS.length].id;
  if (suitId === opposite) {
    if (side === 'player' && state.relics.includes('void-anchor')) return 0;
    if (side === 'foe' && state.rival.trait === 'noSuppress') return 0;
    return -1;
  }
  return 0;
}

export function eclipses(state, side, card) {
  const foe = state[side === 'player' ? 'foe' : 'player'];
  return foe.lastSuit !== null && suitById[card.suit].beats === foe.lastSuit;
}

export function effectiveCost(state, side, card) {
  const s = state[side];
  let cost = card.cost;
  if (side === 'player' && state.relics.includes('first-light') && s.playedThisTurn === 0) cost -= 1;
  return Math.max(0, cost);
}

// Full potency of a card if played right now: base + phase + eclipse + resonance.
export function potency(state, side, card) {
  const s = state[side];
  let p = card.power + phaseMod(state, side, card.suit);
  if (DAMAGING.has(card.kind) && eclipses(state, side, card)) {
    p += 2 + (side === 'player' && state.relics.includes('eclipse-coin') ? 1 : 0)
       + (side === 'foe' && state.rival.trait === 'counterPlus' ? 1 : 0);
  }
  if (s.resonanceSuit === card.suit && s.resonance > 0) {
    p += s.resonance * (1 + (side === 'player' && state.relics.includes('resonant-bell') ? 1 : 0));
  }
  return Math.max(1, p);
}

// Play hand[handIndex] for `side`. Returns a list of events for animation/log.
export function playCard(state, side, handIndex) {
  const s = state[side];
  const foeSide = side === 'player' ? 'foe' : 'player';
  const foe = state[foeSide];
  const card = cardById[s.hand[handIndex]];
  const cost = effectiveCost(state, side, card);
  if (state.over || cost > s.focus) return null;
  const events = [];
  const wasEclipse = DAMAGING.has(card.kind) && eclipses(state, side, card);
  const p = potency(state, side, card);
  s.focus -= cost;
  s.hand.splice(handIndex, 1);
  s.discard.push(card.id);
  s.playedThisTurn++;
  if (side === 'player') state.cardsPlayed++;
  if (s.resonanceSuit === card.suit) s.resonance++;
  else { s.resonanceSuit = card.suit; s.resonance = 0; }
  s.lastSuit = card.suit;
  s.lastCard = card.id;
  events.push({ type: 'play', side, card: card.id, eclipse: wasEclipse, resonance: s.resonance });
  const who = side === 'player' ? 'You play' : `${state.rival.name} plays`;
  state.log.push(`${who} ${card.name} (${suitById[card.suit].glyph} ${card.cost}).`);
  if (wasEclipse) {
    if (side === 'player') state.eclipses++;
    events.push({ type: 'eclipse', side, card: card.id });
    state.log.push(`  ECLIPSE! ${suitById[card.suit].name} swallows ${suitById[foe.lastSuit].name} — +2 potency.`);
    if (side === 'player' && state.relics.includes('star-chart')) drawCards(state, 'player', 1);
  }
  if (s.resonance >= 2) {
    events.push({ type: 'resonance', side, amount: s.resonance });
    state.log.push(`  RESONANCE ×${s.resonance} — the ${suitById[card.suit].name} suit sings.`);
  }

  const dealDamage = (amount, pierce) => {
    let remaining = amount;
    if (!pierce && foe.shield > 0) {
      const absorbed = Math.min(foe.shield, remaining);
      foe.shield -= absorbed;
      remaining -= absorbed;
      events.push({ type: 'absorb', side: foeSide, amount: absorbed });
      if (foeSide === 'player' && state.relics.includes('comet-tail-cloak') && absorbed > 0) {
        s.hp -= 1;
        events.push({ type: 'damage', side, amount: 1, thorns: true });
        state.log.push('  The comet-tail cloak stings the attacker for 1.');
      }
    }
    if (remaining > 0) {
      foe.hp -= remaining;
      events.push({ type: 'damage', side: foeSide, amount: remaining, pierce });
      if (side === 'player') state.biggestHit = Math.max(state.biggestHit, remaining);
    }
    state.log.push(`  ${amount} damage${pierce ? ' through shield' : ''} — ${foeSide === 'player' ? 'your' : state.rival.name + "'s"} integrity ${Math.max(0, foe.hp)}.`);
    return remaining;
  };

  switch (card.kind) {
    case 'strike': dealDamage(p, false); break;
    case 'pierce': dealDamage(p, true); break;
    case 'drain': {
      const dealt = dealDamage(p, false);
      const healed = Math.min(s.maxHp - s.hp, Math.ceil(dealt / 2));
      if (healed > 0) { s.hp += healed; events.push({ type: 'heal', side, amount: healed }); }
      break;
    }
    case 'guard':
      s.shield = Math.min(SHIELD_CAP, s.shield + p);
      events.push({ type: 'shield', side, amount: p });
      state.log.push(`  +${p} shield (now ${s.shield}).`);
      break;
    case 'mend': {
      const healed = Math.min(s.maxHp - s.hp, p);
      s.hp += healed;
      s.shield = Math.min(SHIELD_CAP, s.shield + Math.ceil(p / 2));
      events.push({ type: 'heal', side, amount: healed });
      state.log.push(`  Mends ${healed} integrity, +${Math.ceil(p / 2)} shield.`);
      break;
    }
    case 'draw': {
      const n = card.power + (s.resonance >= 2 ? 1 : 0);
      const got = drawCards(state, side, n);
      events.push({ type: 'draw', side, amount: got });
      state.log.push(`  Draws ${got} card${got === 1 ? '' : 's'}.`);
      break;
    }
    case 'surge': {
      const gain = card.power + (phaseMod(state, side, card.suit) > 0 ? 1 : 0);
      s.focus += gain;
      const got = drawCards(state, side, 1);
      events.push({ type: 'focus', side, amount: gain });
      state.log.push(`  +${gain} Focus, draws ${got}.`);
      break;
    }
    default: break;
  }
  if (foe.hp <= 0) { foe.hp = 0; state.over = side === 'player' ? 'win' : 'loss'; }
  if (s.hp <= 0) { s.hp = 0; state.over = side === 'player' ? 'loss' : 'win'; }
  if (state.over) events.push({ type: 'over', result: state.over });
  return events;
}

// The rival's (or a bot's) brain: score every affordable card in context.
// It reads the table — your shield, your last suit, the phase wheel, its own
// wounds — so its choices visibly react to what you just did.
export function chooseCard(state, side) {
  const s = state[side];
  const foe = state[side === 'player' ? 'foe' : 'player'];
  const aggression = side === 'foe' ? state.rival.aggression : 0.55;
  let best = -1;
  let bestScore = 0.6; // below this, hold the card
  for (let i = 0; i < s.hand.length; i++) {
    const card = cardById[s.hand[i]];
    const cost = effectiveCost(state, side, card);
    if (cost > s.focus) continue;
    const p = potency(state, side, card);
    let score = 0;
    if (DAMAGING.has(card.kind)) {
      const through = card.kind === 'pierce' ? p : Math.max(0, p - foe.shield);
      score = through * (0.8 + aggression) + Math.min(p, foe.shield) * 0.35;
      if (card.kind === 'pierce' && foe.shield >= 5) score += 3;      // reads your shield
      if (card.kind === 'drain') score += (s.maxHp - s.hp) * 0.12;    // hungrier when hurt
      if (through >= foe.hp) score += 100;                             // sees the kill
      if (foe.hp <= 9) score += p * 0.5;                              // presses a wounded foe
      if (eclipses(state, side, card)) score += 2.5;                  // hunts the eclipse
    } else if (card.kind === 'guard' || card.kind === 'mend') {
      const danger = foe.lastCard ? cardById[foe.lastCard].power : 4;
      score = p * (s.hp < s.maxHp * 0.45 ? 0.95 : 0.4) + (danger >= 6 ? 1.5 : 0);
      if (s.shield >= 10) score *= 0.3;
      if (card.kind === 'mend' && s.hp >= s.maxHp - 2) score *= 0.25;
    } else if (card.kind === 'draw') {
      score = s.hand.length <= 3 ? 4.5 : 2.2;
    } else if (card.kind === 'surge') {
      const expensive = s.hand.some((id) => cardById[id].cost > s.focus);
      score = expensive ? 4 : 1.6;
    }
    if (phaseMod(state, side, card.suit) > 0) score += 1.2;          // rides the wheel
    if (s.resonanceSuit === card.suit) score += 1;                    // keeps the song going
    score -= cost * 0.55;                                             // Focus is precious
    score += state.rng() * 0.7;                                       // a little temperament
    if (score > bestScore) { bestScore = score; best = i; }
  }
  return best;
}

// What the rival is telegraphing for its next turn, from its visible hand.
export function rivalIntent(state) {
  const foe = state.foe;
  let bestDamage = 0;
  let wantsGuard = false;
  for (const id of foe.hand) {
    const card = cardById[id];
    if (DAMAGING.has(card.kind)) bestDamage = Math.max(bestDamage, potency(state, 'foe', card));
    if (card.kind === 'guard' || card.kind === 'mend') wantsGuard = true;
  }
  if (bestDamage >= 8) return { label: `INTENT: HEAVY STRIKE ~${bestDamage}`, kind: 'heavy' };
  if (bestDamage >= 4) return { label: `INTENT: STRIKE ~${bestDamage}`, kind: 'strike' };
  if (wantsGuard && foe.hp < foe.maxHp * 0.6) return { label: 'INTENT: GUARD', kind: 'guard' };
  return { label: 'INTENT: SCHEME', kind: 'scheme' };
}

// End the player's turn in three steps so the UI can animate the rival
// playing one card at a time: startRivalTurn, rivalStep (repeat), finishRivalTurn.
export function startRivalTurn(state) {
  state.turn = 'foe';
  beginTurn(state, 'foe');
  drawCards(state, 'foe', 2 + (state.rival.trait === 'extraDraw' ? 1 : 0));
}

export function rivalStep(state) {
  if (state.over) return null;
  const idx = chooseCard(state, 'foe');
  if (idx < 0) return null;
  return playCard(state, 'foe', idx);
}

export function finishRivalTurn(state) {
  if (state.over) return;
  if (state.rival.trait === 'healRound') {
    state.foe.hp = Math.min(state.foe.maxHp, state.foe.hp + 2);
    state.log.push(`${state.rival.name} regrows 2 integrity.`);
  }
  state.round++;
  state.phase = (state.phase + 1) % PHASES.length;
  state.turn = 'player';
  beginTurn(state, 'player');
  drawCards(state, 'player', 2);
  state.log.push(`— Round ${state.round}: the wheel turns to ${PHASES[state.phase].name}. ${suitById[PHASES[state.phase].favours].name} is favoured.`);
}

export function rivalTurn(state) {
  const allEvents = [];
  startRivalTurn(state);
  let guard = 0;
  while (!state.over && guard++ < 12) {
    const events = rivalStep(state);
    if (!events) break;
    allEvents.push(...events);
  }
  finishRivalTurn(state);
  return allEvents;
}

export { CARDS, PHASES, RIVALS, SUITS };
