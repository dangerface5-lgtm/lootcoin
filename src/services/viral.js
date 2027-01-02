// Viral-motor for LootBuds:
// - Delbare romlenker (?room=XXXX) & vervelenker (?ref=XXXX)
// - Daglig innloggings-streak (Dag 1 -> Dag 7)
// - Bragdemerker / Achievements
// - Topp 10-liste (live spillere online + egne topprekorder — ingen falske bot-navn!)
// - Delingsbilde (PNG-kort via Canvas 2D for Snap / TikTok / Discord)

const STORAGE_KEY = 'lootbuds_viral_v1';

export const DAILY_REWARDS = [15, 25, 35, 50, 75, 100, 150];

export const ACHIEVEMENTS = [
  { id: 'first_kill', icon: '💥', name: 'Første kill', desc: 'Få ditt første kill i Bomberman 2D' },
  { id: 'double_kill', icon: '🔥', name: 'Dobbelkill', desc: 'Få 2 kills raskt etter hverandre' },
  { id: 'triple_kill', icon: '👑', name: 'Ustoppelig', desc: 'Få 3+ kills på rad (killstreak)' },
  { id: 'bricks_50', icon: '🧱', name: 'Rivningslag', desc: 'Spreng 50 røde murstein' },
  { id: 'bricks_200', icon: '💣', name: 'Sprengmester', desc: 'Spreng 200 røde murstein' },
  { id: 'bomber_round_3', icon: '🏁', name: 'Runde 3+', desc: 'Nå runde 3 i Bomberman 2D' },
  { id: 'daily_3', icon: '📅', name: 'Fast spiller', desc: 'Hent daglig bonus 3 dager på rad' },
  { id: 'daily_7', icon: '🏆', name: 'Streak-konge', desc: 'Fullfør hele 7-dagers streak!' },
  { id: 'shared_link', icon: '📲', name: 'Deler gleden', desc: 'Del en LootBuds-lenke med venner' },
  { id: 'referred_bonus', icon: '🎁', name: 'Vennegave', desc: 'Bli med via en venns lenke (+50 🪙)' },
  { id: 'lvl_10', icon: '⭐', name: 'Eventyrer', desc: 'Nå lvl 10 i LootBuds' },
  { id: 'lvl_30', icon: '🐴', name: 'Hesterytter', desc: 'Nå lvl 30 og lås opp ridehest' },
];

function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return todayKey(d);
}

function defaultData() {
  return {
    dailyStreak: 0,
    lastClaimDate: '',
    totalKills: 0,
    bestMatchKills: 0,
    bestStreak: 0,
    totalBricks: 0,
    bestRound: 1,
    sharesCount: 0,
    referredBy: '',
    referralRewardClaimed: false,
    myRefCode: '',
    badges: [],
    bestBoard: [], // [{ name, kills, bricks, round, level, coins, updatedAt }]
  };
}

let cache = null;

function loadData() {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    cache = raw ? { ...defaultData(), ...JSON.parse(raw) } : defaultData();
  } catch {
    cache = defaultData();
  }
  if (!Array.isArray(cache.badges)) cache.badges = [];
  if (!Array.isArray(cache.bestBoard)) cache.bestBoard = [];
  return cache;
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(loadData()));
  } catch {
    // Ignorer lagringsfeil i privat modus
  }
}

export function getViralStats() {
  return loadData();
}

export function getOrCreateRefCode(seedId = '') {
  const d = loadData();
  if (!d.myRefCode) {
    const clean = String(seedId || '').replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 4);
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    d.myRefCode = `${clean || 'LB'}${rand}`.slice(0, 8);
    saveData();
  }
  return d.myRefCode;
}

export function generateRoomCode() {
  return String(1000 + Math.floor(Math.random() * 9000));
}

export function getBaseOrigin() {
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return window.location.origin;
  }
  return 'https://lootbuds.com';
}

export function buildBomberRoomUrl(roomCode = '', refCode = '') {
  const params = new URLSearchParams();
  if (roomCode) params.set('room', String(roomCode).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10));
  if (refCode) params.set('ref', String(refCode).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10));
  const qs = params.toString();
  return `${getBaseOrigin()}/bomberman${qs ? `?${qs}` : ''}`;
}

export function buildReferralUrl(refCode = '') {
  const code = String(refCode || getOrCreateRefCode()).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  return `${getBaseOrigin()}/?ref=${code}`;
}

export function checkIncomingReferral(myRefCode = '') {
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get('ref') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    if (!ref || ref.length < 3 || (myRefCode && ref === myRefCode)) return { bonus: 0, ref: '' };
    const d = loadData();
    if (d.referralRewardClaimed) return { bonus: 0, ref: '' };
    d.referredBy = ref;
    d.referralRewardClaimed = true;
    unlockBadge('referred_bonus');
    saveData();
    return { bonus: 50, ref };
  } catch {
    return { bonus: 0, ref: '' };
  }
}

export function getIncomingRoomCode() {
  try {
    const params = new URLSearchParams(window.location.search);
    const room = (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    return room.length >= 3 ? room : '';
  } catch {
    return '';
  }
}

export function unlockBadge(badgeId) {
  const d = loadData();
  if (!ACHIEVEMENTS.some((a) => a.id === badgeId)) return null;
  if (d.badges.includes(badgeId)) return null;
  d.badges.push(badgeId);
  saveData();
  return ACHIEVEMENTS.find((a) => a.id === badgeId) || null;
}

export function hasBadge(badgeId) {
  return loadData().badges.includes(badgeId);
}

export function getUnlockedBadges() {
  const ids = new Set(loadData().badges);
  return ACHIEVEMENTS.filter((a) => ids.has(a.id));
}

export function recordLevelBadge(level) {
  const unlocked = [];
  if (level >= 10) {
    const b = unlockBadge('lvl_10');
    if (b) unlocked.push(b);
  }
  if (level >= 30) {
    const b = unlockBadge('lvl_30');
    if (b) unlocked.push(b);
  }
  return unlocked;
}

export function recordBomberKill(streakCount = 1, matchKills = 1) {
  const d = loadData();
  d.totalKills += 1;
  if (matchKills > d.bestMatchKills) d.bestMatchKills = matchKills;
  if (streakCount > d.bestStreak) d.bestStreak = streakCount;
  saveData();
  const newly = [];
  if (d.totalKills >= 1) {
    const b = unlockBadge('first_kill');
    if (b) newly.push(b);
  }
  if (streakCount >= 2) {
    const b = unlockBadge('double_kill');
    if (b) newly.push(b);
  }
  if (streakCount >= 3) {
    const b = unlockBadge('triple_kill');
    if (b) newly.push(b);
  }
  return newly;
}

export function recordBomberProgress({ bricksAdded = 0, round = 1 } = {}) {
  const d = loadData();
  if (bricksAdded > 0) d.totalBricks += bricksAdded;
  if (round > d.bestRound) d.bestRound = round;
  saveData();
  const newly = [];
  if (d.totalBricks >= 50) {
    const b = unlockBadge('bricks_50');
    if (b) newly.push(b);
  }
  if (d.totalBricks >= 200) {
    const b = unlockBadge('bricks_200');
    if (b) newly.push(b);
  }
  if (d.bestRound >= 3) {
    const b = unlockBadge('bomber_round_3');
    if (b) newly.push(b);
  }
  return newly;
}

export function getDailyState() {
  const d = loadData();
  const today = todayKey();
  const claimedToday = d.lastClaimDate === today;
  let nextStreak = d.dailyStreak;
  if (!claimedToday) {
    if (d.lastClaimDate === yesterdayKey()) {
      nextStreak = d.dailyStreak >= 7 ? 1 : d.dailyStreak + 1;
    } else {
      nextStreak = 1;
    }
  }
  const activeDay = claimedToday ? Math.max(1, Math.min(7, d.dailyStreak)) : nextStreak;
  return {
    claimedToday,
    streak: claimedToday ? d.dailyStreak : nextStreak,
    activeDay,
    rewardCoins: DAILY_REWARDS[activeDay - 1] || DAILY_REWARDS[0],
    rewards: DAILY_REWARDS,
  };
}

export function claimDailyReward() {
  const st = getDailyState();
  if (st.claimedToday) return { ok: false, coins: 0, streak: st.streak, badges: [] };
  const d = loadData();
  d.dailyStreak = st.streak;
  d.lastClaimDate = todayKey();
  saveData();
  const badges = [];
  if (d.dailyStreak >= 3) {
    const b = unlockBadge('daily_3');
    if (b) badges.push(b);
  }
  if (d.dailyStreak >= 7) {
    const b = unlockBadge('daily_7');
    if (b) badges.push(b);
  }
  return { ok: true, coins: st.rewardCoins, streak: d.dailyStreak, badges };
}

export function getLeaderboard(category = 'kills', localPlayer = {}, remotePlayers = []) {
  const d = loadData();
  const rows = [];
  const seen = new Set();

  const pushRow = (entry) => {
    const id = entry.id || `name:${entry.name}`;
    if (seen.has(id)) return;
    seen.add(id);
    rows.push(entry);
  };

  pushRow({
    id: localPlayer.id || 'me',
    name: localPlayer.name || 'Deg',
    isMe: true,
    kills: d.totalKills || 0,
    bricks: d.totalBricks || 0,
    round: d.bestRound || 1,
    level: Number(localPlayer.level) || 1,
    coins: Number(localPlayer.coins) || 0,
  });

  if (Array.isArray(remotePlayers)) {
    for (const p of remotePlayers) {
      pushRow({
        id: p.playerId || p.id,
        name: p.displayName || p.name || 'Spiller',
        isMe: false,
        kills: Number(p.bomberKills) || 0,
        bricks: Number(p.bomberBricks) || 0,
        round: Number(p.bomberRound) || 1,
        level: Number(p.level) || 1,
        coins: Number(p.coins) || 0,
      });
    }
  }

  const keyMap = {
    kills: 'kills',
    level: 'level',
    coins: 'coins',
    bricks: 'bricks',
  };
  const field = keyMap[category] || 'kills';
  rows.sort((a, b) => (b[field] - a[field]) || (b.level - a.level));
  return rows.slice(0, 10);
}

export async function shareOrCopyUrl({ title = 'LootBuds', text = '', url = '' } = {}) {
  const targetUrl = url || getBaseOrigin();
  const shareText = text ? `${text}` : 'Bli med og spill LootBuds gratis i nettleseren!';
  const d = loadData();
  d.sharesCount = (d.sharesCount || 0) + 1;
  saveData();
  const newly = unlockBadge('shared_link');

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text: shareText, url: targetUrl });
      return { method: 'share', url: targetUrl, badge: newly };
    } catch {
      // Bruker avbrøt deling eller nettleser nektet — fall tilbake til kopiering
    }
  }

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(targetUrl);
      return { method: 'copy', url: targetUrl, badge: newly };
    }
  } catch {
    // Prøv manuell textarea-kopiering
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = targetUrl;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return { method: 'copy', url: targetUrl, badge: newly };
  } catch {
    return { method: 'manual', url: targetUrl, badge: newly };
  }
}

export async function createShareCardBlob({
  title = 'BOMBERMAN 2D',
  playerName = 'Spiller',
  statBig = '0 KILLS',
  subtitle = 'Spill gratis mot venner på LootBuds.com!',
  footerUrl = 'lootbuds.com/bomberman',
} = {}) {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 630;
  const ctx = c.getContext('2d');

  // Retro grønn + kongeblå bakgrunn
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, '#0515a8');
  bg.addColorStop(0.55, '#0722c8');
  bg.addColorStop(1, '#1e7325');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Subtilt rutenett
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 1200; x += 60) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 630); ctx.stroke();
  }
  for (let y = 0; y < 630; y += 60) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1200, y); ctx.stroke();
  }

  // Ramme
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 14;
  ctx.roundRect(26, 26, 1148, 578, 34);
  ctx.stroke();

  // Tittel-pill
  ctx.fillStyle = '#2fa63b';
  ctx.strokeStyle = '#9ef5a2';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(350, 74, 500, 74, 37);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`💥 ${title}`, 600, 112);

  // Spillernavn
  ctx.fillStyle = '#fef9c3';
  ctx.font = '800 44px system-ui, -apple-system, sans-serif';
  ctx.fillText(playerName, 600, 224);

  // Hovedtall
  ctx.fillStyle = '#fde047';
  ctx.font = '900 108px system-ui, -apple-system, sans-serif';
  ctx.fillText(statBig, 600, 346);

  // Undertittel
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, 600, 456);

  // Footer URL
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(330, 504, 540, 62, 31);
  ctx.fill();
  ctx.fillStyle = '#4ade80';
  ctx.font = '900 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(footerUrl, 600, 536);

  return new Promise((resolve) => c.toBlob((blob) => resolve(blob), 'image/png'));
}

export async function shareResultCard(opts = {}) {
  const blob = await createShareCardBlob(opts);
  const d = loadData();
  d.sharesCount = (d.sharesCount || 0) + 1;
  saveData();
  const newly = unlockBadge('shared_link');

  if (blob && typeof File !== 'undefined' && navigator.share && navigator.canShare) {
    try {
      const file = new File([blob], 'lootbuds-rekord.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: opts.title || 'LootBuds-rekord',
          text: `${opts.playerName || 'Jeg'} fikk ${opts.statBig || ''}! Bli med på ${opts.footerUrl || 'lootbuds.com/bomberman'}`,
          files: [file],
        });
        return { method: 'share-image', badge: newly };
      }
    } catch {
      // Fallback til nedlasting
    }
  }

  if (blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lootbuds-rekord.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { method: 'download', badge: newly };
  }
  return { method: 'none', badge: newly };
}
