// Samlet database-lag (data access layer).
// Alle kall for lagring og henting går gjennom denne filen.
//
// Nå: lagrer midlertidig lokalt i nettleseren (localStorage).
// Senere: vi bytter bare innholdet her til Supabase (eller MySQL via et API),
// uten å måtte endre resten av spillet.

const STORAGE_KEY = 'min_lille_base_local_db_v1';

// Henter hele det lokale lageret (eller lager et tomt hvis ingenting er lagret ennå)
function readStore() {
  const empty = {
    player: null,
    inventory: {},
    buildings: [],
    minigameScores: [],
    entitlements: [],
  };

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    return { ...empty, ...JSON.parse(raw) };
  } catch {
    return empty;
  }
}

// Lagrer hele det lokale lageret tilbake i nettleseren
function writeStore(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Hvis nettleseren blokkerer lagring, fortsetter spillet bare i minnet
  }
}

// --- Players ---
export async function getPlayer() {
  return readStore().player;
}

export async function savePlayer(player) {
  const store = readStore();
  store.player = player;
  writeStore(store);
  return player;
}

// --- Inventory ---
export async function getInventory() {
  return readStore().inventory;
}

export async function upsertInventoryItem(itemKey, quantity) {
  const store = readStore();
  store.inventory[itemKey] = Math.max(0, quantity);
  writeStore(store);
  return store.inventory;
}

// --- Buildings ---
export async function getBuildings() {
  return readStore().buildings;
}

export async function saveBuilding(building) {
  const store = readStore();
  const index = store.buildings.findIndex((b) => b.id === building.id);

  if (index >= 0) {
    store.buildings[index] = building;
  } else {
    store.buildings.push(building);
  }

  writeStore(store);
  return building;
}

// --- Minigame scores ---
export async function recordMinigameScore(minigameKey, score, durationMs = null) {
  const store = readStore();
  const entry = {
    minigameKey,
    score,
    durationMs,
    playedAt: new Date().toISOString(),
  };

  store.minigameScores.push(entry);
  writeStore(store);
  return entry;
}

export async function getLeaderboard(minigameKey, limit = 10) {
  const store = readStore();
  return store.minigameScores
    .filter((entry) => entry.minigameKey === minigameKey)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// --- Entitlements ---
export async function getEntitlements() {
  return readStore().entitlements;
}

export async function grantEntitlement(entitlementKey, source = 'manual') {
  const store = readStore();
  const exists = store.entitlements.some((item) => item.entitlementKey === entitlementKey);

  if (!exists) {
    store.entitlements.push({
      entitlementKey,
      source,
      isActive: true,
      grantedAt: new Date().toISOString(),
    });
    writeStore(store);
  }

  return store.entitlements;
}
