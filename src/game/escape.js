// «Escape Room» — uendelig gjenspillbare, adaptive escape rooms for 1 eller flere spillere!
// - 3 temarom: Faraos Kammer, Galskapens Lab og Skyggenes Borg.
// - Hver runde genererer HELT NYE oppgaver, koder, ord, sekvenser og bryter-oppsett (seedet så co-op får eksakt samme gåter!).
// - Adaptiv vanskelighetsgrad som automatisk tilpasser seg spillerens nivå (5 trinn: Lett → Mester),
//   lagret trygt i localStorage.

export const ESCAPE_STORAGE_KEY = 'lootbuds_escape_skill_v1';

export const ESCAPE_ROOMS = [
  {
    id: 'pharaoh',
    name: 'Faraos Kammer',
    icon: '🏛️',
    themeClass: 'is-pharaoh',
    baseTier: 1,
    description: 'Solsymboler, gamle kodelåser og hemmelige brytere i pyramiden.',
    baseCoins: 30,
    baseXp: 35,
  },
  {
    id: 'lab',
    name: 'Galskapens Lab',
    icon: '🔬',
    themeClass: 'is-lab',
    baseTier: 2,
    description: 'Glødende kretser, fargesekvenser og digitale dørlåser i laboratoriet.',
    baseCoins: 45,
    baseXp: 50,
  },
  {
    id: 'castle',
    name: 'Skyggenes Borg',
    icon: '🏰',
    themeClass: 'is-castle',
    baseTier: 3,
    description: 'Magi, runebrytere og tryllebøker dypt inne i borgens skattekammer.',
    baseCoins: 65,
    baseXp: 70,
  },
];

export const DIFFICULTY_TIERS = [
  { tier: 1, key: 'easy', label: 'Lett', icon: '🌱', stages: 3, timeSec: 180, rewardMult: 1.0 },
  { tier: 2, key: 'normal', label: 'Normal', icon: '⭐', stages: 3, timeSec: 155, rewardMult: 1.25 },
  { tier: 3, key: 'hard', label: 'Utfordrende', icon: '🔥', stages: 4, timeSec: 145, rewardMult: 1.55 },
  { tier: 4, key: 'expert', label: 'Ekspert', icon: '💎', stages: 4, timeSec: 130, rewardMult: 1.9 },
  { tier: 5, key: 'master', label: 'Mester', icon: '👑', stages: 5, timeSec: 120, rewardMult: 2.35 },
];

export function getRoomById(roomId) {
  return ESCAPE_ROOMS.find((r) => r.id === roomId) || ESCAPE_ROOMS[0];
}

export function getTierMeta(tier) {
  const clamped = Math.max(1, Math.min(5, Math.round(Number(tier) || 1)));
  return DIFFICULTY_TIERS[clamped - 1];
}

// --- Adaptiv ferdighetsprofil (lagres lokalt per spiller) ---
export function loadEscapeSkill() {
  try {
    const raw = localStorage.getItem(ESCAPE_STORAGE_KEY);
    if (!raw) return { rating: 25, roomsCleared: 0, streak: 0, bestTimes: {} };
    const parsed = JSON.parse(raw);
    return {
      rating: Math.max(0, Math.min(100, Number(parsed?.rating ?? 25))),
      roomsCleared: Math.max(0, Number(parsed?.roomsCleared ?? 0)),
      streak: Math.max(0, Number(parsed?.streak ?? 0)),
      bestTimes: parsed?.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
    };
  } catch {
    return { rating: 25, roomsCleared: 0, streak: 0, bestTimes: {} };
  }
}

export function saveEscapeSkill(skill) {
  try {
    localStorage.setItem(ESCAPE_STORAGE_KEY, JSON.stringify(skill));
  } catch {
    // Ignorer i privat modus
  }
}

export function computeAdaptiveTier(roomId = 'pharaoh', skill = loadEscapeSkill()) {
  const room = getRoomById(roomId);
  const skillOffset =
    skill.rating >= 85 ? 2 : skill.rating >= 62 ? 1 : skill.rating <= 18 ? -1 : 0;
  return Math.max(1, Math.min(5, room.baseTier + skillOffset));
}

export function updateEscapeSkillAfterRun({
  roomId,
  won,
  timeUsedSec,
  timeLimitSec,
  mistakes = 0,
  hintsUsed = 0,
}) {
  const skill = loadEscapeSkill();
  const prevTier = computeAdaptiveTier(roomId, skill);
  let delta = 0;

  if (won) {
    const speedRatio = Math.max(0, Math.min(1, timeUsedSec / Math.max(1, timeLimitSec)));
    delta = 8;
    if (speedRatio < 0.45) delta += 10;
    else if (speedRatio < 0.7) delta += 5;
    if (mistakes === 0 && hintsUsed === 0) delta += 5;
    if (hintsUsed >= 2) delta -= 3;
    if (mistakes >= 4) delta -= 3;
    skill.roomsCleared += 1;
    skill.streak += 1;
    const prevBest = skill.bestTimes[roomId];
    if (!prevBest || timeUsedSec < prevBest) {
      skill.bestTimes[roomId] = Math.round(timeUsedSec);
    }
  } else {
    delta = -12;
    skill.streak = 0;
  }

  skill.rating = Math.max(0, Math.min(100, Math.round(skill.rating + delta)));
  saveEscapeSkill(skill);
  const nextTier = computeAdaptiveTier(roomId, skill);
  return { skill, delta, prevTier, nextTier };
}

// --- Deterministisk PRNG (Mulberry32) så co-op-spillere får eksakt samme gåter! ---
function createRng(seed) {
  let a = (Number(seed) >>> 0) || 123456789;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle(rng, arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const WORD_POOLS = {
  easy: ['GULL', 'KATT', 'HUND', 'HUS', 'FISK', 'SOLL', 'SOLA', 'BAAT', 'PORT', 'HEST', 'KART', 'TOMT'].map((w) =>
    w === 'SOLL' ? 'SKOG' : w === 'BAAT' ? 'SKATT' : w
  ),
  medium: ['KISTE', 'FERJE', 'MYNTER', 'PORTAL', 'GOKART', 'KANON', 'SKOGER', 'BYTORG', 'VINDEL', 'LYKKE'],
  hard: ['KRYSTALL', 'EVENTYR', 'SKATTEOY', 'LABYRINT', 'MESTER', 'PYRAMIDE', 'DRAGEEGG', 'OPPDAG'],
};

const SEQ_COLORS = [
  { id: 'gold', icon: '☀️', label: 'Gull', hex: '#facc15' },
  { id: 'aqua', icon: '💎', label: 'Blå', hex: '#38bdf8' },
  { id: 'ruby', icon: '🔥', label: 'Rød', hex: '#f43f5e' },
  { id: 'mint', icon: '🍀', label: 'Grønn', hex: '#4ade80' },
  { id: 'plum', icon: '🔮', label: 'Lilla', hex: '#c084fc' },
];

const RUNE_SETS = {
  pharaoh: ['𓂀', '☀️', '🪲', '⚱️', '🌙', '⭐', '💎', '🔥'],
  lab: ['⚛️', '🧪', '⚡', '🔋', '🧬', '🧲', '💡', '🛰️'],
  castle: ['🗝️', '🕯️', '📜', '🛡️', '⚔️', '🔮', '👑', '🐉'],
};

function makeCipherStage(rng, tier) {
  const digits = tier >= 4 ? 4 : 3;
  const codeArr = [];
  const clues = [];

  for (let i = 0; i < digits; i += 1) {
    const d = 1 + Math.floor(rng() * (tier <= 1 ? 6 : 9));
    codeArr.push(d);
    if (tier === 1) {
      const a = Math.floor(rng() * d);
      clues.push(`Siffer ${i + 1}: ${a} + ${d - a}`);
    } else if (tier === 2) {
      const mode = rng() < 0.5;
      if (mode) {
        const add = 1 + Math.floor(rng() * 5);
        clues.push(`Siffer ${i + 1}: ${d + add} − ${add}`);
      } else {
        const a = Math.floor(rng() * (d + 1));
        clues.push(`Siffer ${i + 1}: ${a} + ${d - a}`);
      }
    } else {
      const mult = d % 2 === 0 && d >= 4 ? 2 : 1;
      if (mult === 2) {
        clues.push(`Siffer ${i + 1}: halvparten av ${d * 2}`);
      } else {
        const sub = 3 + Math.floor(rng() * 7);
        clues.push(`Siffer ${i + 1}: ${d + sub} − ${sub}`);
      }
    }
  }

  const answer = codeArr.join('');
  return {
    type: 'cipher',
    title: 'Tallkode-låsen',
    prompt: 'Løs ledetrådene og skriv inn den hemmelige koden!',
    digits,
    clues,
    answer,
    hint: `Første siffer er ${codeArr[0]} og siste siffer er ${codeArr[codeArr.length - 1]}.`,
  };
}

function makeSequenceStage(rng, tier) {
  const padCount = tier >= 4 ? 5 : 4;
  const length = Math.min(7, 2 + tier);
  const pads = SEQ_COLORS.slice(0, padCount);
  const sequence = [];
  for (let i = 0; i < length; i += 1) {
    sequence.push(Math.floor(rng() * padCount));
  }
  return {
    type: 'sequence',
    title: 'Fargemønster-låsen',
    prompt: `Se nøye på lyssekvensen (${length} steg) og gjenta den i riktig rekkefølge!`,
    pads,
    sequence,
    hint: `Startsekvensen er: ${sequence.slice(0, 2).map((idx) => pads[idx].label).join(' → ')} ...`,
  };
}

function makeSwitchesStage(rng, tier) {
  const size = tier >= 3 ? 3 : 2;
  const total = size * size;
  // Start med alle ON, og gjør tilfeldige lovlige trekk baklengs så løsningen ALLTID finnes!
  const grid = Array(total).fill(true);
  const toggleAt = (arr, idx) => {
    const r = Math.floor(idx / size);
    const c = idx % size;
    const coords = [
      [r, c],
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ];
    for (const [nr, nc] of coords) {
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        arr[nr * size + nc] = !arr[nr * size + nc];
      }
    }
  };
  const scrambleSteps = tier === 1 ? 1 : tier === 2 ? 2 : tier === 3 ? 2 : 3;
  const used = new Set();
  for (let s = 0; s < scrambleSteps; s += 1) {
    const idx = Math.floor(rng() * total);
    used.add(idx);
    toggleAt(grid, idx);
  }
  if (grid.every(Boolean)) {
    const idx = 0;
    used.add(idx);
    toggleAt(grid, idx);
  }
  const solutionIdx = Array.from(used);
  return {
    type: 'switches',
    title: 'Lysbryter-låsen',
    prompt: 'Slå på ALLE lysene samtidig! Hver bryter snur seg selv og naboene.',
    size,
    initialGrid: grid,
    hint: `Prøv å trykke på rute nr. ${solutionIdx[0] + 1} (tellet fra øverst til venstre)!`,
  };
}

function makeWordStage(rng, tier) {
  const pool = tier <= 1 ? WORD_POOLS.easy : tier <= 3 ? WORD_POOLS.medium : WORD_POOLS.hard;
  const word = pick(rng, pool);
  let scrambled = shuffle(rng, word.split('')).join('');
  let guard = 0;
  while (scrambled === word && guard < 12) {
    scrambled = shuffle(rng, word.split('')).join('');
    guard += 1;
  }
  return {
    type: 'word',
    title: 'Ordlåsen',
    prompt: 'Stokk om bokstavene for å finne det hemmelige kodeordet!',
    scrambled,
    answer: word,
    hint: `Ordet starter på «${word[0]}» og slutter på «${word[word.length - 1]}» (${word.length} bokstaver).`,
  };
}

function makePatternStage(rng, roomId, tier) {
  const icons = RUNE_SETS[roomId] || RUNE_SETS.pharaoh;
  const uniquePairs = tier <= 2 ? 3 : 4;
  const chosen = shuffle(rng, icons).slice(0, uniquePairs);
  const deck = shuffle(rng, [...chosen, ...chosen]);
  return {
    type: 'pairs',
    title: 'Runepar-låsen',
    prompt: `Finn alle ${uniquePairs} hemmelige symbolparene for å låse opp!`,
    deck,
    pairCount: uniquePairs,
    hint: `Det første symbolet er ${deck[0]} — husk hvor du ser makkeren!`,
  };
}

export function generateEscapeRun({
  roomId = 'pharaoh',
  tier = 1,
  seed = Date.now(),
} = {}) {
  const room = getRoomById(roomId);
  const tierMeta = getTierMeta(tier);
  const rng = createRng(seed);

  const stageBuilders = [
    () => makeCipherStage(rng, tierMeta.tier),
    () => makeSequenceStage(rng, tierMeta.tier),
    () => makeSwitchesStage(rng, tierMeta.tier),
    () => makeWordStage(rng, tierMeta.tier),
    () => makePatternStage(rng, room.id, tierMeta.tier),
  ];

  // Bland oppgavetypene slik at hvert spill føles ferskt og uforutsigbart!
  const chosenBuilders = shuffle(rng, stageBuilders).slice(0, tierMeta.stages);
  const stages = chosenBuilders.map((fn, idx) => ({
    ...fn(),
    stageIndex: idx,
  }));

  const rewardCoins = Math.round(room.baseCoins * tierMeta.rewardMult);
  const rewardXp = Math.round(room.baseXp * tierMeta.rewardMult);

  return {
    runId: `esc-${seed}-${Math.floor(rng() * 9999)}`,
    seed,
    room,
    tierMeta,
    timeLimitSec: tierMeta.timeSec,
    stages,
    rewardCoins,
    rewardXp,
  };
}
