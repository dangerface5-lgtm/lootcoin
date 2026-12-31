// Lokal admin-logg for Administrator-panelet (Issue #6).
// Lagrer hvem som har spilt, navn, server, klokkeslett, nivå, mynter og nåværende aktivitet.
//
// VIKTIG OM IP-ADRESSER OG SIKKERHET:
// - En nettside på GitHub Pages kan ikke lese andre spilleres IP-adresser direkte.
// - For ekte global admin-oversikt + IP-logging må man bruke en sikker backend
//   (f.eks. Supabase Edge Function + auth-beskyttet admin-rolle) og følge GDPR/personvernregler.

const ADMIN_LOG_KEY = 'lootcoin_admin_log_v1';
const MAX_ENTRIES = 120;

function readLog() {
  try {
    const raw = window.localStorage.getItem(ADMIN_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLog(entries) {
  try {
    window.localStorage.setItem(ADMIN_LOG_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
  } catch {
    // Ignorer hvis lagring er full
  }
}

export function recordAdminPlayerSeen(entry) {
  if (!entry || !entry.playerId) return;
  const nowIso = new Date().toISOString();
  const list = readLog();
  const idx = list.findIndex((item) => item.playerId === entry.playerId);

  if (idx >= 0) {
    const prev = list[idx];
    list[idx] = {
      ...prev,
      displayName: entry.displayName || prev.displayName || 'Gjest',
      serverRoom: entry.serverRoom || prev.serverRoom || 'no-1',
      country: entry.country || prev.country || 'Ukjent',
      ageGroup: entry.ageGroup || prev.ageGroup || 'ukjent',
      locationLabel: entry.locationLabel || prev.locationLabel || '',
      level: entry.level ?? prev.level ?? 1,
      cabinLevel: entry.cabinLevel ?? prev.cabinLevel ?? 1,
      coins: entry.coins ?? prev.coins ?? 0,
      lastSeenAt: nowIso,
      ipNote: prev.ipNote || 'Krever server/backend (GDPR)',
    };
  } else {
    list.unshift({
      playerId: entry.playerId,
      displayName: entry.displayName || 'Gjest',
      serverRoom: entry.serverRoom || 'no-1',
      country: entry.country || 'Ukjent',
      ageGroup: entry.ageGroup || 'ukjent',
      locationLabel: entry.locationLabel || '',
      level: entry.level ?? 1,
      cabinLevel: entry.cabinLevel ?? 1,
      coins: entry.coins ?? 0,
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
      ipNote: 'Krever server/backend (GDPR)',
    });
  }

  list.sort((a, b) => String(b.lastSeenAt).localeCompare(String(a.lastSeenAt)));
  writeLog(list);
}

export function getAdminLog() {
  return readLog();
}

export function clearAdminLog() {
  writeLog([]);
}
