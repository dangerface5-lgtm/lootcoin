// Samlet multiplayer-tjeneste for LootCoin (posisjon, utseende, server-rom og live chat).
// - Når Supabase URL + publishable/anon key er fylt ut i src/config/supabaseConfig.js:
//   bruker den ekte global sanntid (Supabase Realtime Broadcast + Presence) på PC og mobil!
// - Fallback: BroadcastChannel mellom faner i samme nettleser hvis Supabase ikke er konfigurert.

import { SUPABASE_CONFIG, isSupabaseConfigured } from '../config/supabaseConfig.js';

export const SERVER_REGIONS = [
  { id: 'no-1', label: '🇳🇴 Norge' },
  { id: 'eu-1', label: '🇪🇺 Europe' },
  { id: 'global-1', label: '🌍 Global' },
];

const STALE_PLAYER_MS = 9500;
const HEARTBEAT_MS = 1200;

let localPlayerId = null;
let currentRoom = 'no-1';
let mode = 'local'; // 'supabase' | 'local'
let connectionState = 'connecting'; // 'connecting' | 'connected' | 'error'
let connectionDetail = '';
let channel = null;
let channelSubscribed = false;
let hasTrackedPresence = false;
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

function notifyStatus(extra = {}) {
  if (listeners.onStatusChange) {
    listeners.onStatusChange({
      mode,
      room: currentRoom,
      connected: connectionState === 'connected',
      connectionState,
      detail: connectionDetail,
      onlineCount: remotePlayers.size + 1,
      ...extra,
    });
  }
}

function upsertRemote(playerData) {
  if (!playerData || !playerData.playerId || playerData.playerId === localPlayerId) return;
  remotePlayers.set(playerData.playerId, {
    ...playerData,
    lastSeen: Date.now(),
  });
  notifyPlayers();
  notifyStatus();
}

function removeRemote(playerId) {
  if (remotePlayers.delete(playerId)) {
    notifyPlayers();
    notifyStatus();
  }
}

function startCleanupLoop() {
  if (cleanupTimer) clearInterval(cleanupTimer);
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
      notifyStatus();
    }
  }, 2000);
}

function sendCurrentPresenceNow() {
  if (!lastPresencePayload) return;
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'presence',
      playerId: localPlayerId,
      payload: lastPresencePayload,
    });
  } else if (mode === 'supabase' && channel && channelSubscribed) {
    channel.send({
      type: 'broadcast',
      event: 'move',
      payload: lastPresencePayload,
    });
    if (!hasTrackedPresence) {
      hasTrackedPresence = true;
      channel.track(lastPresencePayload).catch(() => {
        hasTrackedPresence = false;
      });
    }
  }
}

function teardown() {
  channelSubscribed = false;
  hasTrackedPresence = false;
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
      channel.send({ type: 'broadcast', event: 'leave', payload: { playerId: localPlayerId } });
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
    connectionState = 'error';
    connectionDetail = 'Nettleseren støtter ikke lokal synk.';
    notifyStatus();
    return;
  }

  broadcastChannel = new BroadcastChannel(`lootcoin_mp_${roomId}`);
  broadcastChannel.onmessage = (event) => {
    const data = event.data;
    if (!data || data.playerId === localPlayerId) return;

    if (data.type === 'presence') {
      upsertRemote(data.payload);
    } else if (data.type === 'hello') {
      sendCurrentPresenceNow();
    } else if (data.type === 'leave') {
      removeRemote(data.playerId);
    } else if (data.type === 'chat' && listeners.onChatMessage) {
      listeners.onChatMessage(data.message);
    }
  };

  connectionState = 'connected';
  connectionDetail = '';
  broadcastChannel.postMessage({ type: 'hello', playerId: localPlayerId });
  sendCurrentPresenceNow();

  heartbeatTimer = setInterval(() => {
    sendCurrentPresenceNow();
  }, HEARTBEAT_MS);

  startCleanupLoop();
  notifyStatus();
}

async function startSupabaseChannel(roomId) {
  mode = 'supabase';
  connectionState = 'connecting';
  connectionDetail = 'Kobler til Supabase...';
  notifyStatus();

  try {
    const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    if (!supabaseClient) {
      supabaseClient = mod.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
        realtime: { params: { eventsPerSecond: 15 } },
      });
    }

    channel = supabaseClient.channel(`lootcoin:${roomId}`, {
      config: {
        broadcast: { self: false, ack: false },
        presence: { key: localPlayerId },
      },
    });

    channel.on('broadcast', { event: 'move' }, ({ payload }) => {
      if (payload) upsertRemote(payload);
    });

    channel.on('broadcast', { event: 'hello' }, ({ payload }) => {
      if (!payload || payload.playerId === localPlayerId) return;
      sendCurrentPresenceNow();
    });

    channel.on('broadcast', { event: 'leave' }, ({ payload }) => {
      if (payload && payload.playerId) removeRemote(payload.playerId);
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
      for (const [key, list] of Object.entries(state)) {
        if (key === localPlayerId) continue;
        const latest = Array.isArray(list) ? list[list.length - 1] : null;
        if (latest) upsertRemote(latest);
      }
      // Merk: vi sletter IKKE spillere her som nettopp sendte en broadcast-melding!
      // Stale spillere ryddes trygt ut av cleanupTimer etter 9,5 sek uten livstegn.
    });

    channel.subscribe(async (status, err) => {
      if (status === 'SUBSCRIBED') {
        channelSubscribed = true;
        connectionState = 'connected';
        connectionDetail = '';
        notifyStatus();

        // Be alle som allerede er online om å svare med posisjonen sin med én gang!
        channel.send({
          type: 'broadcast',
          event: 'hello',
          payload: { playerId: localPlayerId },
        });
        sendCurrentPresenceNow();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        channelSubscribed = false;
        connectionState = 'error';
        connectionDetail = err?.message || status;
        console.warn('Supabase Realtime-status:', status, err);
        notifyStatus();
      } else if (status === 'CLOSED') {
        channelSubscribed = false;
        notifyStatus();
      }
    });

    heartbeatTimer = setInterval(() => {
      sendCurrentPresenceNow();
    }, HEARTBEAT_MS);

    startCleanupLoop();
  } catch (err) {
    console.warn('Supabase Realtime utilgjengelig, faller tilbake til lokal modus:', err);
    connectionState = 'error';
    connectionDetail = err?.message || 'Kunne ikke koble til Supabase';
    notifyStatus();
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

  sendCurrentPresenceNow();
}

export function broadcastChatMessage(message) {
  if (!message || !localPlayerId) return;
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'chat',
      playerId: localPlayerId,
      message,
    });
  } else if (mode === 'supabase' && channel && channelSubscribed) {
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
    connectionState,
    detail: connectionDetail,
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
