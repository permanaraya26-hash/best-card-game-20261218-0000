// PERIHELION — canvas renderer. One 1280×800 stage, scaled to fit the window.
// Geometry helpers are shared with main.js so hitboxes always match the paint.
import { CARDS, PHASES, RELICS, RIVALS, SUITS, cardById, relicById, suitById } from './data.js';
import { effectiveCost, phaseMod, potency, rivalIntent } from './engine.js';

export const W = 1280;
export const H = 800;

const INK = '#eaf2ff';
const DIM = '#9db4d8';
const PANEL = 'rgba(13,20,44,0.82)';
const GOLD = '#ffd166';

// Deterministic starfield (fixed seed: the sky never twinkles differently per load).
const STARS = [];
{
  let a = 1234567;
  const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  for (let i = 0; i < 220; i++) STARS.push({ x: rnd() * W, y: rnd() * H, r: rnd() * 1.6 + 0.4, tw: rnd() * 6.28 });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, lineH, font, color, align = 'left') {
  ctx.font = font;
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, font, color, align);
      line = word;
      yy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, font, color, align);
  return yy;
}

function background(ctx, now) {
  const g = ctx.createRadialGradient(640, 360, 80, 640, 400, 900);
  g.addColorStop(0, '#16255c');
  g.addColorStop(0.55, '#0b1233');
  g.addColorStop(1, '#05081c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const s of STARS) {
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(now / 900 + s.tw);
    ctx.fillStyle = '#cfe4ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The comet's orbit, sweeping the whole stage.
  ctx.save();
  ctx.translate(640, 410);
  ctx.rotate(-0.32);
  for (const [rx, ry, alpha] of [[560, 215, 0.20], [470, 172, 0.13], [380, 132, 0.09]]) {
    ctx.strokeStyle = `rgba(110,231,255,${alpha})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, 6.29);
    ctx.stroke();
  }
  ctx.restore();
  // Sun glow, low left — perihelion is down there.
  const sun = ctx.createRadialGradient(120, 730, 4, 120, 730, 190);
  sun.addColorStop(0, 'rgba(255,209,102,0.85)');
  sun.addColorStop(0.25, 'rgba(255,160,60,0.35)');
  sun.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 520, 340, 280);
}

const KIND_LABEL = {
  strike: 'STRIKE', pierce: 'PIERCE', guard: 'GUARD', drain: 'DRAIN',
  draw: 'DRAW', surge: 'SURGE', mend: 'MEND',
};

export function cardRules(card, p) {
  switch (card.kind) {
    case 'strike': return `Deal ${p} damage.`;
    case 'pierce': return `Deal ${p} through shield.`;
    case 'drain': return `Deal ${p}, heal half.`;
    case 'guard': return `Gain ${p} shield.`;
    case 'mend': return `Heal ${p}, +${Math.ceil(p / 2)} shield.`;
    case 'draw': return `Draw ${card.power} cards.`;
    case 'surge': return `Gain ${card.power} Focus, draw 1.`;
    default: return '';
  }
}

// One card face. `opts`: {potency, cost, dim, keyBadge, small}
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const suit = suitById[card.suit];
  const p = opts.potency ?? card.power;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#1c2a5e');
  g.addColorStop(1, suit.dark);
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = suit.color;
  ctx.stroke();
  rr(ctx, x + 5, y + 5, w - 10, h - 10, 9);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(234,242,255,0.25)';
  ctx.stroke();
  if (opts.dim) { ctx.fillStyle = 'rgba(5,8,28,0.55)'; rr(ctx, x, y, w, h, 12); ctx.fill(); }

  const u = w / 146; // scale unit vs the full-size hand card
  // Cost orb
  const cost = opts.cost ?? card.cost;
  ctx.beginPath();
  ctx.arc(x + 20 * u, y + 20 * u, 14 * u, 0, 6.29);
  ctx.fillStyle = opts.unaffordable ? '#5a2436' : '#0b3b5e';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = opts.unaffordable ? '#ff5d8f' : '#6ee7ff';
  ctx.stroke();
  text(ctx, String(cost), x + 20 * u, y + 26 * u, `700 ${17 * u}px Georgia, serif`, INK, 'center');
  // Suit glyph + name
  text(ctx, suit.glyph, x + w - 16 * u, y + 27 * u, `${20 * u}px Georgia, serif`, suit.color, 'center');
  {
    let nameSize = 14.5 * u;
    ctx.font = `700 ${nameSize}px Georgia, serif`;
    while (ctx.measureText(card.name.toUpperCase()).width > w - 66 * u && nameSize > 8) {
      nameSize -= 0.5;
      ctx.font = `700 ${nameSize}px Georgia, serif`;
    }
    text(ctx, card.name.toUpperCase(), x + w / 2 + 2 * u, y + 30 * u, `700 ${nameSize}px Georgia, serif`, INK, 'center');
  }
  // Art window: big glyph over orbit rings, stars seeded by card id
  const ax = x + 12 * u, ay = y + 40 * u, aw = w - 24 * u, ah = h * 0.30;
  rr(ctx, ax, ay, aw, ah, 8);
  const ag = ctx.createRadialGradient(ax + aw / 2, ay + ah / 2, 4, ax + aw / 2, ay + ah / 2, aw * 0.7);
  ag.addColorStop(0, suit.dark);
  ag.addColorStop(1, '#070d2b');
  ctx.fillStyle = ag;
  ctx.fill();
  ctx.save();
  rr(ctx, ax, ay, aw, ah, 8);
  ctx.clip();
  let seed = 0;
  for (const ch of card.id) seed = (seed * 31 + ch.charCodeAt(0)) & 0x7fffffff;
  for (let i = 0; i < 14; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const sx = ax + (seed % 1000) / 1000 * aw;
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const sy = ay + (seed % 1000) / 1000 * ah;
    ctx.fillStyle = 'rgba(207,228,255,0.8)';
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.strokeStyle = suit.color;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(ax + aw / 2, ay + ah / 2, aw * 0.40, ah * 0.34, -0.4, 0, 6.29);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.shadowColor = suit.color;
  ctx.shadowBlur = 16 * u;
  text(ctx, suit.glyph, ax + aw / 2, ay + ah / 2 + 21 * u, `${52 * u}px Georgia, serif`, suit.color, 'center');
  ctx.shadowBlur = 0;
  ctx.restore();
  // Kind + potency
  const mod = p - card.power;
  const kindLine = `${KIND_LABEL[card.kind]} ${p}${mod !== 0 ? ` (${mod > 0 ? '+' : ''}${mod})` : ''}`;
  text(ctx, kindLine, x + w / 2, ay + ah + 22 * u, `700 ${15 * u}px Georgia, serif`, mod > 0 ? '#8dffb0' : mod < 0 ? '#ff8fab' : GOLD, 'center');
  text(ctx, `${suit.name} · eclipses ${suitById[suit.beats].glyph} ${suitById[suit.beats].name}`, x + w / 2, ay + ah + 39 * u, `${11.5 * u}px Georgia, serif`, DIM, 'center');
  if (!opts.small) {
    wrap(ctx, cardRules(card, p), x + w / 2, ay + ah + 58 * u, w - 20 * u, 15 * u, `${13 * u}px Georgia, serif`, INK, 'center');
    wrap(ctx, card.flavour, x + w / 2, y + h - 34 * u, w - 18 * u, 12 * u, `italic ${10.5 * u}px Georgia, serif`, 'rgba(157,180,216,0.85)', 'center');
  }
  if (opts.keyBadge) {
    rr(ctx, x + w / 2 - 11, y + h - 13, 22, 18, 5);
    ctx.fillStyle = 'rgba(5,8,28,0.9)';
    ctx.fill();
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, opts.keyBadge, x + w / 2, y + h + 1, '700 12px Georgia, serif', INK, 'center');
  }
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#24306e');
  g.addColorStop(1, '#101a45');
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#5f7fd9';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110,231,255,0.5)';
  ctx.lineWidth = 1.4;
  for (const s of [0.42, 0.3, 0.18]) {
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, w * s, h * s * 0.72, -0.4, 0, 6.29);
    ctx.stroke();
  }
  text(ctx, '☄', x + w / 2, y + h / 2 + 14, `${Math.round(w * 0.34)}px Georgia, serif`, '#a8d8ff', 'center');
  ctx.restore();
}

function hpBar(ctx, x, y, w, hp, maxHp, color) {
  rr(ctx, x, y, w, 16, 8);
  ctx.fillStyle = 'rgba(5,8,28,0.85)';
  ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  if (frac > 0) {
    rr(ctx, x + 2, y + 2, (w - 4) * frac, 12, 6);
    ctx.fillStyle = frac < 0.3 ? '#ff5d6c' : color;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(234,242,255,0.35)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, 16, 8);
  ctx.stroke();
  text(ctx, `${hp} / ${maxHp}`, x + w / 2, y + 13, '700 12px Georgia, serif', INK, 'center');
}

function chip(ctx, x, y, label, color) {
  ctx.font = '700 13px Georgia, serif';
  const w = ctx.measureText(label).width + 22;
  rr(ctx, x, y, w, 24, 12);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + 16.5, '700 13px Georgia, serif', color, 'center');
  return w;
}

function button(ctx, x, y, w, h, label, hover, accent = GOLD) {
  ctx.save();
  ctx.shadowColor = hover ? accent : 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = hover ? 18 : 8;
  rr(ctx, x, y, w, h, 12);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, hover ? '#2a3a7d' : '#1b2860');
  g.addColorStop(1, '#101a45');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = accent;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 6, '700 17px Georgia, serif', INK, 'center');
  ctx.restore();
}

// ---------- geometry shared with input ----------
export function playerHandRects(duel, hover, selected) {
  const n = duel.player.hand.length;
  const w = 146, h = 204;
  const spacing = n <= 1 ? 0 : Math.min(156, 900 / (n - 1) * 0.92);
  const total = w + spacing * (n - 1);
  const x0 = (W - total) / 2;
  return duel.player.hand.map((id, i) => {
    const lift = i === selected ? 30 : i === hover ? 18 : 0;
    const tilt = (i - (n - 1) / 2) * 0.022;
    return { id, x: x0 + i * spacing, y: 562 - lift + Math.abs(i - (n - 1) / 2) * 4, w, h, tilt, index: i };
  });
}
export const END_TURN_RECT = { x: 1086, y: 548, w: 170, h: 62 };
export const START_RECT = { x: 90, y: 478, w: 300, h: 62 };
export const DRAFT_RECTS = [0, 1, 2].map((i) => ({ x: 250 + i * 275, y: 300, w: 240, h: 300, index: i }));
export const RETRY_RECT = { x: 440, y: 560, w: 180, h: 58 };
export const RESTART_RECT = { x: 660, y: 560, w: 180, h: 58 };

// ---------- duel ----------
function drawWheel(ctx, duel, now) {
  const cx = 152, cy = 428, r = 94;
  const favoured = PHASES[duel.phase].favours;
  text(ctx, 'PHASE WHEEL', cx, cy - r - 34, '700 14px Georgia, serif', DIM, 'center');
  text(ctx, PHASES[duel.phase].name, cx, cy - r - 13, '700 19px Georgia, serif', GOLD, 'center');
  for (let i = 0; i < 4; i++) {
    const suit = SUITS[i];
    const a0 = -Math.PI / 2 + i * Math.PI / 2 + 0.06;
    const a1 = a0 + Math.PI / 2 - 0.12;
    const isFav = suit.id === favoured;
    const mod = phaseMod(duel, 'player', suit.id);
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1);
    ctx.arc(cx, cy, r - 40, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = isFav ? suit.color : 'rgba(20,30,70,0.9)';
    ctx.globalAlpha = isFav ? 0.92 : 0.9;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = isFav ? '#ffffff' : 'rgba(157,180,216,0.4)';
    ctx.lineWidth = isFav ? 2.5 : 1;
    ctx.stroke();
    const mid = (a0 + a1) / 2;
    const gx = cx + Math.cos(mid) * (r - 20);
    const gy = cy + Math.sin(mid) * (r - 20);
    text(ctx, suit.glyph, gx, gy + 8, '22px Georgia, serif', isFav ? '#0b1233' : suit.color, 'center');
    const lx = cx + Math.cos(mid) * (r + 20);
    const ly = cy + Math.sin(mid) * (r + 20);
    const modLabel = mod > 0 ? `+${mod}` : mod < 0 ? `${mod}` : '±0';
    text(ctx, `${suit.name} ${modLabel}`, lx, ly + 4, `700 13px Georgia, serif`, isFav ? suit.color : mod < 0 ? '#ff8fab' : DIM, 'center');
  }
  // hub + comet needle
  ctx.beginPath();
  ctx.arc(cx, cy, r - 46, 0, 6.29);
  ctx.fillStyle = '#0b1233';
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,231,255,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const needleA = -Math.PI / 2 + duel.phase * Math.PI / 2 + Math.PI / 4 + Math.sin(now / 700) * 0.03;
  text(ctx, '☄', cx + Math.cos(needleA) * 26, cy + Math.sin(needleA) * 26 + 10, '30px Georgia, serif', '#a8d8ff', 'center');
  text(ctx, 'turns each round', cx, cy + r + 44, 'italic 12.5px Georgia, serif', DIM, 'center');
}

function drawDuel(ctx, view) {
  const { duel, hover, selected, now } = view;
  const rival = duel.rival;
  // Rival panel
  rr(ctx, 24, 18, 430, 84, 14);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = rival.color; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(66, 60, 30, 0, 6.29);
  ctx.fillStyle = '#0b1233'; ctx.fill();
  ctx.strokeStyle = rival.color; ctx.stroke();
  text(ctx, rival.glyph, 66, 72, '34px Georgia, serif', rival.color, 'center');
  text(ctx, rival.name, 108, 48, '700 22px Georgia, serif', INK);
  text(ctx, rival.title, 108, 68, 'italic 13.5px Georgia, serif', DIM);
  hpBar(ctx, 108, 76, 250, duel.foe.hp, duel.foe.maxHp, '#ff5d8f');
  if (duel.foe.shield > 0) chip(ctx, 368, 72, `⬡ ${duel.foe.shield}`, '#6ee7ff');
  text(ctx, rival.traitText, 24, 122, 'italic 12.5px Georgia, serif', 'rgba(157,180,216,0.9)');
  // Intent + round, top right
  const intent = rivalIntent(duel);
  chip(ctx, 876, 22, intent.label, intent.kind === 'heavy' ? '#ff5d6c' : GOLD);
  chip(ctx, 876, 56, `ROUND ${duel.round} · ${PHASES[duel.phase].name}`, DIM);
  text(ctx, `Rival deck ${duel.foe.deck.length} · discard ${duel.foe.discard.length}`, 876, 106, '12.5px Georgia, serif', DIM);
  // Rival hand — every other card revealed by your telescope
  const fn = duel.foe.hand.length;
  const fw = 104, fh = 146, fspacing = Math.min(114, fn > 1 ? 640 / (fn - 1) : 0);
  const fx0 = (W - (fw + fspacing * (fn - 1))) / 2;
  text(ctx, 'RIVAL HAND — your telescope reveals every other card', 640, 128, '700 12.5px Georgia, serif', DIM, 'center');
  duel.foe.hand.forEach((id, i) => {
    const x = fx0 + i * fspacing;
    const y = 138 + Math.abs(i - (fn - 1) / 2) * 3;
    if (i % 2 === 0) {
      const card = cardById[id];
      drawCard(ctx, card, x, y, fw, fh, { small: true, potency: potency(duel, 'foe', card) });
    } else {
      drawCardBack(ctx, x, y, fw, fh);
    }
  });
  // Phase wheel, left
  drawWheel(ctx, duel, now);
  // Last played cards, centre table
  const slots = [
    { side: 'foe', x: 492, label: `${rival.name} LAST PLAYED`, tilt: -0.05 },
    { side: 'player', x: 652, label: 'YOU LAST PLAYED', tilt: 0.05 },
  ];
  for (const slot of slots) {
    const id = duel[slot.side].lastCard;
    text(ctx, slot.label, slot.x + 62, 322, '700 11.5px Georgia, serif', DIM, 'center');
    ctx.save();
    ctx.translate(slot.x + 62, 330 + 87);
    ctx.rotate(slot.tilt);
    if (id) {
      drawCard(ctx, cardById[id], -62, -87, 124, 174, { small: true });
    } else {
      rr(ctx, -62, -87, 124, 174, 12);
      ctx.strokeStyle = 'rgba(157,180,216,0.35)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, '—', 0, 8, '24px Georgia, serif', DIM, 'center');
    }
    ctx.restore();
  }
  // Counter hint between the slots
  if (duel.foe.lastSuit) {
    const counter = SUITS.find((s) => s.beats === duel.foe.lastSuit);
    text(ctx, `Eclipse ${rival.name} with ${counter.glyph} ${counter.name} (+2)`, 640, 536, '700 14.5px Georgia, serif', counter.color, 'center');
  } else {
    text(ctx, 'Play a suit that eclipses the rival’s last suit for +2 potency', 640, 536, 'italic 13.5px Georgia, serif', DIM, 'center');
  }
  // Log, right
  rr(ctx, 912, 300, 344, 216, 12);
  ctx.fillStyle = 'rgba(8,12,34,0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(157,180,216,0.3)'; ctx.lineWidth = 1; ctx.stroke();
  text(ctx, 'OBSERVATORY LOG', 928, 324, '700 12px Georgia, serif', DIM);
  let ly = 346;
  for (const line of duel.log.slice(-7)) {
    ly = wrap(ctx, line, 928, ly, 314, 15, '12.5px Georgia, serif', 'rgba(234,242,255,0.88)') + 17;
    if (ly > 502) break;
  }
  // Player panel, bottom left
  rr(ctx, 24, 540, 226, 242, 14);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = '#6ee7ff'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, 'YOU · THE OBSERVER', 42, 570, '700 15px Georgia, serif', INK);
  hpBar(ctx, 42, 582, 190, duel.player.hp, duel.player.maxHp, '#51e07a');
  if (duel.player.shield > 0) chip(ctx, 42, 606, `⬡ SHIELD ${duel.player.shield}`, '#6ee7ff');
  text(ctx, 'FOCUS', 42, 660, '700 12px Georgia, serif', DIM);
  for (let i = 0; i < Math.max(duel.player.focusMax, duel.player.focus); i++) {
    ctx.beginPath();
    ctx.arc(58 + i * 26, 682, 10, 0, 6.29);
    if (i < duel.player.focus) {
      ctx.fillStyle = '#6ee7ff';
      ctx.shadowColor = '#6ee7ff'; ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = 'rgba(110,231,255,0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  text(ctx, `Deck ${duel.player.deck.length} · Discard ${duel.player.discard.length}`, 42, 716, '12.5px Georgia, serif', DIM);
  if (view.relics.length) {
    text(ctx, view.relics.map((id) => relicById[id].glyph).join('  '), 42, 744, '19px Georgia, serif', GOLD);
    text(ctx, `${view.relics.length} relic${view.relics.length === 1 ? '' : 's'}`, 42, 766, '11.5px Georgia, serif', DIM);
  }
  // Resonance meter
  if (duel.player.resonance >= 1 && duel.player.resonanceSuit) {
    const suit = suitById[duel.player.resonanceSuit];
    chip(ctx, 1086, 500, `RESONANCE ${suit.glyph} ×${duel.player.resonance}`, suit.color);
  }
  // End turn
  const canAct = view.screen === 'duel' && !duel.over && !view.rivalActing;
  button(ctx, END_TURN_RECT.x, END_TURN_RECT.y, END_TURN_RECT.w, END_TURN_RECT.h,
    view.rivalActing ? 'RIVAL ACTS…' : 'END TURN ⏎', hover === 'end' && canAct);
  text(ctx, 'the wheel turns after the rival', END_TURN_RECT.x + END_TURN_RECT.w / 2, END_TURN_RECT.y + 86, 'italic 12px Georgia, serif', DIM, 'center');
  text(ctx, 'keys 1–7 play · ←/→ + Enter · Space ends turn', 640, 792, '12px Georgia, serif', 'rgba(157,180,216,0.75)', 'center');
  // Player hand
  const rects = playerHandRects(duel, hover, selected);
  rects.forEach((r, i) => {
    const card = cardById[r.id];
    const cost = effectiveCost(duel, 'player', card);
    const afford = cost <= duel.player.focus && canAct;
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h);
    ctx.rotate(r.tilt);
    drawCard(ctx, card, -r.w / 2, -r.h, r.w, r.h, {
      potency: potency(duel, 'player', card), cost,
      dim: !afford, unaffordable: cost > duel.player.focus, keyBadge: String(i + 1),
    });
    ctx.restore();
  });
}

// ---------- title ----------
function drawLadder(ctx, view, y) {
  const w = 188, gap = 12;
  const x0 = (W - (w * 6 + gap * 5)) / 2;
  RIVALS.forEach((rival, i) => {
    const x = x0 + i * (w + gap);
    const state = i < view.rivalIndex ? 'defeated' : i === view.rivalIndex ? 'next' : 'waiting';
    rr(ctx, x, y, w, 118, 12);
    ctx.fillStyle = state === 'next' ? 'rgba(28,42,94,0.95)' : PANEL;
    ctx.fill();
    ctx.strokeStyle = state === 'defeated' ? 'rgba(81,224,122,0.7)' : state === 'next' ? GOLD : 'rgba(157,180,216,0.35)';
    ctx.lineWidth = state === 'next' ? 2.2 : 1.2;
    ctx.stroke();
    text(ctx, rival.glyph, x + w / 2, y + 40, '30px Georgia, serif', rival.color, 'center');
    wrap(ctx, rival.name, x + w / 2, y + 64, w - 14, 15, '700 13.5px Georgia, serif', INK, 'center');
    text(ctx, `${rival.hp} integrity`, x + w / 2, y + 96, '12px Georgia, serif', DIM, 'center');
    if (state === 'defeated') text(ctx, '✓ CHARTED', x + w / 2, y + 111, '700 11px Georgia, serif', '#51e07a', 'center');
    if (state === 'next') text(ctx, '▶ NEXT DUEL', x + w / 2, y + 111, '700 11px Georgia, serif', GOLD, 'center');
  });
}

function drawTitle(ctx, view) {
  // Fanned suit cards, right
  SUITS.forEach((suit, i) => {
    const card = CARDS.find((c) => c.suit === suit.id && c.cost === 3);
    ctx.save();
    ctx.translate(880 + i * 92, 330);
    ctx.rotate((i - 1.5) * 0.14);
    drawCard(ctx, card, -73, -150, 146, 204, {});
    ctx.restore();
  });
  text(ctx, 'PERIHELION', 88, 150, '700 84px Georgia, serif', INK);
  ctx.fillStyle = GOLD;
  ctx.fillRect(92, 168, 430, 3);
  wrap(ctx, 'A card duel for the comet’s true name — the orbit wheel revalues every suit each round, and your telescope reveals half the rival’s hand.',
    90, 204, 560, 26, 'italic 19px Georgia, serif', '#cfe0ff');
  const counts = [
    `${CARDS.length} unique cards`, `${SUITS.length} suits`, `${PHASES.length} orbit phases`,
    `${RIVALS.length} rival astronomers`, `${RELICS.length} draftable relics`,
  ];
  let cx = 90;
  for (const c of counts.slice(0, 3)) cx += chip(ctx, cx, 268, c, '#6ee7ff') + 10;
  cx = 90;
  for (const c of counts.slice(3)) cx += chip(ctx, cx, 304, c, GOLD) + 10;
  const how = [
    '☄  The wheel turns each round: the favoured suit gains +2 potency, the opposite suit −1.',
    '◐  Eclipse: play the suit that beats the rival’s last suit for +2 more.',
    '♪  Resonance: chain one suit in a turn and each echo hits harder.',
    '◎  Half the rival’s hand is face-up. Read it. They are reading yours.',
  ];
  how.forEach((line, i) => text(ctx, line, 90, 372 + i * 26, '15.5px Georgia, serif', 'rgba(234,242,255,0.92)'));
  button(ctx, START_RECT.x, START_RECT.y, START_RECT.w, START_RECT.h, 'BEGIN THE CAMPAIGN ⏎', view.hover === 'start');
  text(ctx, 'mouse or keyboard · 1–7 play a card · Space ends the turn', 90, 572, '13px Georgia, serif', DIM);
  text(ctx, 'THE SIX RIVALS BETWEEN YOU AND THE COMET', 640, 626, '700 13px Georgia, serif', DIM, 'center');
  drawLadder(ctx, view, 640);
}

// ---------- victory / draft ----------
function drawDraft(ctx, view) {
  const rival = RIVALS[view.rivalIndex];
  text(ctx, 'VICTORY', 640, 108, '700 64px Georgia, serif', GOLD, 'center');
  text(ctx, `${rival.name} ${rival.title} yields the chart. “${rival.quote}”`, 640, 146, 'italic 17px Georgia, serif', '#cfe0ff', 'center');
  text(ctx, `Integrity restored by half your wounds · ${view.stats.eclipses} eclipses · biggest hit ${view.stats.biggestHit} · ${view.stats.cardsPlayed} cards played`,
    640, 178, '14.5px Georgia, serif', DIM, 'center');
  text(ctx, 'CHOOSE ONE RELIC FOR THE NEXT DUEL', 640, 252, '700 17px Georgia, serif', INK, 'center');
  view.draftChoices.forEach((id, i) => {
    const relic = relicById[id];
    const r = DRAFT_RECTS[i];
    const hov = view.hover === i || view.selected === i;
    ctx.save();
    if (hov) { ctx.shadowColor = GOLD; ctx.shadowBlur = 22; }
    rr(ctx, r.x, r.y - (hov ? 10 : 0), r.w, r.h, 16);
    const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    g.addColorStop(0, '#22306e');
    g.addColorStop(1, '#0d173f');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = hov ? 3 : 1.8;
    ctx.strokeStyle = hov ? GOLD : 'rgba(157,180,216,0.5)';
    ctx.stroke();
    ctx.restore();
    const y = r.y - (hov ? 10 : 0);
    text(ctx, relic.glyph, r.x + r.w / 2, y + 92, '64px Georgia, serif', GOLD, 'center');
    wrap(ctx, relic.name.toUpperCase(), r.x + r.w / 2, y + 140, r.w - 28, 22, '700 19px Georgia, serif', INK, 'center');
    wrap(ctx, relic.text, r.x + r.w / 2, y + 196, r.w - 36, 20, '15px Georgia, serif', '#cfe0ff', 'center');
    text(ctx, `press ${i + 1}`, r.x + r.w / 2, y + r.h - 20, '12.5px Georgia, serif', DIM, 'center');
  });
  drawLadder(ctx, { rivalIndex: view.rivalIndex + 1 }, 646);
}

// ---------- loss / final win ----------
function drawEnd(ctx, view) {
  const won = view.screen === 'finalwin';
  const rival = RIVALS[view.rivalIndex];
  text(ctx, won ? '☄' : '●', 640, 210, '110px Georgia, serif', won ? '#a8d8ff' : '#ff5d8f', 'center');
  text(ctx, won ? 'PERIHELION CLAIMED' : 'SIGNAL LOST', 640, 300, '700 62px Georgia, serif', won ? GOLD : '#ff8fab', 'center');
  const sub = won
    ? 'The comet speaks its true name, and it is yours to chart. Six rivals, one orbit, no witnesses.'
    : `${rival.name} ${rival.title} closes your chart. “${rival.quote}”`;
  wrap(ctx, sub, 640, 344, 760, 26, 'italic 18px Georgia, serif', '#cfe0ff', 'center');
  const s = view.stats;
  const lines = [
    `Rivals charted: ${won ? RIVALS.length : view.rivalIndex} of ${RIVALS.length}`,
    `Eclipses struck: ${s.eclipses} · Biggest single hit: ${s.biggestHit} · Cards played: ${s.cardsPlayed}`,
    `Relics carried: ${view.relics.length ? view.relics.map((id) => relicById[id].name).join(', ') : 'none yet'}`,
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 424 + i * 30, '16px Georgia, serif', INK, 'center'));
  drawLadder(ctx, { rivalIndex: won ? RIVALS.length : view.rivalIndex }, 646);
  if (!won) button(ctx, RETRY_RECT.x, RETRY_RECT.y, RETRY_RECT.w, RETRY_RECT.h, 'RETRY DUEL', view.hover === 'retry');
  button(ctx, RESTART_RECT.x, RESTART_RECT.y, RESTART_RECT.w, RESTART_RECT.h, won ? 'NEW CAMPAIGN' : 'RESTART', view.hover === 'restart');
}

// ---------- floaters & banner ----------
function drawOverlays(ctx, view) {
  if (view.banner && view.now < view.banner.until) {
    const remain = view.banner.until - view.now;
    ctx.globalAlpha = Math.min(1, remain / 350);
    text(ctx, view.banner.text, 640, 300, '700 44px Georgia, serif', view.banner.color, 'center');
    if (view.banner.sub) text(ctx, view.banner.sub, 640, 330, 'italic 16px Georgia, serif', INK, 'center');
    ctx.globalAlpha = 1;
  }
  for (const f of view.floaters) {
    const age = (view.now - f.t0) / 1100;
    if (age < 0 || age > 1) continue;
    ctx.globalAlpha = 1 - age;
    text(ctx, f.text, f.x, f.y - age * 56, '700 26px Georgia, serif', f.color, 'center');
    ctx.globalAlpha = 1;
  }
}

export function draw(ctx, view) {
  ctx.save();
  if (view.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
  }
  background(ctx, view.now);
  if (view.screen === 'title') drawTitle(ctx, view);
  else if (view.screen === 'duel') drawDuel(ctx, view);
  else if (view.screen === 'draft') drawDraft(ctx, view);
  else drawEnd(ctx, view);
  drawOverlays(ctx, view);
  ctx.restore();
}
