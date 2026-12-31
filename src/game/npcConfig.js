// Personer i byen (NPC-er) som gir leveringsoppdrag knyttet til hvert sitt loot-kart.
// Loop: Prat -> Få oppdrag -> Finn spesiell gjenstand i riktig loot-kart -> Lever tilbake!

export const LOOT_DISTRICTS = [
  {
    id: 'solenga',
    name: 'Solenga',
    description: 'Solfylt blomstereng – rik på tre, mynter og Gullhvete.',
    icon: '🌾',
    sky: 0x82d2f8,
    fog: 0xdff5ff,
    ground: 0x7ecc62,
    shoulder: 0x8fd46c,
    path: 0xead49b,
    treeColors: [0x3f994f, 0x56b05c, 0x73c458, 0x99cf50],
    primaryLoot: ['wood', 'wood', 'coin'],
    questItemId: 'golden_wheat',
  },
  {
    id: 'gruvedalen',
    name: 'Gruvedalen',
    description: 'Varm høst- og klippedal – rik på stein, kobber og Råmalm.',
    icon: '⛏️',
    sky: 0xa6d8f5,
    fog: 0xf7ecd2,
    ground: 0xa8be68,
    shoulder: 0xc2b26b,
    path: 0xdfb988,
    treeColors: [0xd98a2b, 0xde6b35, 0xe3b838, 0x7a9e46],
    primaryLoot: ['copper', 'stone', 'copper'],
    questItemId: 'raw_ore',
  },
  {
    id: 'krystallskogen',
    name: 'Krystallskogen',
    description: 'Lys krystallskog – rik på krystallfunn, mynter og Stjernesopp.',
    icon: '💎',
    sky: 0x8cd6f7,
    fog: 0xd8f4fc,
    ground: 0x6ec29e,
    shoulder: 0x7fd1bd,
    path: 0xb7dfe8,
    treeColors: [0x2e9485, 0x43ab9c, 0x5cc2b3, 0x68a8d6],
    primaryLoot: ['coin', 'copper', 'wood'],
    questItemId: 'star_mushroom',
  },
  {
    id: 'skatteoya',
    name: 'Skatteøya',
    description: 'Eksklusiv tropisk øyrute! Rikest på kobber, mynter og gullkister.',
    icon: '🌴',
    sky: 0x6ecff6,
    fog: 0xfff3d4,
    ground: 0xebd088,
    shoulder: 0x79c979,
    path: 0xf7e6b5,
    treeColors: [0x3ca34d, 0x5ac458, 0x2f8f5c, 0xe8b93a],
    primaryLoot: ['coin', 'copper', 'coin'],
    questItemId: null,
  },
];

export const QUEST_ITEMS = {
  golden_wheat: { id: 'golden_wheat', name: 'Gullhvete', icon: '🌾' },
  raw_ore: { id: 'raw_ore', name: 'Råmalm', icon: '🔩' },
  star_mushroom: { id: 'star_mushroom', name: 'Stjernesopp', icon: '🍄' },
};

export const TOWN_NPCS = [
  {
    id: 'mia',
    name: 'Bakeren Mia',
    role: 'Markedstorget',
    icon: '🧑‍🍳',
    x: 24.4,
    z: -1.8,
    color: 0xf5f1e6,
    hatColor: 0xffffff,
    districtId: 'solenga',
    questItemId: 'golden_wheat',
    targetCount: 1,
    rewardCoins: 45,
    rewardXp: 55,
    introText: 'Hei! Ovnen er varm, men jeg mangler 1 Gullhvete. Kan du finne den i Solenga?',
    waitingText: 'Har du funnet Gullhveten i Solenga ennå? Gå til Solenga-portalen (merket på kartet)!',
    readyText: 'Hurra, du fant Gullhvete! Gi den til meg, så får du en god belønning!',
    thanksText: 'Tusen takk! Nå lukter hele torget nystekt brød!',
  },
  {
    id: 'tor',
    name: 'Smeden Tor',
    role: 'Østbyen',
    icon: '⚒️',
    // Plassert åpent på sørsiden av husene i Østbyen, rett ved hovedgaten (aldri gjemt bak et hus!)
    x: 52.0,
    z: -0.4,
    color: 0x5c6670,
    hatColor: 0x3b4048,
    districtId: 'gruvedalen',
    questItemId: 'raw_ore',
    targetCount: 1,
    rewardCoins: 65,
    rewardXp: 70,
    introText: 'God dag! Jeg skal smi nytt verktøy, men trenger 1 Råmalm fra Gruvedalen.',
    waitingText: 'Gå til Gruvedalen-portalen rett øst for meg for å lete etter Råmalm!',
    readyText: 'Solid arbeid! Lever Råmalmen her, så betaler jeg godt.',
    thanksText: 'Perfekt malm! Kom gjerne tilbake når du vil ta et nytt oppdrag.',
  },
  {
    id: 'nora',
    name: 'Gartneren Nora',
    role: 'Byparken',
    icon: '🌻',
    x: 54.4,
    z: 3.8,
    color: 0x4f9e52,
    hatColor: 0xe8b93a,
    districtId: 'krystallskogen',
    questItemId: 'star_mushroom',
    targetCount: 1,
    rewardCoins: 80,
    rewardXp: 85,
    introText: 'Hei venn! Jeg planter en magisk hage og leter etter 1 Stjernesopp i Krystallskogen.',
    waitingText: 'Gå til Krystallskogen-portalen vest for broen for å finne Stjernesoppen!',
    readyText: 'Å, så fin Stjernesopp! Vil du gi den til hagen min?',
    thanksText: 'Tusen hjertelig takk! Byparken kommer til å lyse opp!',
  },
];

export function getDistrictById(id) {
  return LOOT_DISTRICTS.find((d) => d.id === id) || LOOT_DISTRICTS[0];
}

export function getNpcById(id) {
  return TOWN_NPCS.find((n) => n.id === id) || null;
}
