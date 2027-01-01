// Samlet chat-lag for spillet.
// Nå: viser meldingen lokalt som chatboble over din egen karakter.
// Senere: kobles direkte mot multiplayer-server (f.eks. Supabase Realtime eller WebSocket)
// uten å måtte endre resten av spillet.

import { censorText, sanitizeDisplayName } from './moderation.js';

const MAX_CHAT_LENGTH = 80;
const listeners = new Set();

export function subscribeToChat(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export async function sendChatMessage({
  playerId,
  displayName,
  text,
  zoneId,
  isOnProperty,
  inMinigame,
  scope = 'public',
  allowedIds = [],
}) {
  if (isOnProperty) {
    return {
      ok: false,
      reason: 'Du er på din egen tomt – gå ut i det offentlige rommet for å chatte.',
    };
  }

  if (inMinigame) {
    return {
      ok: false,
      reason: 'Chatten er bare åpen i byen og under looting.',
    };
  }

  const rawText = String(text || '').trim().slice(0, MAX_CHAT_LENGTH);
  if (!rawText) {
    return { ok: false, empty: true };
  }

  const filtered = censorText(rawText);

  const message = {
    id: `local-${Date.now()}`,
    playerId,
    displayName: sanitizeDisplayName(displayName, 'Gjest'),
    text: filtered.text,
    zoneId,
    scope: scope === 'friends' ? 'friends' : 'public',
    allowedIds: scope === 'friends' ? Array.from(new Set(allowedIds)) : [],
    sentAt: new Date().toISOString(),
  };

  for (const listener of listeners) {
    listener(message);
  }

  return {
    ok: true,
    message,
    censored: filtered.censored,
    privacyMasked: filtered.privacyMasked,
  };
}
