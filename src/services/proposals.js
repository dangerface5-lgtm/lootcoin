// Tjeneste for Rådhuset: spillerforslag, ukentlig begrensning (1/uke), Nivå 5-krav,
// avstemning for alle spillere, admin godkjenning/avslag og varsler!
// - Fungerer umiddelbart lokalt (localStorage + BroadcastChannel) OG live via Supabase Realtime.
// - Synkroniserer også permanent mot Supabase-tabellen "townhall_proposals" dersom den er kjørt i SQL Editor.

import { censorText, sanitizeDisplayName } from './moderation.js';
import { getSupabaseClient } from './supabaseClient.js';

export const MIN_PROPOSAL_LEVEL = 5;
export const PROPOSAL_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 1 uke (7 dager)

const STORAGE_KEY = 'lootcoin_townhall_proposals_v1';
const NOTIFIED_KEY = 'lootcoin_townhall_notified_v1';
const CHANNEL_NAME = 'lootcoin_townhall_proposals_v1';

let bc = null;
let supabaseTableAvailable = null; // null = ukjent, true/false etter første sjekk
const subscribers = new Set();

function makeStarterProposals() {
  const now = Date.now();
  return [
    {
      id: 'prop-seed-1',
      title: 'Flere fisketyper på Gulløya',
      description: 'Hadde vært gøy med sjeldne tropiske fisker og ekstra stor gullbonus på ferjeøya!',
      authorId: 'council-seed',
      authorName: 'Byrådet',
      createdAt: now - 3 * 24 * 60 * 60 * 1000,
      votes: [],
      status: 'open', // 'open' | 'approved' | 'rejected'
      adminNote: '',
      decidedAt: null,
    },
    {
      id: 'prop-seed-2',
      title: 'Nytt kjæledyr: Liten dragebaby',
      description: 'Et lite glødende kjæledyr man kan låse opp på høyt nivå som følger etter i loot-banene!',
      authorId: 'council-seed',
      authorName: 'Byrådet',
      createdAt: now - 2 * 24 * 60 * 60 * 1000,
      votes: [],
      status: 'open',
      adminNote: '',
      decidedAt: null,
    },
  ];
}

function readLocalProposals() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = makeStarterProposals();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return makeStarterProposals();
    return parsed.map(normalizeProposal).filter(Boolean);
  } catch {
    return makeStarterProposals();
  }
}

function writeLocalProposals(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignorer lagringsfeil i privat modus
  }
}

function readNotifiedMap() {
  try {
    const raw = localStorage.getItem(NOTIFIED_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeNotifiedMap(map) {
  try {
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(map));
  } catch {
    // Ignorer
  }
}

export function normalizeProposal(p) {
  if (!p || !p.id) return null;
  const votes = Array.isArray(p.votes)
    ? Array.from(new Set(p.votes.map((v) => String(v))))
    : [];
  const status = p.status === 'approved' || p.status === 'rejected' ? p.status : 'open';
  return {
    id: String(p.id),
    title: String(p.title || '').slice(0, 70),
    description: String(p.description || '').slice(0, 260),
    authorId: String(p.authorId || p.author_id || 'anon'),
    authorName: String(p.authorName || p.author_name || 'Spiller').slice(0, 24),
    createdAt: Number(p.createdAt || (p.created_at ? new Date(p.created_at).getTime() : Date.now())),
    votes,
    status,
    adminNote: String(p.adminNote || p.admin_note || '').slice(0, 180),
    decidedAt: p.decidedAt || (p.decided_at ? new Date(p.decided_at).getTime() : null),
  };
}

function mergeProposalLists(baseList, incomingList) {
  const map = new Map();
  for (const item of baseList) {
    const n = normalizeProposal(item);
    if (n) map.set(n.id, n);
  }
  for (const item of incomingList) {
    const n = normalizeProposal(item);
    if (!n) continue;
    const prev = map.get(n.id);
    if (!prev) {
      map.set(n.id, n);
    } else {
      // Behold nyeste avgjørelse & slå sammen stemmer trygt
      const mergedVotes = Array.from(new Set([...prev.votes, ...n.votes]));
      const pickIncomingDecision = (n.decidedAt || 0) >= (prev.decidedAt || 0);
      map.set(n.id, {
        ...prev,
        ...n,
        votes: n.votes.length !== prev.votes.length && !pickIncomingDecision ? n.votes : (pickIncomingDecision ? n.votes : mergedVotes),
        status: pickIncomingDecision ? n.status : prev.status,
        adminNote: pickIncomingDecision ? n.adminNote : prev.adminNote,
        decidedAt: pickIncomingDecision ? n.decidedAt : prev.decidedAt,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.votes.length !== a.votes.length) return b.votes.length - a.votes.length;
    return b.createdAt - a.createdAt;
  });
}

function notifySubscribers(list) {
  for (const cb of subscribers) {
    try {
      cb(list);
    } catch {
      // Ignorer enkeltfeil
    }
  }
}

function ensureBroadcastChannel() {
  if (bc || typeof BroadcastChannel === 'undefined') return bc;
  bc = new BroadcastChannel(CHANNEL_NAME);
  bc.onmessage = (event) => {
    const data = event?.data;
    if (!data || data.type !== 'proposal_sync' || !data.proposal) return;
    applyIncomingProposal(data.proposal);
  };
  return bc;
}

function broadcastLocal(proposal) {
  const ch = ensureBroadcastChannel();
  if (ch) {
    try {
      ch.postMessage({ type: 'proposal_sync', proposal });
    } catch {
      // Ignorer
    }
  }
}

async function trySyncSupabaseLoad() {
  if (supabaseTableAvailable === false) return null;
  try {
    const sb = await getSupabaseClient();
    if (!sb) return null;
    const { data, error } = await sb
      .from('townhall_proposals')
      .select('id, title, description, author_id, author_name, votes, status, admin_note, created_at, decided_at')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) {
      if (error.code === '42P01' || String(error.message || '').includes('townhall_proposals')) {
        supabaseTableAvailable = false;
      }
      return null;
    }
    supabaseTableAvailable = true;
    return Array.isArray(data) ? data.map(normalizeProposal).filter(Boolean) : [];
  } catch {
    return null;
  }
}

async function trySyncSupabaseUpsert(proposal) {
  if (supabaseTableAvailable === false) return false;
  try {
    const sb = await getSupabaseClient();
    if (!sb) return false;
    const row = {
      id: proposal.id,
      title: proposal.title,
      description: proposal.description,
      author_id: proposal.authorId,
      author_name: proposal.authorName,
      votes: proposal.votes,
      status: proposal.status,
      admin_note: proposal.adminNote || '',
      created_at: new Date(proposal.createdAt).toISOString(),
      decided_at: proposal.decidedAt ? new Date(proposal.decidedAt).toISOString() : null,
    };
    const { error } = await sb.from('townhall_proposals').upsert(row, { onConflict: 'id' });
    if (error) {
      if (error.code === '42P01' || String(error.message || '').includes('townhall_proposals')) {
        supabaseTableAvailable = false;
      }
      return false;
    }
    supabaseTableAvailable = true;
    return true;
  } catch {
    return false;
  }
}

export async function loadProposals() {
  const local = readLocalProposals();
  const remote = await trySyncSupabaseLoad();
  const merged = remote ? mergeProposalLists(local, remote) : local.sort((a, b) => {
    if (b.votes.length !== a.votes.length) return b.votes.length - a.votes.length;
    return b.createdAt - a.createdAt;
  });
  if (remote) writeLocalProposals(merged);
  return merged;
}

export function getLocalProposals() {
  return readLocalProposals().sort((a, b) => {
    if (b.votes.length !== a.votes.length) return b.votes.length - a.votes.length;
    return b.createdAt - a.createdAt;
  });
}

export function getWeeklyCooldownMs(proposals, playerId) {
  if (!playerId) return 0;
  let latest = 0;
  for (const p of proposals) {
    if (p.authorId === playerId && p.createdAt > latest) {
      latest = p.createdAt;
    }
  }
  if (!latest) return 0;
  return Math.max(0, PROPOSAL_COOLDOWN_MS - (Date.now() - latest));
}

export function formatProposalCooldown(ms) {
  if (ms <= 0) return '';
  const totalMinutes = Math.ceil(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days} dager og ${hours} timer` : `${days} dager`;
  if (hours > 0) return `${hours} timer og ${mins} min`;
  return `${Math.max(1, mins)} min`;
}

export function applyIncomingProposal(rawProposal) {
  const incoming = normalizeProposal(rawProposal);
  if (!incoming) return null;
  const list = readLocalProposals();
  const idx = list.findIndex((p) => p.id === incoming.id);
  if (idx >= 0) {
    // Behold eksisterende hvis innkommende er eldre avgjørelse og ikke endrer stemmer
    list[idx] = incoming;
  } else {
    list.unshift(incoming);
  }
  list.sort((a, b) => {
    if (b.votes.length !== a.votes.length) return b.votes.length - a.votes.length;
    return b.createdAt - a.createdAt;
  });
  writeLocalProposals(list);
  notifySubscribers(list);
  return incoming;
}

export async function submitProposal({ playerId, authorName, level, title, description }) {
  const lvl = Number(level || 1);
  if (lvl < MIN_PROPOSAL_LEVEL) {
    return {
      ok: false,
      error: `Du må være Nivå ${MIN_PROPOSAL_LEVEL} eller høyere for å legge inn forslag (du er Nivå ${lvl}).`,
    };
  }

  const list = readLocalProposals();
  const cooldownMs = getWeeklyCooldownMs(list, playerId);
  if (cooldownMs > 0) {
    return {
      ok: false,
      error: `Bare 1 forslag i uken per spiller! Neste forslag om ${formatProposalCooldown(cooldownMs)}.`,
    };
  }

  const rawTitle = String(title || '').trim();
  const rawDesc = String(description || '').trim();
  if (rawTitle.length < 3) {
    return { ok: false, error: 'Skriv en kort tittel (minst 3 tegn).' };
  }
  if (rawDesc.length < 6) {
    return { ok: false, error: 'Skriv en liten forklaring (minst 6 tegn).' };
  }

  const proposal = {
    id: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: censorText(rawTitle).text.slice(0, 70),
    description: censorText(rawDesc).text.slice(0, 260),
    authorId: String(playerId),
    authorName: sanitizeDisplayName(authorName, 'Spiller'),
    createdAt: Date.now(),
    votes: [String(playerId)], // Forfatteren stemmer automatisk på sitt eget forslag!
    status: 'open',
    adminNote: '',
    decidedAt: null,
  };

  const next = [proposal, ...list];
  writeLocalProposals(next);
  broadcastLocal(proposal);
  trySyncSupabaseUpsert(proposal);
  notifySubscribers(next);
  return { ok: true, proposal, list: next };
}

export async function toggleProposalVote(proposalId, playerId) {
  if (!proposalId || !playerId) return null;
  const list = readLocalProposals();
  const p = list.find((item) => item.id === proposalId);
  if (!p || p.status !== 'open') return null;

  const pid = String(playerId);
  const hasVote = p.votes.includes(pid);
  p.votes = hasVote ? p.votes.filter((id) => id !== pid) : [...p.votes, pid];

  list.sort((a, b) => {
    if (b.votes.length !== a.votes.length) return b.votes.length - a.votes.length;
    return b.createdAt - a.createdAt;
  });
  writeLocalProposals(list);
  broadcastLocal(p);
  trySyncSupabaseUpsert(p);
  notifySubscribers(list);
  return { proposal: p, voted: !hasVote, list };
}

export async function decideProposal(proposalId, decision, adminNote = '', isAdminCaller = false) {
  if (!isAdminCaller) return null;
  if (decision !== 'approved' && decision !== 'rejected') return null;
  const list = readLocalProposals();
  const p = list.find((item) => item.id === proposalId);
  if (!p) return null;

  p.status = decision;
  p.adminNote = String(adminNote || '').trim().slice(0, 180);
  p.decidedAt = Date.now();

  writeLocalProposals(list);
  broadcastLocal(p);
  trySyncSupabaseUpsert(p);
  notifySubscribers(list);
  return { proposal: p, list };
}

export function getPendingProposalNotifications(proposals, playerId) {
  if (!playerId) return [];
  const pid = String(playerId);
  const notified = readNotifiedMap();
  const results = [];
  for (const p of proposals) {
    if (p.status === 'open') continue;
    const isAuthor = p.authorId === pid;
    const didVote = p.votes.includes(pid);
    if (!isAuthor && !didVote) continue;
    // Alle som stemte på eller la inn forslaget får melding ved godkjenning; forfatteren også ved avslag!
    if (p.status === 'approved' || (p.status === 'rejected' && isAuthor)) {
      if (notified[p.id] !== p.status) {
        results.push({ proposal: p, isAuthor, didVote });
      }
    }
  }
  return results;
}

export function markProposalNotified(proposalId, status) {
  const notified = readNotifiedMap();
  notified[proposalId] = status;
  writeNotifiedMap(notified);
}

export function subscribeProposals(callback) {
  if (typeof callback !== 'function') return () => {};
  ensureBroadcastChannel();
  subscribers.add(callback);
  return () => {
    subscribers.delete(callback);
  };
}
