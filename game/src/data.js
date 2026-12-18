// PERIHELION — all content data. Counts shown on the title screen are read
// straight from these arrays, so they can never drift from the real game.

// The counter cycle: each suit eclipses the next one in this list.
// Comet eclipses Star, Star outshines Moon, Moon fills Void, Void swallows Comet.
export const SUITS = [
  { id: 'comet', name: 'Comet', glyph: '☄', color: '#6ee7ff', dark: '#0d3a4a', beats: 'star' },
  { id: 'star',  name: 'Star',  glyph: '★', color: '#ffd166', dark: '#4a3608', beats: 'moon' },
  { id: 'moon',  name: 'Moon',  glyph: '☾', color: '#b388ff', dark: '#2e1a52', beats: 'void' },
  { id: 'void',  name: 'Void',  glyph: '●', color: '#ff5d8f', dark: '#4a0f28', beats: 'comet' },
];
export const suitById = Object.fromEntries(SUITS.map((s) => [s.id, s]));

// The comet's orbit. The wheel turns one step every round: the favoured suit
// gains +2 potency, the suit opposite it on the wheel loses 1.
export const PHASES = [
  { id: 'approach',   name: 'APPROACH',   favours: 'comet', blurb: 'The comet falls sunward. Comet cards burn brighter.' },
  { id: 'perihelion', name: 'PERIHELION', favours: 'star',  blurb: 'Closest to the sun. Star cards flare.' },
  { id: 'recession',  name: 'RECESSION',  favours: 'moon',  blurb: 'The comet climbs away. Moon cards wax.' },
  { id: 'aphelion',   name: 'APHELION',   favours: 'void',  blurb: 'Farthest from the sun. Void cards deepen.' },
];

// kind: strike (damage), pierce (damage through shield), guard (shield),
// drain (damage + heal half), draw (cards), surge (Focus + draw), mend (heal + shield)
const C = (id, name, suit, cost, kind, power, flavour) => ({ id, name, suit, cost, kind, power, flavour });

export const CARDS = [
  // ---- Comet: fast ice, cheap strikes and draw ----
  C('ice-shard',    'Ice Shard',      'comet', 0, 'strike', 2, 'A splinter of the tail, thrown.'),
  C('tail-whip',    'Tail Whip',      'comet', 1, 'strike', 4, 'Dust and gravel at orbital speed.'),
  C('frost-lens',   'Frost Lens',     'comet', 1, 'draw',   2, 'Look through the ice. See further.'),
  C('coma-burst',   'Coma Burst',     'comet', 2, 'strike', 6, 'The head of the comet detonates politely.'),
  C('cryo-veil',    'Cryo Veil',      'comet', 1, 'guard',  5, 'A curtain of frozen vapour.'),
  C('perihelion-dart','Sunward Dart', 'comet', 2, 'pierce', 5, 'Too fast for any shield to matter.'),
  C('glacier-heart','Glacier Heart',  'comet', 3, 'guard',  9, 'Four billion years of cold, held up.'),
  C('ion-storm',    'Ion Storm',      'comet', 3, 'strike', 9, 'The tail, all of it, at once.'),
  C('cold-snap',    'Cold Snap',      'comet', 2, 'drain',  4, 'Warmth is a resource. Take theirs.'),
  // ---- Star: raw flare damage and Focus ----
  C('spark',        'Spark',          'star', 0, 'strike', 2, 'Every star starts as an argument.'),
  C('flare-lance',  'Flare Lance',    'star', 1, 'strike', 4, 'A spear of plasma, aimed by hand.'),
  C('solar-wind',   'Solar Wind',     'star', 1, 'surge',  1, 'Ride the outflow. Breathe in.'),
  C('corona',       'Corona',         'star', 2, 'guard',  7, 'The crown no one can look at.'),
  C('nova-seed',    'Nova Seed',      'star', 2, 'strike', 7, 'Plant it. Step back.'),
  C('sunspot',      'Sunspot',        'star', 1, 'drain',  3, 'A cool patch that drinks light.'),
  C('prominence',   'Prominence',     'star', 3, 'pierce', 8, 'An arch of fire over the limb.'),
  C('fusion-heart', 'Fusion Heart',   'star', 3, 'surge',  2, 'Hydrogen, persuaded.'),
  C('ember-rain',   'Ember Rain',     'star', 2, 'strike', 6, 'It falls upward, mostly.'),
  // ---- Moon: guard, mend, patience ----
  C('moonstone',    'Moonstone',      'moon', 0, 'guard',  3, 'Pale, patient, hard.'),
  C('tidal-pull',   'Tidal Pull',     'moon', 1, 'strike', 4, 'The sea leans. So do you.'),
  C('lunar-mend',   'Lunar Mend',     'moon', 1, 'mend',   4, 'Silver light, stitched.'),
  C('eclipse-veil', 'Eclipse Veil',   'moon', 2, 'guard',  8, 'Stand exactly in the shadow.'),
  C('crescent-arc', 'Crescent Arc',   'moon', 2, 'strike', 6, 'A blade the sky lends out nightly.'),
  C('dream-tide',   'Dream Tide',     'moon', 2, 'draw',   3, 'Sleep is a kind of telescope.'),
  C('full-moon',    'Full Moon',      'moon', 3, 'mend',   8, 'Everything is visible. Everything heals.'),
  C('umbra',        'Umbra',          'moon', 3, 'pierce', 7, 'The darkest part of the shadow.'),
  C('moonwell',     'Moonwell',       'moon', 1, 'surge',  1, 'Draw water that fell as light.'),
  // ---- Void: drain and hunger ----
  C('dark-mote',    'Dark Mote',      'void', 0, 'drain',  2, 'A speck that eats warmth.'),
  C('gravity-well', 'Gravity Well',   'void', 1, 'strike', 4, 'Fall toward it. Everyone does.'),
  C('event-horizon','Event Horizon',  'void', 2, 'guard',  7, 'Nothing crosses. Not even light.'),
  C('hunger',       'Hunger',         'void', 2, 'drain',  5, 'It is not personal. It is physics.'),
  C('null-ray',     'Null Ray',       'void', 1, 'pierce', 3, 'Absence, focused to a point.'),
  C('dark-matter',  'Dark Matter',    'void', 2, 'draw',   3, 'Most of the universe, unlabelled.'),
  C('singularity',  'Singularity',    'void', 3, 'strike', 10,'All of it. One point. Now.'),
  C('cold-void',    'Cold Void',      'void', 1, 'mend',   3, 'Rest where nothing can reach you.'),
  C('accretion',    'Accretion',      'void', 3, 'drain',  7, 'Spiral in. Become part of it.'),
];
export const cardById = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// Your starting observatory deck: 24 cards, all four suits, comet-leaning.
export const PLAYER_DECK = [
  'ice-shard', 'ice-shard', 'tail-whip', 'tail-whip', 'frost-lens', 'coma-burst',
  'cryo-veil', 'cold-snap', 'spark', 'flare-lance', 'flare-lance', 'solar-wind',
  'corona', 'nova-seed', 'prominence', 'tidal-pull', 'lunar-mend', 'eclipse-veil',
  'crescent-arc', 'dream-tide', 'dark-mote', 'perihelion-dart', 'hunger', 'accretion',
];

// Six rival astronomers between you and the comet's true name. Each leans on
// two suits, plays with a different temperament, and carries one trait.
export const RIVALS = [
  { id: 'pell', name: 'PELL', title: 'the Apprentice', hp: 26, suits: ['comet', 'star'],
    aggression: 0.45, trait: 'none', traitText: 'Still learning the wheel.',
    quote: 'I charted it first. Probably.', color: '#6ee7ff', glyph: '☄' },
  { id: 'sister-vane', name: 'SISTER VANE', title: 'of the Pale Observatory', hp: 30, suits: ['moon', 'comet'],
    aggression: 0.35, trait: 'startShield', traitText: 'Begins each duel behind 6 shield.',
    quote: 'Patience outlasts every orbit.', color: '#b388ff', glyph: '☾' },
  { id: 'korvath', name: 'KORVATH', title: 'the Flare-Caller', hp: 32, suits: ['star', 'void'],
    aggression: 0.75, trait: 'counterPlus', traitText: 'His eclipse strikes hit +1 harder.',
    quote: 'Burn first. Chart the ashes.', color: '#ffd166', glyph: '★' },
  { id: 'the-cartographer', name: 'THE CARTOGRAPHER', title: 'who maps the dark', hp: 35, suits: ['void', 'moon'],
    aggression: 0.5, trait: 'extraDraw', traitText: 'Draws an extra card each round.',
    quote: 'Your hand is already on my map.', color: '#ff5d8f', glyph: '●' },
  { id: 'mother-perihelion', name: 'MOTHER PERIHELION', title: 'keeper of the near sun', hp: 38, suits: ['star', 'moon'],
    aggression: 0.6, trait: 'noSuppress', traitText: 'The wheel never dims her suits.',
    quote: 'I have watched it return eleven times.', color: '#ffb347', glyph: '☀' },
  { id: 'the-comet', name: 'THE COMET ITSELF', title: 'it has been watching back', hp: 42, suits: ['comet', 'void'],
    aggression: 0.85, trait: 'healRound', traitText: 'Regrows 2 integrity every round.',
    quote: '☄ ☄ ☄', color: '#e8f6ff', glyph: '☄' },
];

// Relics drafted between duels: pick 1 of 3 after every victory.
export const RELICS = [
  { id: 'brass-orrery', name: 'Brass Orrery', glyph: '⚙', text: 'The phase wheel favours your suits +1 more.' },
  { id: 'deep-lens', name: 'Deep Lens', glyph: '◎', text: 'Draw 1 extra card at the start of each duel.' },
  { id: 'iron-astrolabe', name: 'Iron Astrolabe', glyph: '✦', text: '+8 max integrity, and heal 8 now.' },
  { id: 'eclipse-coin', name: 'Eclipse Coin', glyph: '◐', text: 'Your eclipse strikes deal +1 damage.' },
  { id: 'resonant-bell', name: 'Resonant Bell', glyph: '♪', text: 'Resonance adds +1 extra potency per echo.' },
  { id: 'aegis-dome', name: 'Aegis Dome', glyph: '⬡', text: 'Begin each duel with 7 shield.' },
  { id: 'comet-tail-cloak', name: 'Comet-Tail Cloak', glyph: '≋', text: 'Attackers take 1 damage when they hit your shield.' },
  { id: 'star-chart', name: 'Annotated Star Chart', glyph: '✧', text: 'When you eclipse, draw a card.' },
  { id: 'focus-prism', name: 'Focus Prism', glyph: '◇', text: '+1 Focus every round.' },
  { id: 'lunar-flask', name: 'Lunar Flask', glyph: '☾', text: 'Heal 2 integrity at the start of your turn.' },
  { id: 'void-anchor', name: 'Void Anchor', glyph: '⚓', text: 'The wheel never dims your suits.' },
  { id: 'first-light', name: 'First Light', glyph: '☀', text: 'Your first card each turn costs 1 less.' },
];
export const relicById = Object.fromEntries(RELICS.map((r) => [r.id, r]));

// Rival decks are built from the same 36-card pool, weighted to their suits.
export function rivalDeck(rival) {
  const deck = [];
  for (const suit of rival.suits) {
    for (const card of CARDS.filter((c) => c.suit === suit)) deck.push(card.id);
  }
  // A few off-suit surprises so the counter wheel stays live.
  const others = CARDS.filter((c) => !rival.suits.includes(c.suit) && c.cost <= 1);
  deck.push(others[0].id, others[2].id, others[4].id, others[6].id);
  return deck; // 9 + 9 + 4 = 22 cards
}
