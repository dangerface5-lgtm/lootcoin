// Samlet multiplayer-tjeneste for LootCoin (posisjon, utseende, server-rom og live chat).
// Optimalisert for jevn ytelse med mange spillere:
// - Sender bare posisjonspakker når du faktisk flytter deg/endrer utseende (rolig keepalive når stille).
// - Sender bare status-oppdatering til UI når antall spillere eller tilkoblingsstatus endres.

import { SUPABASE_CONFIG, isSupabaseConfigured } from '../config/supabaseConfig.js';

export const SERVER_REGIONS = [
  { id: 'no-1', label: '🇳🇴 Norge' },
  { id: 'eu-1', label: '🇪🇺 Europe' },
  { id: 'global-1', label: '🌍 Global' },
];

const STALE_PLAYER_MS = 12000;
const HEARTBEAT_MS = 3500;
const MOVE_INTERVAL_MS = 125;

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
let lastSentSnapshot = null;
let lastBroadcastAt = 0;
let lastNotifyPlayersAt = 0;
let pendingPlayersNotify = null;

const remotePlayers = new Map();
let listeners = {
  onPlayersChange: null,
  onChatMessage: null,
  onPlotInvite: null,
  onCannonEvent: null,
  onKartEvent: null,
  onEscapeEvent: null,
  onJungleEvent: null,
  onBomberEvent: null,
  onProposalEvent: null,
  onFriendEvent: null,
  onStatusChange: null,
};

function notifyPlayers(immediate = false) {
  if (!listeners.onPlayersChange) return;
  if (immediate) {
    if (pendingPlayersNotify) {
      clearTimeout(pendingPlayersNotify);
      pendingPlayersNotify = null;
    }
    lastNotifyPlayersAt = Date.now();
    listeners.onPlayersChange(Array.from(remotePlayers.values()));
    return;
  }

  const elapsed = Date.now() - lastNotifyPlayersAt;
  if (elapsed >= 60) {
    lastNotifyPlayersAt = Date.now();
    listeners.onPlayersChange(Array.from(remotePlayers.values()));
  } else if (!pendingPlayersNotify) {
    pendingPlayersNotify = setTimeout(() => {
      pendingPlayersNotify = null;
      lastNotifyPlayersAt = Date.now();
      listeners.onPlayersChange(Array.from(remotePlayers.values()));
    }, 60 - elapsed);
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
  const isNew = !remotePlayers.has(playerData.playerId);
  remotePlayers.set(playerData.playerId, {
    ...playerData,
    lastSeen: Date.now(),
  });
  notifyPlayers(isNew);
  if (isNew) {
    notifyStatus();
  }
}

function removeRemote(playerId) {
  if (remotePlayers.delete(playerId)) {
    notifyPlayers(true);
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
      notifyPlayers(true);
      notifyStatus();
    }
  }, 3000);
}

function sendCurrentPresenceNow() {
  if (!lastPresencePayload) return;
  lastBroadcastAt = Date.now();
  lastSentSnapshot = lastPresencePayload;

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

function hasMeaningfulChange(prev, next) {
  if (!prev) return true;
  if (Math.abs((next.x || 0) - (prev.x || 0)) > 0.08) return true;
  if (Math.abs((next.z || 0) - (prev.z || 0)) > 0.08) return true;
  if (Math.abs((next.rotY || 0) - (prev.rotY || 0)) > 0.14) return true;
  if (next.isOnProperty !== prev.isOnProperty) return true;
  if (next.plotHostId !== prev.plotHostId) return true;
  if (next.inMinigame !== prev.inMinigame) return true;
  if (next.realm !== prev.realm) return true;
  if (next.districtId !== prev.districtId) return true;
  if (next.zoneId !== prev.zoneId) return true;
  if (next.displayName !== prev.displayName) return true;
  if (Boolean(next.isRegistered) !== Boolean(prev.isRegistered)) return true;
  if (next.appearanceKey !== prev.appearanceKey) return true;
  return false;
}

function teardown() {
  channelSubscribed = false;
  hasTrackedPresence = false;
  lastSentSnapshot = null;
  if (pendingPlayersNotify) {
    clearTimeout(pendingPlayersNotify);
    pendingPlayersNotify = null;
  }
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
  notifyPlayers(true);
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
    } else if (data.type === 'plot_invite' && listeners.onPlotInvite) {
      const inv = data.invite;
      if (inv && (!inv.targetPlayerId || inv.targetPlayerId === localPlayerId)) {
        listeners.onPlotInvite(inv);
      }
    } else if (data.type === 'cannon' && listeners.onCannonEvent) {
      const ev = data.eventPayload;
      if (ev && (!ev.targetPlayerId || ev.targetPlayerId === localPlayerId)) {
        listeners.onCannonEvent(ev);
      }
    } else if (data.type === 'kart' && listeners.onKartEvent) {
      const ev = data.eventPayload;
      if (ev && (!ev.targetPlayerId || ev.targetPlayerId === localPlayerId)) {
        listeners.onKartEvent(ev);
      }
    } else if (data.type === 'escape' && listeners.onEscapeEvent) {
      const ev = data.eventPayload;
      if (ev && (!ev.targetPlayerId || ev.targetPlayerId === localPlayerId)) {
        listeners.onEscapeEvent(ev);
      }
    } else if (data.type === 'jungle' && listeners.onJungleEvent) {
      const ev = data.eventPayload;
      if (ev && (!ev.targetPlayerId || ev.targetPlayerId === localPlayerId)) {
        listeners.onJungleEvent(ev);
      }
    } else if (data.type === 'bomber' && listeners.onBomberEvent) {
      const ev = data.eventPayload;
      if (ev && (!ev.targetPlayerId || ev.targetPlayerId === localPlayerId)) {
        listeners.onBomberEvent(ev);
      }
    } else if (data.type === 'proposal' && listeners.onProposalEvent) {
      if (data.proposal) listeners.onProposalEvent(data.proposal);
    } else if (data.type === 'friend' && listeners.onFriendEvent) {
      const ev = data.eventPayload;
      if (ev && (!ev.targetPlayerId || ev.targetPlayerId === localPlayerId)) {
        listeners.onFriendEvent(ev);
      }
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
        realtime: { params: { eventsPerSecond: 10 } },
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

    channel.on('broadcast', { event: 'plot_invite' }, ({ payload }) => {
      if (!payload || payload.fromPlayerId === localPlayerId) return;
      if (payload.targetPlayerId && payload.targetPlayerId !== localPlayerId) return;
      if (listeners.onPlotInvite) listeners.onPlotInvite(payload);
    });

    channel.on('broadcast', { event: 'cannon' }, ({ payload }) => {
      if (!payload || payload.fromPlayerId === localPlayerId) return;
      if (payload.targetPlayerId && payload.targetPlayerId !== localPlayerId) return;
      if (listeners.onCannonEvent) listeners.onCannonEvent(payload);
    });

    channel.on('broadcast', { event: 'kart' }, ({ payload }) => {
      if (!payload || payload.fromPlayerId === localPlayerId) return;
      if (payload.targetPlayerId && payload.targetPlayerId !== localPlayerId) return;
      if (listeners.onKartEvent) listeners.onKartEvent(payload);
    });

    channel.on('broadcast', { event: 'escape' }, ({ payload }) => {
      if (!payload || payload.fromPlayerId === localPlayerId) return;
      if (payload.targetPlayerId && payload.targetPlayerId !== localPlayerId) return;
      if (listeners.onEscapeEvent) listeners.onEscapeEvent(payload);
    });

    channel.on('broadcast', { event: 'jungle' }, ({ payload }) => {
      if (!payload || payload.fromPlayerId === localPlayerId) return;
      if (payload.targetPlayerId && payload.targetPlayerId !== localPlayerId) return;
      if (listeners.onJungleEvent) listeners.onJungleEvent(payload);
    });

    channel.on('broadcast', { event: 'bomber' }, ({ payload }) => {
      if (!payload || payload.fromPlayerId === localPlayerId) return;
      if (payload.targetPlayerId && payload.targetPlayerId !== localPlayerId) return;
      if (listeners.onBomberEvent) listeners.onBomberEvent(payload);
    });

    channel.on('broadcast', { event: 'proposal' }, ({ payload }) => {
      if (!payload || payload.fromPlayerId === localPlayerId) return;
      if (payload.proposal && listeners.onProposalEvent) listeners.onProposalEvent(payload.proposal);
    });

    channel.on('broadcast', { event: 'friend' }, ({ payload }) => {
      if (!payload || payload.fromPlayerId === localPlayerId) return;
      if (payload.targetPlayerId && payload.targetPlayerId !== localPlayerId) return;
      if (listeners.onFriendEvent) listeners.onFriendEvent(payload);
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
    });

    channel.subscribe(async (status, err) => {
      if (status === 'SUBSCRIBED') {
        channelSubscribed = true;
        connectionState = 'connected';
        connectionDetail = '';
        notifyStatus();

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
  onPlotInvite,
  onCannonEvent,
  onKartEvent,
  onEscapeEvent,
  onJungleEvent,
  onBomberEvent,
  onProposalEvent,
  onFriendEvent,
  onStatusChange,
}) {
  teardown();
  localPlayerId = playerId;
  currentRoom = SERVER_REGIONS.some((r) => r.id === serverRoom) ? serverRoom : 'no-1';
  listeners = { onPlayersChange, onChatMessage, onPlotInvite, onCannonEvent, onKartEvent, onEscapeEvent, onJungleEvent, onBomberEvent, onProposalEvent, onFriendEvent, onStatusChange };

  if (isSupabaseConfigured()) {
    await startSupabaseChannel(currentRoom);
  } else {
    startLocalChannel(currentRoom);
  }
}

export function updateLocalPresence(payload) {
  if (!localPlayerId) return;
  const a = payload.appearance || {};
  const e = payload.equipped || {};
  const appearanceKey = `${a.skinTone || ''}|${a.gender || ''}|${a.outfit || ''}|${a.clothingColor || ''}|${a.hat || ''}|${a.hatColor || ''}|${e.feet || ''}|${e.face || ''}|${e.neck || ''}`;

  const next = {
    ...payload,
    appearanceKey,
    playerId: localPlayerId,
    updatedAt: Date.now(),
  };
  lastPresencePayload = next;

  const now = Date.now();
  if (now - lastBroadcastAt < MOVE_INTERVAL_MS) return;
  if (!hasMeaningfulChange(lastSentSnapshot, next)) return;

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

export function broadcastPlotInvite(invite) {
  if (!invite || !localPlayerId) return;
  const payload = { ...invite, fromPlayerId: localPlayerId, sentAt: Date.now() };
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'plot_invite',
      playerId: localPlayerId,
      invite: payload,
    });
  } else if (mode === 'supabase' && channel && channelSubscribed) {
    channel.send({
      type: 'broadcast',
      event: 'plot_invite',
      payload,
    });
  }
}

export function broadcastCannonEvent(eventPayload) {
  if (!eventPayload || !localPlayerId) return;
  const payload = { ...eventPayload, fromPlayerId: localPlayerId, sentAt: Date.now() };
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'cannon',
      playerId: localPlayerId,
      eventPayload: payload,
    });
  } else if (mode === 'supabase' && channel && channelSubscribed) {
    channel.send({
      type: 'broadcast',
      event: 'cannon',
      payload,
    });
  }
}

export function broadcastKartEvent(eventPayload) {
  if (!eventPayload || !localPlayerId) return;
  const payload = { ...eventPayload, fromPlayerId: localPlayerId, sentAt: Date.now() };
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'kart',
      playerId: localPlayerId,
      eventPayload: payload,
    });
  } else if (mode === 'supabase' && channel && channelSubscribed) {
    channel.send({
      type: 'broadcast',
      event: 'kart',
      payload,
    });
  }
}

export function broadcastEscapeEvent(eventPayload) {
  if (!eventPayload || !localPlayerId) return;
  const payload = { ...eventPayload, fromPlayerId: localPlayerId, sentAt: Date.now() };
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'escape',
      playerId: localPlayerId,
      eventPayload: payload,
    });
  } else if (mode === 'supabase' && channel && channelSubscribed) {
    channel.send({
      type: 'broadcast',
      event: 'escape',
      payload,
    });
  }
}

export function broadcastJungleEvent(eventPayload) {
  if (!eventPayload || !localPlayerId) return;
  const payload = { ...eventPayload, fromPlayerId: localPlayerId, sentAt: Date.now() };
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'jungle',
      playerId: localPlayerId,
      eventPayload: payload,
    });
  } else if (mode === 'supabase' && channel && channelSubscribed) {
    channel.send({
      type: 'broadcast',
      event: 'jungle',
      payload,
    });
  }
}

export function broadcastBomberEvent(eventPayload) {
  if (!eventPayload || !localPlayerId) return;
  const payload = { ...eventPayload, fromPlayerId: localPlayerId, sentAt: Date.now() };
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'bomber',
      playerId: localPlayerId,
      eventPayload: payload,
    });
  } else if (mode === 'supabase' && channel && channelSubscribed) {
    channel.send({
      type: 'broadcast',
      event: 'bomber',
      payload,
    });
  }
}

export function broadcastProposalEvent(proposal) {
  if (!proposal || !localPlayerId) return;
  const payload = { proposal, fromPlayerId: localPlayerId, sentAt: Date.now() };
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'proposal',
      playerId: localPlayerId,
      proposal,
    });
  } else if (mode === 'supabase' && channel && channelSubscribed) {
    channel.send({
      type: 'broadcast',
      event: 'proposal',
      payload,
    });
  }
}

export function broadcastFriendEvent(eventPayload) {
  if (!eventPayload || !localPlayerId) return;
  const payload = { ...eventPayload, fromPlayerId: localPlayerId, sentAt: Date.now() };
  if (mode === 'local' && broadcastChannel) {
    broadcastChannel.postMessage({
      type: 'friend',
      playerId: localPlayerId,
      eventPayload: payload,
    });
  } else if (mode === 'supabase' && channel && channelSubscribed) {
    channel.send({
      type: 'broadcast',
      event: 'friend',
      payload,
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
