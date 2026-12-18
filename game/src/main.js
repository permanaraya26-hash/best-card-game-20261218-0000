// PERIHELION — entry point: screens, input (mouse + keyboard), rival-turn
// animation, and the render loop. Rules live in engine.js, paint in render.js.
import { RELICS, RIVALS, cardById } from './data.js';
import { finishRivalTurn, mulberry32, newDuel, playCard, rivalStep, startRivalTurn } from './engine.js';
import { DRAFT_RECTS, END_TURN_RECT, H, RESTART_RECT, RETRY_RECT, START_RECT, W, draw, playerHandRects } from './render.js';
import { sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed')) || 20261218;

const view = {
  screen: 'title', duel: null, rivalIndex: 0, relics: [],
  hover: null, selected: 0, floaters: [], banner: null, shake: 0,
  now: 0, rivalActing: false, draftChoices: [],
  stats: { eclipses: 0, biggestHit: 0, cardsPlayed: 0 },
};
let campaignSeed = seedParam;
let playerHpCarry = null;
let rivalTimer = null;

function announce(msg) { status.textContent = msg; }

function startCampaign() {
  view.rivalIndex = 0;
  view.relics = [];
  view.stats = { eclipses: 0, biggestHit: 0, cardsPlayed: 0 };
  playerHpCarry = null;
  campaignSeed = (Math.random() * 1e9) | 0;
  startDuel();
}

function startDuel() {
  view.duel = newDuel(view.rivalIndex, view.relics, campaignSeed + view.rivalIndex * 7919, playerHpCarry);
  view.screen = 'duel';
  view.selected = 0;
  view.hover = null;
  view.rivalActing = false;
  const rival = RIVALS[view.rivalIndex];
  view.banner = { text: rival.name, sub: rival.title, color: rival.color, until: performance.now() + 1600 };
  announce(`Duel against ${rival.name}, ${rival.title}. Your integrity ${view.duel.player.hp}.`);
  sfx('turn');
}

function floater(x, y, text, color) {
  view.floaters.push({ x, y, text, color, t0: performance.now() });
  if (view.floaters.length > 14) view.floaters.shift();
}

function applyEvents(events) {
  if (!events) return;
  for (const ev of events) {
    if (ev.type === 'play') sfx('play');
    if (ev.type === 'damage') {
      sfx('hit');
      view.shake = Math.min(14, 4 + ev.amount);
      if (ev.side === 'foe') floater(300, 96, `-${ev.amount}`, '#ff8fab');
      else floater(137, 560, `-${ev.amount}`, '#ff8fab');
    }
    if (ev.type === 'absorb') floater(ev.side === 'foe' ? 390 : 137, ev.side === 'foe' ? 96 : 560, `⬡ -${ev.amount}`, '#6ee7ff');
    if (ev.type === 'shield') { sfx('shield'); floater(ev.side === 'foe' ? 300 : 137, ev.side === 'foe' ? 96 : 560, `+${ev.amount} ⬡`, '#6ee7ff'); }
    if (ev.type === 'heal' && ev.amount > 0) { sfx('heal'); floater(ev.side === 'foe' ? 300 : 137, ev.side === 'foe' ? 96 : 560, `+${ev.amount} ♥`, '#51e07a'); }
    if (ev.type === 'eclipse') {
      sfx('eclipse');
      const card = cardById[ev.card];
      view.banner = {
        text: `ECLIPSE! ${card.name}`,
        sub: ev.side === 'player' ? 'your suit swallows theirs — +2 potency' : `${RIVALS[view.rivalIndex].name} eclipses you — +2 potency`,
        color: '#ffd166', until: performance.now() + 1300,
      };
    }
    if (ev.type === 'resonance') floater(640, 470, `RESONANCE ×${ev.amount}`, '#8dffb0');
    if (ev.type === 'draw') sfx('draw');
  }
}

function syncStats() {
  const d = view.duel;
  view.stats.eclipses += d.eclipses; d.eclipses = 0;
  view.stats.cardsPlayed += d.cardsPlayed; d.cardsPlayed = 0;
  view.stats.biggestHit = Math.max(view.stats.biggestHit, d.biggestHit);
}

function duelEnded() {
  syncStats();
  const d = view.duel;
  if (d.over === 'win') {
    sfx('win');
    if (view.rivalIndex >= RIVALS.length - 1) {
      view.screen = 'finalwin';
      announce('Perihelion claimed. You win the campaign.');
    } else {
      // Heal half your wounds, then draft 1 of 3 relics you do not own.
      const missing = d.player.maxHp - d.player.hp;
      playerHpCarry = d.player.hp + Math.ceil(missing / 2);
      const rng = mulberry32(campaignSeed + view.rivalIndex * 104729);
      const pool = RELICS.map((r) => r.id).filter((id) => !view.relics.includes(id));
      view.draftChoices = [];
      while (view.draftChoices.length < 3 && pool.length) {
        view.draftChoices.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
      }
      view.selected = 0;
      view.screen = 'draft';
      announce(`Victory over ${RIVALS[view.rivalIndex].name}. Choose a relic.`);
    }
  } else {
    sfx('loss');
    view.screen = 'loss';
    announce(`Signal lost. ${RIVALS[view.rivalIndex].name} wins the duel.`);
  }
}

function tryPlay(index) {
  const d = view.duel;
  if (view.screen !== 'duel' || !d || d.over || view.rivalActing) return;
  if (index < 0 || index >= d.player.hand.length) return;
  const events = playCard(d, 'player', index);
  if (!events) { sfx('deny'); announce('Not enough Focus for that card.'); return; }
  applyEvents(events);
  view.selected = Math.min(view.selected, Math.max(0, d.player.hand.length - 1));
  announce(d.log[d.log.length - 1] || '');
  if (d.over) setTimeout(duelEnded, 900);
}

function endTurn() {
  const d = view.duel;
  if (view.screen !== 'duel' || !d || d.over || view.rivalActing) return;
  view.rivalActing = true;
  sfx('turn');
  startRivalTurn(d);
  const step = () => {
    if (d.over) { view.rivalActing = false; setTimeout(duelEnded, 700); return; }
    const events = rivalStep(d);
    if (events) {
      applyEvents(events);
      announce(d.log[d.log.length - 1] || '');
      rivalTimer = setTimeout(step, 780);
    } else {
      finishRivalTurn(d);
      view.rivalActing = false;
      view.selected = 0;
      view.banner = {
        text: `ROUND ${d.round}`,
        sub: d.log[d.log.length - 1],
        color: '#6ee7ff', until: performance.now() + 1100,
      };
      announce(d.log[d.log.length - 1] || '');
    }
  };
  rivalTimer = setTimeout(step, 550);
}

function pickRelic(index) {
  if (view.screen !== 'draft' || !view.draftChoices[index]) return;
  view.relics.push(view.draftChoices[index]);
  view.rivalIndex++;
  sfx('win');
  startDuel();
}

// ---------- input ----------
function toStage(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2;
  const oy = (rect.height - H * scale) / 2;
  return { x: (ev.clientX - rect.left - ox) / scale, y: (ev.clientY - rect.top - oy) / scale };
}
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

function hoverAt(p) {
  if (view.screen === 'title') return inRect(p, START_RECT) ? 'start' : null;
  if (view.screen === 'draft') {
    const i = DRAFT_RECTS.findIndex((r) => inRect(p, r));
    return i >= 0 ? i : null;
  }
  if (view.screen === 'loss' || view.screen === 'finalwin') {
    if (view.screen === 'loss' && inRect(p, RETRY_RECT)) return 'retry';
    if (inRect(p, RESTART_RECT)) return 'restart';
    return null;
  }
  if (view.screen === 'duel' && view.duel) {
    if (inRect(p, END_TURN_RECT)) return 'end';
    const rects = playerHandRects(view.duel, view.hover, view.selected);
    for (let i = rects.length - 1; i >= 0; i--) if (inRect(p, rects[i])) return i;
  }
  return null;
}

canvas.addEventListener('pointermove', (ev) => {
  if (shot) return;
  view.hover = hoverAt(toStage(ev));
  canvas.style.cursor = view.hover !== null ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (ev) => {
  if (shot) return;
  const p = toStage(ev);
  const hit = hoverAt(p);
  if (view.screen === 'title' && hit === 'start') startCampaign();
  else if (view.screen === 'draft' && typeof hit === 'number') pickRelic(hit);
  else if (view.screen === 'loss' && hit === 'retry') { playerHpCarry = null; startDuel(); }
  else if ((view.screen === 'loss' || view.screen === 'finalwin') && hit === 'restart') startCampaign();
  else if (view.screen === 'duel' && hit === 'end') endTurn();
  else if (view.screen === 'duel' && typeof hit === 'number') { view.selected = hit; tryPlay(hit); }
});

window.addEventListener('keydown', (ev) => {
  if (shot) return;
  const key = ev.key;
  if (view.screen === 'title' && (key === 'Enter' || key === ' ')) { ev.preventDefault(); startCampaign(); return; }
  if (view.screen === 'draft') {
    if (key >= '1' && key <= '3') pickRelic(Number(key) - 1);
    if (key === 'ArrowLeft') view.selected = Math.max(0, view.selected - 1);
    if (key === 'ArrowRight') view.selected = Math.min(2, view.selected + 1);
    if (key === 'Enter') pickRelic(view.selected);
    return;
  }
  if (view.screen === 'loss' || view.screen === 'finalwin') {
    if (key === 'Enter' && view.screen === 'loss') { playerHpCarry = null; startDuel(); }
    if (key.toLowerCase() === 'r') startCampaign();
    return;
  }
  if (view.screen === 'duel' && view.duel) {
    if (key >= '1' && key <= '7') tryPlay(Number(key) - 1);
    else if (key === 'ArrowLeft') view.selected = Math.max(0, view.selected - 1);
    else if (key === 'ArrowRight') view.selected = Math.min(view.duel.player.hand.length - 1, view.selected + 1);
    else if (key === 'Enter') tryPlay(view.selected);
    else if (key === ' ' || key.toLowerCase() === 'e') { ev.preventDefault(); endTurn(); }
  }
});

// ---------- loop ----------
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

if (shot) stageShot(shot, seedParam, view);

function frame(now) {
  view.now = shot ? view.now : now;
  view.shake *= 0.88;
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05081c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  draw(ctx, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for the headless play-test (state inspection only).
window.__perihelion = { view, startCampaign, tryPlay, endTurn, pickRelic };
