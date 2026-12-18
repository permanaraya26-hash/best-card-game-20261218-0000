// Tiny synthesized sound effects — WebAudio oscillators, no audio files.
let ctx = null;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function sfx(kind) {
  switch (kind) {
    case 'play': tone(520, 0.12, 'triangle', 0.07, 0, 780); break;
    case 'hit': tone(160, 0.18, 'sawtooth', 0.06, 0, 70); break;
    case 'shield': tone(330, 0.16, 'sine', 0.07); tone(495, 0.2, 'sine', 0.05, 0.05); break;
    case 'heal': tone(440, 0.2, 'sine', 0.06); tone(660, 0.26, 'sine', 0.06, 0.09); break;
    case 'eclipse': tone(880, 0.3, 'triangle', 0.09, 0, 220); tone(1320, 0.22, 'sine', 0.05, 0.04); break;
    case 'draw': tone(700, 0.08, 'triangle', 0.04, 0, 940); break;
    case 'turn': tone(392, 0.14, 'sine', 0.06); tone(587, 0.18, 'sine', 0.06, 0.08); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.08, i * 0.13)); break;
    case 'loss': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'sine', 0.08, i * 0.16)); break;
    case 'deny': tone(140, 0.12, 'square', 0.04); break;
    default: break;
  }
}
