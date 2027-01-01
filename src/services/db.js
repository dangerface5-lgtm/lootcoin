// Samlet database- og skylagringslag (data access layer).
// Lagrer alltid lokalt i nettleseren (localStorage) for lynrask oppstart og offline-sikkerhet,
// og synkroniserer automatisk til Supabase (`player_saves`) når du er logget inn!

import { isSupabaseConfigured } from '../config/supabaseConfig.js';
import { getSupabaseClient } from './supabaseClient.js';

const STORAGE_KEY = 'min_lille_base_local_db_v1';
const CLOUD_TABLE = 'player_saves';
const CLOUD_PUSH_DEBOUNCE_MS = 1200;

let activeUser = null;
let cloudPushTimer = null;
let syncState = {
  signedIn: false,
  email: null,
  status: 'local', // 'local' | 'syncing' | 'synced' | 'setup_needed' | 'error'
  lastSyncedAt: null,
  message: 'Spiller som gjest (lagret lokalt i denne nettleseren).',
};
const syncListeners = new Set();
const authListeners = new Set();
let authInitialized = false;

function notifySync() {
  const snapshot = { ...syncState };
  for (const cb of syncListeners) {
    try {
      cb(snapshot);
    } catch {
      // Ignorer UI-feil i lytter
    }
  }
}

function setSyncState(patch) {
  syncState = { ...syncState, ...patch };
  notifySync();
}

export function getCloudSyncStatus() {
  return { ...syncState };
}

export function subscribeToSyncStatus(cb) {
  syncListeners.add(cb);
  cb({ ...syncState });
  return () => syncListeners.delete(cb);
}

export function subscribeToAuth(cb) {
  authListeners.add(cb);
  return () => authListeners.delete(cb);
}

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

function writeStore(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Hvis nettleseren blokkerer lagring, fortsetter spillet bare i minnet
  }
}

function isMissingTableError(error) {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('player_saves')
  );
}

function translateAuthError(error) {
  const msg = String(error?.message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'Feil e-post eller passord. Prøv igjen!';
  }
  if (msg.includes('email not confirmed')) {
    return 'E-posten er ikke bekreftet ennå. Sjekk innboksen din (eller skru av "Confirm email" i Supabase).';
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'Det finnes allerede en konto med denne e-posten. Prøv å logge inn!';
  }
  if (msg.includes('password should be at least')) {
    return 'Passordet må være minst 6 tegn.';
  }
  if (msg.includes('invalid format') || msg.includes('valid email')) {
    return 'Skriv inn en gyldig e-postadresse.';
  }
  return error?.message || 'Noe gikk galt med innloggingen.';
}

export async function initAuthSession() {
  if (authInitialized) return activeUser;
  authInitialized = true;

  if (!isSupabaseConfigured()) {
    setSyncState({
      signedIn: false,
      email: null,
      status: 'local',
      message: 'Supabase er ikke konfigurert – lagrer lokalt.',
    });
    return null;
  }

  try {
    const client = await getSupabaseClient();
    const { data, error } = await client.auth.getSession();
    if (!error && data?.session?.user) {
      activeUser = data.session.user;
      setSyncState({
        signedIn: true,
        email: activeUser.email,
        status: 'syncing',
        message: 'Logget inn – synkroniserer med skyen...',
      });
    } else {
      activeUser = null;
      setSyncState({
        signedIn: false,
        email: null,
        status: 'local',
        message: 'Spiller som gjest (lagret lokalt i denne nettleseren).',
      });
    }

    client.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user || null;
      const changed = (nextUser?.id || null) !== (activeUser?.id || null);
      activeUser = nextUser;
      setSyncState({
        signedIn: Boolean(activeUser),
        email: activeUser?.email || null,
        status: activeUser ? syncState.status : 'local',
        message: activeUser
          ? `Logget inn som ${activeUser.email}`
          : 'Spiller som gjest (lagret lokalt i denne nettleseren).',
      });
      if (changed) {
        for (const cb of authListeners) {
          try {
            cb(activeUser);
          } catch {
            // Ignorer lytterfeil
          }
        }
      }
    });
  } catch (err) {
    console.warn('Klarte ikke å hente Supabase-sesjon:', err);
  }

  return activeUser;
}

export function getAuthUser() {
  return activeUser;
}

export async function signUpWithEmail(email, password, displayName = '') {
  const cleanEmail = String(email || '').trim();
  const cleanPass = String(password || '');
  if (!cleanEmail || !cleanPass) {
    return { ok: false, error: 'Skriv inn både e-post og passord.' };
  }
  if (cleanPass.length < 6) {
    return { ok: false, error: 'Passordet må være minst 6 tegn.' };
  }

  try {
    const client = await getSupabaseClient();
    const isLocalHost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const redirectUrl = isLocalHost
      ? 'https://dangerface5-lgtm.github.io/lootcoin/'
      : `${window.location.origin}${window.location.pathname}`;
    const options = {
      emailRedirectTo: redirectUrl,
      ...(displayName ? { data: { display_name: displayName.slice(0, 16) } } : {}),
    };
    const { data, error } = await client.auth.signUp({
      email: cleanEmail,
      password: cleanPass,
      options,
    });
    if (error) {
      return { ok: false, error: translateAuthError(error) };
    }
    if (data?.session?.user) {
      activeUser = data.session.user;
      setSyncState({
        signedIn: true,
        email: activeUser.email,
        status: 'syncing',
        message: 'Konto opprettet! Lagrer fremgangen din i skyen...',
      });
      const pushRes = await pushCloudSaveNow();
      return { ok: true, user: activeUser, needsEmailConfirm: false, pushRes };
    }
    return {
      ok: true,
      user: data?.user || null,
      needsEmailConfirm: true,
      message: 'Konto opprettet! Sjekk e-posten din for bekreftelseslenke, og logg deretter inn.',
    };
  } catch (err) {
    return { ok: false, error: translateAuthError(err) };
  }
}

export async function signInWithEmail(email, password) {
  const cleanEmail = String(email || '').trim();
  const cleanPass = String(password || '');
  if (!cleanEmail || !cleanPass) {
    return { ok: false, error: 'Skriv inn både e-post og passord.' };
  }

  try {
    const client = await getSupabaseClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPass,
    });
    if (error) {
      return { ok: false, error: translateAuthError(error) };
    }
    activeUser = data?.user || null;
    setSyncState({
      signedIn: true,
      email: activeUser?.email || cleanEmail,
      status: 'syncing',
      message: 'Logget inn! Henter skylagring...',
    });
    return { ok: true, user: activeUser };
  } catch (err) {
    return { ok: false, error: translateAuthError(err) };
  }
}

export async function signOutUser() {
  if (cloudPushTimer) {
    clearTimeout(cloudPushTimer);
    cloudPushTimer = null;
  }
  try {
    const client = await getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
  } catch {
    // Ignorer utloggingsfeil
  }
  activeUser = null;
  setSyncState({
    signedIn: false,
    email: null,
    status: 'local',
    lastSyncedAt: null,
    message: 'Logget ut. Fremgangen er fortsatt trygt lagret lokalt.',
  });
  return { ok: true };
}

export async function pushCloudSaveNow() {
  if (!activeUser || !isSupabaseConfigured()) {
    return { ok: false, reason: 'not_signed_in' };
  }
  if (cloudPushTimer) {
    clearTimeout(cloudPushTimer);
    cloudPushTimer = null;
  }

  const store = readStore();
  if (!store.player) return { ok: false, reason: 'empty_store' };

  setSyncState({ status: 'syncing', message: 'Lagrer i skyen...' });

  try {
    const client = await getSupabaseClient();
    const cabinLevel = store.buildings?.[0]?.level ?? 1;
    const payload = {
      auth_user_id: activeUser.id,
      display_name: String(store.player.displayName || 'Spiller').slice(0, 24),
      level: Math.max(1, Number(store.player.level ?? 1)),
      xp: Math.max(0, Number(store.player.xp ?? 0)),
      coins: Math.max(0, Number(store.player.coins ?? 0)),
      cabin_level: Math.max(1, Number(cabinLevel)),
      save_data: store,
      updated_at: new Date().toISOString(),
    };

    const { error } = await client.from(CLOUD_TABLE).upsert(payload, { onConflict: 'auth_user_id' });
    if (error) {
      if (isMissingTableError(error)) {
        setSyncState({
          status: 'setup_needed',
          message: 'Logget inn! Kjør SQL-filen supabase_schema.sql i Supabase for å aktivere skylagring.',
        });
        return { ok: false, reason: 'setup_needed', error: error.message };
      }
      setSyncState({
        status: 'error',
        message: `Kunne ikke synkronisere: ${error.message}`,
      });
      return { ok: false, reason: 'error', error: error.message };
    }

    const nowIso = new Date().toISOString();
    setSyncState({
      status: 'synced',
      lastSyncedAt: nowIso,
      message: 'Synkronisert i skyen! Samme fremgang på PC og mobil.',
    });
    return { ok: true, syncedAt: nowIso };
  } catch (err) {
    setSyncState({
      status: 'error',
      message: `Kunne ikke synkronisere: ${err?.message || 'nettverksfeil'}`,
    });
    return { ok: false, reason: 'error', error: err?.message };
  }
}

function scheduleCloudPush() {
  if (!activeUser || !isSupabaseConfigured()) return;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => {
    cloudPushTimer = null;
    pushCloudSaveNow();
  }, CLOUD_PUSH_DEBOUNCE_MS);
}

export async function pullCloudSave(opts = {}) {
  const { protectHigherLocal = false } = opts;
  if (!activeUser || !isSupabaseConfigured()) {
    return { ok: false, reason: 'not_signed_in' };
  }

  setSyncState({ status: 'syncing', message: 'Henter lagring fra skyen...' });

  try {
    const client = await getSupabaseClient();
    const { data, error } = await client
      .from(CLOUD_TABLE)
      .select('save_data, updated_at')
      .eq('auth_user_id', activeUser.id)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        setSyncState({
          status: 'setup_needed',
          message: 'Logget inn! Kjør SQL-filen supabase_schema.sql i Supabase for å aktivere skylagring.',
        });
        return { ok: false, reason: 'setup_needed', error: error.message };
      }
      setSyncState({
        status: 'error',
        message: `Feil ved henting fra skyen: ${error.message}`,
      });
      return { ok: false, reason: 'error', error: error.message };
    }

    if (!data || !data.save_data || !data.save_data.player) {
      // Ny konto uten skylagring ennå: last opp gjestefremgangen med én gang!
      const pushRes = await pushCloudSaveNow();
      return { ok: pushRes.ok, uploadedGuest: true, reason: pushRes.reason };
    }

    // Beskytt høyere lokal fremgang ved innlogging så du aldri mister nivå!
    if (protectHigherLocal) {
      const localStore = readStore();
      const localLvl = Number(localStore.player?.level ?? 1);
      const localCoins = Number(localStore.player?.coins ?? 0);
      const remoteLvl = Number(data.save_data.player?.level ?? 1);
      const remoteCoins = Number(data.save_data.player?.coins ?? 0);
      const localIsAhead =
        localStore.player &&
        (localLvl > remoteLvl || (localLvl === remoteLvl && localCoins > remoteCoins));
      if (localIsAhead) {
        const pushRes = await pushCloudSaveNow();
        return { ok: pushRes.ok, keptHigherLocal: true, localLvl, remoteLvl, reason: pushRes.reason };
      }
    }

    const remoteStore = {
      player: data.save_data.player || null,
      inventory: data.save_data.inventory || {},
      buildings: Array.isArray(data.save_data.buildings) ? data.save_data.buildings : [],
      minigameScores: Array.isArray(data.save_data.minigameScores) ? data.save_data.minigameScores : [],
      entitlements: Array.isArray(data.save_data.entitlements) ? data.save_data.entitlements : [],
    };
    writeStore(remoteStore);

    setSyncState({
      status: 'synced',
      lastSyncedAt: data.updated_at || new Date().toISOString(),
      message: 'Synkronisert i skyen! Hentet lagringen din.',
    });
    return { ok: true, restored: true, updatedAt: data.updated_at };
  } catch (err) {
    setSyncState({
      status: 'error',
      message: `Feil ved henting fra skyen: ${err?.message || 'nettverksfeil'}`,
    });
    return { ok: false, reason: 'error', error: err?.message };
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
  scheduleCloudPush();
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
  scheduleCloudPush();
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
  scheduleCloudPush();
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
  scheduleCloudPush();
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
    scheduleCloudPush();
  }

  return store.entitlements;
}
