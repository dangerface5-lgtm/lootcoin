// Samlet multiplayer-tjeneste for LootCoin (posisjon, utseende, server-rom og live chat).
// - Når Supabase URL + anon key er fylt ut i src/config/supabaseConfig.js:
//   bruker den ekte global sanntid (Supabase Realtime Presence + Broadcast) på PC og mobil!
// - Mens feltene er tomme:
//   bruker den BroadcastChannel mellom faner i samme nettleser (0 oppsett, gratis lokal test!).

import { SUPABASE_CONFIG, isSupabaseConfigured } from '../config/supabaseConfig.js';

export const SERVER_REGIONS = [
  { id: 'no-1', label: '🇳🇴 Norge' },
  { id: 'eu-1', label: '🇪🇺 Europe' },
  { id: 'global-1', label: '🌍 Global' },
];

const STALE_PLAYER_MS = 9000;
const HEARTBEAT_MS = 1800;

let localPlayerId = null;
let currentRoom = 'no-1';
let mode = 'local'; // 'supabase' | 'local'
let channel = null;
let supabaseClient = null;
let broadcastChannel = null;
let heartbeatTimer = null;
let cleanupTimer = null;
let lastPresencePayload = null;
let lastBroadcastAt = 0;

const remotePlayers = new Map();
let listeners = {
  onPlayersChange: null,
  onChatMessage: null,
  onStatusChange: null,
};

function notifyPlayers() {
  if (listeners.onPlayersChange) {
    listeners.onPlayersChange(Array.from(remotePlayers.values()));
  }
}

function notifyStatus(status) {
  if (listeners.onStatusChange) {
    listeners.onStatusChange({ mode, room: currentRoom, onlineCount: remotePlayers.size + 1, ...status });
  }
}

function upsertRemote(playerData) {
  if (!playerData || !playerData.playerId || playerData.playerId === localPlayerId) return;
  remotePlayers.set(playerData.playerId, {
    ...playerData,
    lastSeen: Date.now(),
  });
  notifyPlayers();
  notifyStatus({});
}

function removeRemote(playerId) {
  if (remotePlayers.delete(playerId)) {
    notifyPlayers();
    notifyStatus({});
  }
}

function teardown() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: 'leave', playerId: localPlayerId });
      broadcastChannel.close();
    } catch {
      // Ignorer ved lukking
    }
    broadcastChannel = null;
  }
  if (channel && supabaseClient) {
    try {
      supabaseClient.removeChannel(channel);
    } catch {
      // Ignorer ved lukking
    }
    channel = null;
  }
  remotePlayers.clear();
  notifyPlayers();
}

function startLocalChannel(roomId) {
  mode = 'local';
  if (typeof BroadcastChannel === 'undefined') {
    notifyStatus({ connected: false });
    return;
  }

  broadcastChannel = new BroadcastChannel(`lootcoin_mp_${roomId}`);
  broadcastChannel.onmessage = (event) => {
    const data = event.data;
    if (!data || data.playerId === localPlayerId) return;

    if (data.type === 'presence') {
      upsertRemote(data.payload);
    } else if (data.type === 'leave') {
      removeRemote(data.playerId);
    } else if (data.type === 'chat' && listeners.onChatMessage) {
      listeners.onChatMessage(data.message);
    }
  };

  if (lastPresencePayload) {
    broadcastChannel.postMessage({
      type: 'presence',
      playerId: localPlayerId,
      payload: lastPresencePayload,
    });
  }

  heartbeatTimer = setInterval(() => {
    if (broadcastChannel && lastPresencePayload) {
      broadcastChannel.postMessage({
        type: 'presence',
        playerId: localPlayerId,
        payload: lastPresencePayload,
      });
    }
  }, HEARTBEAT_MS);

  cleanupTimer = setInterval(() => {
    const now = Date.now();
    let changed = false;
    for (const [id, p] of remotePlayers.entries()) {
      if (now - p.lastSeen > STALE_PLAYER_MS) {
        remotePlayers.delete(id);
        changed = true;
      }
    }
    if (changed) {
      notifyPlayers();
      notifyStatus({});
    }
  }, 2500);

  notifyStatus({ connected: true });
}

async function startSupabaseChannel(roomId) {
  try {
    const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    if (!supabaseClient) {
      supabaseClient = mod.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
        realtime: { params: { eventsPerSecond: 10 } },
      });
    }

    mode = 'supabase';
    channel = supabaseClient.channel(`lootcoin:${roomId}`, {
      config: {
        broadcast: { self: false },
        presence: { key: localPlayerId },
      },
    });

    channel.on('broadcast', { event: 'move' }, ({ payload }) => {
      if (payload) upsertRemote(payload);
    });

    channel.on('broadcast', { event: 'chat' }, ({ payload }) => {
      if (payload && payload.playerId !== localPlayerId && listeners.onChatMessage) {
        listeners.onChatMessage(payload);
      }
    });

    channel.on('presence', { event: 'leave' }, ({ key }) => {
      if (key) removeRemote(key);
    });

    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      const aliveIds = new Set();
      for (const [key, list] of Object.entries(state)) {
        if (key === localPlayerId) continue;
        aliveIds.add(key);
        const latest = Array.isArray(list) ? list[list.length - 1] : null;
        if (latest) upsertRemote(latest);
      }
      for (const existingId of Array.from(remotePlayers.keys())) {
        if (!aliveIds.has(existingId)) removeRemote(existingId);
      }
    });

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        notifyStatus({ connected: true });
        if (lastPresencePayload) {
          await channel.track(lastPresencePayload);
        }
      }
    });

    heartbeatTimer = setInterval(() => {
      if (channel && lastPresencePayload) {
        channel.send({ type: 'broadcast', event: 'move', payload: lastPresencePayload });
      }
    }, HEARTBEAT_MS);
  } catch (err) {
    console.warn('Supabase Realtime utilgjengelig, faller tilbake til lokal modus:', err);
    startLocalChannel(roomId);
  }
}

export async function connectMultiplayer({
  playerId,
  serverRoom = 'no-1',
  onPlayersChange,
  onChatMessage,
  onStatusChange,
}) {
  teardown();
  localPlayerId = playerId;
  currentRoom = SERVER_REGIONS.some((r) => r.id === serverRoom) ? serverRoom : 'no-1';
  listeners = { onPlayersChange, onChatMessage, onStatusChange };

  if (isSupabaseConfigured()) {
    await startSupabaseChannel(currentRoom);
  } else {
    startLocalChannel(currentRoom);
  }
}

export function updateLocalPresence(payload) {
  if (!localPlayerId) return;
  lastPresencePayload = {
    ...payload,
    playerId: localPlayerId,
    updatedAt: Date.now(),
  };

  const now = Date.now();
  if (now - lastBroadcastAt < 110) return; // Maks ~9 oppdateringer/sek for silkemyk ytelse
  lastBroadcastAt = now;

  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'presence',
      playerId: localPlayerId,
      payload: lastPresencePayload,
    });
  } else if (mode === 'supabase' && channel) {
    channel.send({
      type: 'broadcast',
      event: 'move',
      payload: lastPresencePayload,
    });
  }
}

export function broadcastChatMessage(message) {
  if (!message || !localPlayerId) return;
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'chat',
      playerId: localPlayerId,
      message,
    });
  } else if (mode === 'supabase' && channel) {
    channel.send({
      type: 'broadcast',
      event: 'chat',
      payload: message,
    });
  }
}

export function getMultiplayerInfo() {
  return {
    mode,
    room: currentRoom,
    onlineCount: remotePlayers.size + 1,
  };
}

export function disconnectMultiplayer() {
  teardown();
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    teardown();
  });
}
