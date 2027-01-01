// Samlet chat-lag for spillet.
// Nå: viser meldingen lokalt som chatboble over din egen karakter.
// Senere: kobles direkte mot multiplayer-server (f.eks. Supabase Realtime eller WebSocket)
// uten å måtte endre resten av spillet.

import { censorText, sanitizeDisplayName } from './moderation.js';

const MAX_CHAT_LENGTH = 80;
const CHAT_COOLDOWN_MS = 1800; // Anti-spam: maks 1 melding hvert 1,8 sek
const lastSentByPlayer = new Map();
const lastTextByPlayer = new Map();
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
  plotHostId = null,
  allowedIds = [],
}) {
  if (inMinigame) {
    return {
      ok: false,
      reason: 'Chatten er bare åpen i byen, på tomten og under looting.',
    };
  }

  const rawText = String(text || '').trim().slice(0, MAX_CHAT_LENGTH);
  if (!rawText) {
    return { ok: false, empty: true };
  }

  // Enkel anti-spam / anti-bot rate limit i chatten
  const pid = String(playerId || 'anon');
  const now = Date.now();
  const lastAt = lastSentByPlayer.get(pid) || 0;
  if (now - lastAt < CHAT_COOLDOWN_MS) {
    return {
      ok: false,
      reason: 'Vent et lite øyeblikk før du sender en ny melding.',
    };
  }
  const normalized = rawText.toLowerCase();
  if (lastTextByPlayer.get(pid) === normalized && now - lastAt < 12000) {
    return {
      ok: false,
      reason: 'Du sendte nettopp akkurat den samme meldingen.',
    };
  }
  lastSentByPlayer.set(pid, now);
  lastTextByPlayer.set(pid, normalized);

  const filtered = censorText(rawText);
  const cleanScope = scope === 'plot' ? 'plot' : scope === 'friends' ? 'friends' : 'public';

  const message = {
    id: `local-${Date.now()}`,
    playerId,
    displayName: sanitizeDisplayName(displayName, 'Gjest'),
    text: filtered.text,
    zoneId,
    isOnProperty: Boolean(isOnProperty),
    scope: cleanScope,
    plotHostId: cleanScope === 'plot' ? (plotHostId || null) : null,
    allowedIds: cleanScope === 'friends' ? Array.from(new Set(allowedIds)) : [],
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
