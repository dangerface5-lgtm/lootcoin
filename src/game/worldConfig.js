// Felles «kartbok» for hele 3D-verdenen.
// Både 3D-scenen (world3d.js), minikartet (minimap.js) og spillogikken (main.js)
// henter tallene herfra, så alt alltid passer sammen.

export const WORLD_BOUNDS = {
  minX: -26.5,
  maxX: 64.5,
  minZ: -21.0,
  maxZ: 22.8,
};

// Tropisk øy (Gulløya) — nås med ferje fra østenden av Hovedgaten!
export const ISLAND_UNLOCK = {
  entitlementKey: 'island_gold_pass',
  requiredLevel: 8,
  passPriceCoins: 350,
  ticketPriceCoins: 15, // Tur ut (tilbake til fastlandet er alltid gratis så du aldri sitter fast!)
};

export const ISLAND_BOUNDS = {
  minX: 79.2,
  maxX: 108.8,
  minZ: -10.5,
  maxZ: 10.5,
};

export const FERRY_MAINLAND = {
  id: 'ferry-mainland',
  name: 'Ferjekai (Fastlandet)',
  x: 61.8,
  z: 2.0,
  radius: 3.1,
};

export const FERRY_ISLAND = {
  id: 'ferry-island',
  name: 'Ferjekai (Gulløya)',
  x: 80.8,
  z: 2.0,
  radius: 3.1,
};

export function isNearMainlandFerry(x, z) {
  return Math.hypot(x - FERRY_MAINLAND.x, z - FERRY_MAINLAND.z) <= FERRY_MAINLAND.radius;
}

export function isNearIslandFerry(x, z) {
  return Math.hypot(x - FERRY_ISLAND.x, z - FERRY_ISLAND.z) <= FERRY_ISLAND.radius;
}

// Spillerens egen store tomt/eiendom (over 2× større! Plass til besøk fra andre spillere!)
export const PLAYER_PROPERTY = {
  id: 'plot-1',
  name: 'Din eiendom',
  minX: -8.6,
  maxX: 8.6,
  minZ: -11.4,
  maxZ: -0.1,
};

// Byttehandler på det store torget i Landsbyen
export const MARKET_SPOT = {
  id: 'main-market',
  name: 'Byttehandler',
  x: 28.5,
  z: -2.4,
  radius: 3.3,
};

// Kjøpesenteret på torget (Jernvare, Klesbutikk, Dyrebutikk, Sport & Fritid m.m.)
export const GEAR_SHOP_SPOT = {
  id: 'gear-shop',
  name: 'Kjøpesenteret',
  x: 33.8,
  z: -1.8,
  radius: 3.2,
};

export function isNearGearShop(x, z) {
  return Math.hypot(x - GEAR_SHOP_SPOT.x, z - GEAR_SHOP_SPOT.z) <= GEAR_SHOP_SPOT.radius;
}

// Kasinoet i nord-vest for Markedstorget (kun spillmynter — huset vinner alltid!)
export const CASINO_SPOT = {
  id: 'town-casino',
  name: 'Kasinoet',
  x: 24.2,
  z: -7.2,
  radius: 3.2,
};

// Fysiske loot-portaler (én i hver bydel — gå hit for å starte lootingen!).
// VIKTIG: Kameraet ser nordover (-z), så alle NPC-er og portaler må alltid stå
// på åpen plass eller sørsiden (høyere z) av bygninger slik at de aldri gjemmes!
export const LOOT_PORTALS = [
  {
    id: 'portal-solenga',
    districtId: 'solenga',
    zoneId: 'home',
    name: 'Solenga-portalen',
    shortName: 'Solenga',
    icon: '🌾',
    x: 6.8,
    z: 4.2,
    radius: 2.7,
    color: 0x72db5e,
    mapColor: '#4caf50',
  },
  {
    id: 'portal-gruvedalen',
    districtId: 'gruvedalen',
    zoneId: 'village',
    name: 'Gruvedalen-portalen',
    shortName: 'Gruvedalen',
    icon: '⛏️',
    x: 56.4,
    z: -0.2,
    radius: 2.7,
    color: 0xf59f00,
    mapColor: '#e67e22',
  },
  {
    id: 'portal-krystallskogen',
    districtId: 'krystallskogen',
    zoneId: 'forest',
    name: 'Krystallskogen-portalen',
    shortName: 'Krystallskogen',
    icon: '💎',
    x: -19.2,
    z: 2.0,
    radius: 2.7,
    color: 0x4fd1f5,
    mapColor: '#22b8cf',
  },
  {
    id: 'portal-skatteoya',
    districtId: 'skatteoya',
    zoneId: 'island',
    name: 'Skatteøya-portalen',
    shortName: 'Skatteøya',
    icon: '🌴',
    x: 98.0,
    z: 2.0,
    radius: 2.9,
    color: 0xffd43b,
    mapColor: '#f59f00',
  },
];

export function findNearestPortal(x, z, cabinLevel = 1) {
  for (const portal of LOOT_PORTALS) {
    if (!isZoneUnlocked(portal.zoneId, cabinLevel)) continue;
    if (Math.hypot(x - portal.x, z - portal.z) <= portal.radius) {
      return portal;
    }
  }
  return null;
}

// Fysisk portal til 3D-vannsklien (åpen plass i Landsbyen, aldri gjemt bak et hus!)
export const SLIDE_PORTAL = {
  id: 'portal-slide',
  kind: 'slide',
  zoneId: 'village',
  name: 'Vannsklie-portalen',
  shortName: 'Vannsklie',
  icon: '🌊',
  x: 40.8,
  z: 7.4,
  radius: 2.8,
  color: 0x24b6ed,
  mapColor: '#0284c7',
};

export function isNearSlidePortal(x, z, cabinLevel = 1) {
  if (!isZoneUnlocked(SLIDE_PORTAL.zoneId, cabinLevel)) return false;
  return Math.hypot(x - SLIDE_PORTAL.x, z - SLIDE_PORTAL.z) <= SLIDE_PORTAL.radius;
}

// Fysisk portal til Kanon 3D-duell (åpen plass i vestkant av Sentrum, speilvendt mot Vannsklie-portalen!)
export const CANNON_PORTAL = {
  id: 'portal-cannon',
  kind: 'cannon',
  zoneId: 'village',
  name: 'Kanon-portalen',
  shortName: 'Kanon 3D',
  icon: '💣',
  x: 23.2,
  z: 7.4,
  radius: 2.8,
  color: 0xea580c,
  mapColor: '#ea580c',
};

export function isNearCannonPortal(x, z, cabinLevel = 1) {
  if (!isZoneUnlocked(CANNON_PORTAL.zoneId, cabinLevel)) return false;
  return Math.hypot(x - CANNON_PORTAL.x, z - CANNON_PORTAL.z) <= CANNON_PORTAL.radius;
}

// Fysisk portal til Gokart 3D-race (åpen plass midt på Søralléen sør for Sentrum!)
export const GOKART_PORTAL = {
  id: 'portal-gokart',
  kind: 'gokart',
  zoneId: 'village',
  name: 'Gokart-portalen',
  shortName: 'Gokart 3D',
  icon: '🏎️',
  x: 28.5,
  z: 13.5,
  radius: 2.9,
  color: 0xf43f5e,
  mapColor: '#dc2626',
};

export function isNearGokartPortal(x, z, cabinLevel = 1) {
  if (!isZoneUnlocked(GOKART_PORTAL.zoneId, cabinLevel)) return false;
  return Math.hypot(x - GOKART_PORTAL.x, z - GOKART_PORTAL.z) <= GOKART_PORTAL.radius;
}

// Fysisk portal til adaptive Escape Rooms (1 eller flere spillere co-op!) i åpent gatekryss vest i Sentrum
export const ESCAPE_PORTAL = {
  id: 'portal-escape',
  kind: 'escape',
  zoneId: 'village',
  name: 'Escape Room-portalen',
  shortName: 'Escape Room',
  icon: '🔐',
  x: 14.5,
  z: 7.4,
  radius: 2.9,
  color: 0x8b5cf6,
  mapColor: '#7c3aed',
};

export function isNearEscapePortal(x, z, cabinLevel = 1) {
  if (!isZoneUnlocked(ESCAPE_PORTAL.zoneId, cabinLevel)) return false;
  return Math.hypot(x - ESCAPE_PORTAL.x, z - ESCAPE_PORTAL.z) <= ESCAPE_PORTAL.radius;
}

// Fysisk portal til Skattejakt i Jungelen (3D hinderløype med palmer, kasser & co-op loot på Gulløya!)
export const JUNGLE_PORTAL = {
  id: 'portal-jungle',
  kind: 'jungle',
  zoneId: 'island',
  name: 'Jungel-skattejakt',
  shortName: 'Skattejakt',
  icon: '🌴',
  x: 91.2,
  z: -4.2,
  radius: 2.9,
  color: 0x10b981,
  mapColor: '#059669',
};

export function isNearJunglePortal(x, z, islandUnlocked = false) {
  if (!islandUnlocked) return false;
  return Math.hypot(x - JUNGLE_PORTAL.x, z - JUNGLE_PORTAL.z) <= JUNGLE_PORTAL.radius;
}

// Fysisk portal til Bomberman 3D (opptil 8 spillere!) på Søralléen
export const BOMBER_PORTAL = {
  id: 'portal-bomber',
  kind: 'bomber',
  zoneId: 'village',
  name: 'Bomberman-portalen',
  shortName: 'Bomberman',
  icon: '💥',
  x: 44.5,
  z: 13.5,
  radius: 2.9,
  color: 0xf59e0b,
  mapColor: '#d97706',
};

export function isNearBomberPortal(x, z, cabinLevel = 1) {
  if (!isZoneUnlocked(BOMBER_PORTAL.zoneId, cabinLevel)) return false;
  return Math.hypot(x - BOMBER_PORTAL.x, z - BOMBER_PORTAL.z) <= BOMBER_PORTAL.radius;
}

export function getPortalByDistrict(districtId) {
  return LOOT_PORTALS.find((p) => p.districtId === districtId) || LOOT_PORTALS[0];
}

// Hjelpefunksjon som sjekker at et punkt (NPC/portal/bod) ikke blir gjemt bak et hus
// sett fra kameraet i sør (+z som ser nordover mot -z).
export function isHiddenBehindBuilding(x, z) {
  for (const house of VILLAGE_HOUSES) {
    const padX = house.size === 'large' ? 2.6 : 2.1;
    const isBehind = z < house.z && house.z - z < 5.5 && Math.abs(x - house.x) < padX;
    if (isBehind) return true;
  }
  if (z < TOWN_HALL.z && TOWN_HALL.z - z < 6.0 && Math.abs(x - TOWN_HALL.x) < 4.5) {
    return true;
  }
  return false;
}

export function isNearCasino(x, z) {
  return Math.hypot(x - CASINO_SPOT.x, z - CASINO_SPOT.z) <= CASINO_SPOT.radius;
}

// Spillhallen rett øst for Rådhusgata (overfor Kasinoet — aldri gjemt bak et hus!)
export const ARCADE_SPOT = {
  id: 'town-arcade',
  name: 'Spillhallen',
  x: 32.8,
  z: -7.2,
  radius: 3.1,
};

export function isNearArcade(x, z) {
  return Math.hypot(x - ARCADE_SPOT.x, z - ARCADE_SPOT.z) <= ARCADE_SPOT.radius;
}

// Byparken i østre del av byen (dam og parkområde)
export const PARK_POND = {
  x: 52.0,
  z: 7.8,
  radius: 3.2,
};

export const FISHING_SPOT = {
  id: 'park-fishing',
  name: 'Fiskeplass',
  x: 47.9,
  z: 7.8,
  radius: 2.8,
};

export function isNearFishing(x, z) {
  return Math.hypot(x - FISHING_SPOT.x, z - FISHING_SPOT.z) <= FISHING_SPOT.radius;
}

export const TOWN_HALL = {
  x: 28.5,
  z: -18.0,
};

// Interaktiv sone foran inngangen til Rådhuset (spillerforslag & avstemning!)
export const TOWN_HALL_SPOT = {
  id: 'town-hall',
  name: 'Rådhuset',
  x: 28.5,
  z: -13.4,
  radius: 3.1,
};

export function isNearTownHall(x, z) {
  return Math.hypot(x - TOWN_HALL_SPOT.x, z - TOWN_HALL_SPOT.z) <= TOWN_HALL_SPOT.radius;
}

export const FOUNTAIN_POS = {
  x: 28.5,
  z: 2.0,
};

export function isInsideProperty(x, z) {
  return (
    x >= PLAYER_PROPERTY.minX &&
    x <= PLAYER_PROPERTY.maxX &&
    z >= PLAYER_PROPERTY.minZ &&
    z <= PLAYER_PROPERTY.maxZ
  );
}

export function isNearMarket(x, z) {
  return Math.hypot(x - MARKET_SPOT.x, z - MARKET_SPOT.z) <= MARKET_SPOT.radius;
}

export const ZONES = [
  {
    id: 'home',
    name: 'Hjemmeenga',
    description: 'Eiendommen din og startskogen',
    requiredCabinLevel: 1,
    bounds: { minX: -10.5, maxX: 10.5, minZ: -13.0, maxZ: 11.2 },
    mapColor: '#78be5d',
    accentColor: '#4c9441',
  },
  {
    id: 'village',
    name: 'Landsbyen',
    description: 'Ryddig by med torg, rådhus, kjøpesenter, byttehandler og park',
    requiredCabinLevel: 1,
    bounds: { minX: 10, maxX: 66, minZ: -22, maxZ: 24 },
    mapColor: '#88bf69',
    accentColor: '#b57b4a',
  },
  {
    id: 'forest',
    name: 'Krystallskogen',
    description: 'Bro over bekken, sopp og glødende krystaller',
    requiredCabinLevel: 3,
    bounds: { minX: -27, maxX: -10, minZ: -10, maxZ: 11 },
    mapColor: '#4e8f6b',
    accentColor: '#4fd1f5',
  },
  {
    id: 'island',
    name: 'Gulløya',
    description: 'Tropisk ferjeøy med palmer, store kister og Skatteøya!',
    requiredCabinLevel: 1, // Låses opp via spillernivå 8 + Ferje-pass (350 mynter)
    bounds: { minX: 78, maxX: 110, minZ: -12, maxZ: 12 },
    mapColor: '#f4d58d',
    accentColor: '#f59f00',
  },
];

// Veier, torg og fortau som gjør bykartet krystallklart
export const ROADS = [
  // Hovedgaten tvers gjennom hele verdenen (vest <-> øst)
  { x: 19.0, z: 2.0, width: 88, depth: 2.8, style: 'dirt' },
  // Hovedgaten i Landsbyen (brostein med tydelige fortauskanter)
  { x: 37.5, z: 2.0, width: 53.0, depth: 3.4, style: 'cobble' },
  // Nordalléen og Søralléen
  { x: 37.0, z: -10.5, width: 47.0, depth: 3.0, style: 'cobble' },
  { x: 37.0, z: 13.5, width: 47.0, depth: 3.0, style: 'cobble' },
  // Fire tverrgater som skaper tydelige kvartaler
  { x: 14.5, z: 1.5, width: 2.8, depth: 37.0, style: 'cobble' },
  { x: 28.5, z: 0.2, width: 3.4, depth: 36.0, style: 'cobble' },
  { x: 44.5, z: 1.5, width: 2.8, depth: 37.0, style: 'cobble' },
  { x: 59.5, z: 1.5, width: 2.8, depth: 37.0, style: 'cobble' },
  // Stort markedstorg rundt fontenen og Byttemarkedet
  { x: 28.5, z: 2.0, width: 13.0, depth: 11.4, style: 'cobble' },
  // Korsformede parkstier i Byparken
  { x: 52.0, z: 7.8, width: 12.6, depth: 1.8, style: 'stone' },
  { x: 52.0, z: 7.8, width: 1.8, depth: 10.6, style: 'stone' },
  // Sti fra hovedgaten opp til eiendommen din
  { x: 0, z: -0.6, width: 1.9, depth: 5.2, style: 'stone' },
  // Liten skogsti mot toppen av Krystallskogen
  { x: -20.5, z: -2.5, width: 2.2, depth: 9.5, style: 'dirt' },
];

// Tydelige skilt for bydeler og landemerker
export const TOWN_SIGNS = [
  { x: 28.5, y: 4.1, z: 8.6, text: 'Sentrum', color: '#2f7d4d' },
  { x: 28.5, y: 4.5, z: -14.8, text: 'Rådhuset', color: '#3b638f' },
  { x: 52.0, y: 3.3, z: 11.8, text: 'Byparken', color: '#3d8f51' },
  { x: 52.0, y: 3.6, z: -2.0, text: 'Østbyen', color: '#b86b21' },
];

// Varierte hus og bygårder i ryddige kvartaler (samme liste styrer 3D, kollisjon og kart)
export const VILLAGE_HOUSES = [
  // Vest-kvartal (romslig avstand til Sentrum og Kasino!)
  { x: 18.2, z: -15.6, wall: 0xf5e2c4, roof: 0xc8553d, rot: 0, size: 'large' },
  { x: 17.8, z: -4.2, wall: 0xf7efd2, roof: 0x5c8f59, rot: 0, size: 'normal' },
  { x: 18.8, z: 7.8, wall: 0xd8e8f2, roof: 0x3b638f, rot: Math.PI, size: 'normal' },
  { x: 19.6, z: 18.6, wall: 0xf2d9d0, roof: 0xb5594a, rot: Math.PI, size: 'large' },
  // Midt-kvartal (ryddig plass rundt Rådhusgata, Kjøpesenter & Spillhallen!)
  { x: 39.2, z: -15.6, wall: 0xd8e8f2, roof: 0x3b638f, rot: 0, size: 'large' },
  { x: 40.2, z: -4.2, wall: 0xf2d9d0, roof: 0xb5594a, rot: 0, size: 'large' },
  { x: 36.8, z: 7.8, wall: 0xf9e5b4, roof: 0xc46b3b, rot: Math.PI, size: 'normal' },
  { x: 36.8, z: 18.6, wall: 0xdbeedb, roof: 0x487a52, rot: Math.PI, size: 'large' },
  // Østbyen-kvartal (nord for Byparken)
  { x: 49.5, z: -15.6, wall: 0xf9e5b4, roof: 0xc46b3b, rot: 0, size: 'normal' },
  { x: 54.8, z: -15.6, wall: 0xe6dff5, roof: 0x5d4c85, rot: 0, size: 'large' },
  { x: 49.5, z: -4.2, wall: 0xdbeedb, roof: 0x487a52, rot: 0, size: 'large' },
  { x: 54.8, z: -4.2, wall: 0xf5e2c4, roof: 0xc8553d, rot: 0, size: 'normal' },
  // Sør for Byparken
  { x: 51.8, z: 18.6, wall: 0xf7efd2, roof: 0x5c8f59, rot: Math.PI, size: 'large' },
  // Ytterst i øst langs Østgata
  { x: 63.2, z: -15.0, wall: 0xf2d9d0, roof: 0xb5594a, rot: -Math.PI / 2, size: 'normal' },
  { x: 63.2, z: -4.2, wall: 0xd8e8f2, roof: 0x3b638f, rot: -Math.PI / 2, size: 'normal' },
  { x: 63.2, z: 7.8, wall: 0xf5e2c4, roof: 0xc8553d, rot: -Math.PI / 2, size: 'normal' },
  { x: 63.2, z: 18.6, wall: 0xf9e5b4, roof: 0x7c5333, rot: -Math.PI / 2, size: 'normal' },
];

// Porter som sperrer veien frem til boligen har nådd riktig nivå
export const GATES = [
  {
    id: 'gate-village',
    zoneId: 'village',
    x: 10,
    z: 2.0,
    requiredCabinLevel: 1,
    label: 'Landsbyen',
  },
  {
    id: 'gate-forest',
    zoneId: 'forest',
    x: -10,
    z: 2.0,
    requiredCabinLevel: 3,
    label: 'Krystallskogen (nivå 3)',
  },
];

// Steder der skjulte skattekister / overraskelser kan dukke opp
export const SURPRISE_SPOTS = [
  // Hjemmeenga (utenfor den nye store tomten!)
  { id: 'chest-home-1', zoneId: 'home', x: -7.2, z: -8.4, reward: { wood: 3, stone: 2, coins: 8 } },
  { id: 'chest-home-2', zoneId: 'home', x: 6.2, z: 6.8, reward: { wood: 2, stone: 3, coins: 8 } },
  // Landsbyen
  { id: 'chest-village-1', zoneId: 'village', x: 16.5, z: -18.5, reward: { wood: 4, stone: 4, coins: 15 } },
  { id: 'chest-village-2', zoneId: 'village', x: 35.8, z: 10.6, reward: { wood: 3, stone: 5, coins: 15 } },
  { id: 'chest-village-3', zoneId: 'village', x: 42.2, z: -19.0, reward: { wood: 5, stone: 5, coins: 20 } },
  { id: 'chest-village-4', zoneId: 'village', x: 56.5, z: 10.8, reward: { wood: 4, stone: 6, coins: 22 } },
  { id: 'chest-village-5', zoneId: 'village', x: 28.5, z: 19.6, reward: { wood: 6, stone: 4, coins: 18 } },
  { id: 'chest-village-6', zoneId: 'village', x: 62.6, z: -19.2, reward: { wood: 6, stone: 6, coins: 25 } },
  { id: 'chest-village-7', zoneId: 'village', x: 47.4, z: 10.8, reward: { wood: 5, stone: 5, coins: 20 } },
  // Krystallskogen
  { id: 'chest-forest-1', zoneId: 'forest', x: -23.5, z: -6.2, reward: { wood: 5, stone: 6, coins: 22 } },
  { id: 'chest-forest-2', zoneId: 'forest', x: -18.2, z: 7.2, reward: { wood: 4, stone: 7, coins: 22 } },
  // Gulløya (eksklusive storskatter!)
  { id: 'chest-island-1', zoneId: 'island', x: 88.5, z: -6.5, reward: { wood: 8, stone: 8, coins: 45 } },
  { id: 'chest-island-2', zoneId: 'island', x: 103.5, z: -5.2, reward: { wood: 8, stone: 8, coins: 50 } },
  { id: 'chest-island-3', zoneId: 'island', x: 93.0, z: 7.8, reward: { wood: 10, stone: 10, coins: 55 } },
];

export function getZoneById(zoneId) {
  return ZONES.find((zone) => zone.id === zoneId) || ZONES[0];
}

export function isZoneUnlocked(zoneId, cabinLevel) {
  const zone = getZoneById(zoneId);
  return cabinLevel >= zone.requiredCabinLevel;
}

export function getZoneAt(x, z) {
  for (const zone of ZONES) {
    const b = zone.bounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return zone;
    }
  }
  return ZONES[0];
}
