// Fiskelogikk til dammen i Byparken med små napp, spenning og en sjelden 1-av-50 jackpot!
// Når duppen rykker ("NAPP!"), har du god tid (2,4 sek) til å trykke Space/Enter eller klikke.

export const FISH_TABLE = [
  { id: 'abbor', name: 'Abbor', icon: '🐟', color: 0x4ea8de, coins: 3, xp: 10, copper: 0, weight: 40 },
  { id: 'orret', name: 'Ørret', icon: '🐠', color: 0xff8c42, coins: 5, xp: 14, copper: 0, weight: 30 },
  { id: 'gullfisk', name: 'Gullfisk', icon: '🐡', color: 0xffd166, coins: 8, xp: 18, copper: 0, weight: 16 },
  { id: 'myntpose', name: 'Liten myntpose', icon: '🪙', color: 0xffd54f, coins: 12, xp: 20, copper: 0, weight: 8 },
  { id: 'kobberklump', name: 'Skinnende kobber', icon: '🔶', color: 0xe37d3d, coins: 4, xp: 22, copper: 1, weight: 6 },
];

export const RARE_FISHING_BONUS_CHANCE = 1 / 50; // 1 av 50 kast!
export const RARE_FISHING_BONUSES = [
  { id: 'pearl', name: 'Sjelden Perle', icon: '💎', coins: 65, copper: 3, xp: 75 },
  { id: 'crown', name: 'Sunket Krone', icon: '👑', coins: 85, copper: 2, xp: 90 },
  { id: 'bottle', name: 'Skatteflaske', icon: '🏺', coins: 55, copper: 4, xp: 70 },
];

function rollCatch() {
  const totalWeight = FISH_TABLE.reduce((sum, item) => sum + item.weight, 0);
  let pick = Math.random() * totalWeight;
  for (const item of FISH_TABLE) {
    pick -= item.weight;
    if (pick <= 0) return item;
  }
  return FISH_TABLE[0];
}

function rollRareBonus() {
  if (Math.random() >= RARE_FISHING_BONUS_CHANCE) return null;
  const idx = Math.floor(Math.random() * RARE_FISHING_BONUSES.length);
  return RARE_FISHING_BONUSES[idx];
}

export function createFishingController(callbacks = {}) {
  let state = 'idle'; // 'idle' | 'waiting' | 'bite'
  let waitTimer = null;
  let nibbleTimer = null;
  let biteTimer = null;

  function clearTimers() {
    if (waitTimer) {
      clearTimeout(waitTimer);
      waitTimer = null;
    }
    if (nibbleTimer) {
      clearTimeout(nibbleTimer);
      nibbleTimer = null;
    }
    if (biteTimer) {
      clearTimeout(biteTimer);
      biteTimer = null;
    }
  }

  function setState(next) {
    state = next;
    if (callbacks.onStateChange) {
      callbacks.onStateChange(next);
    }
  }

  function startCast() {
    if (state !== 'idle') return false;
    clearTimers();
    setState('waiting');
    if (callbacks.onCast) callbacks.onCast();

    const waitMs = 1500 + Math.random() * 2000;
    const nibbleMs = Math.round(waitMs * (0.42 + Math.random() * 0.2));
    nibbleTimer = setTimeout(() => {
      nibbleTimer = null;
      if (state === 'waiting' && callbacks.onNibble) {
        callbacks.onNibble();
      }
    }, nibbleMs);

    waitTimer = setTimeout(() => {
      waitTimer = null;
      setState('bite');
      if (callbacks.onBite) callbacks.onBite();

      biteTimer = setTimeout(() => {
        biteTimer = null;
        setState('idle');
        if (callbacks.onMiss) callbacks.onMiss();
      }, 2400);
    }, waitMs);

    return true;
  }

  function reelIn() {
    if (state === 'bite') {
      clearTimers();
      const caught = rollCatch();
      const rareBonus = rollRareBonus();
      setState('idle');
      if (callbacks.onCatch) callbacks.onCatch(caught, rareBonus);
      return true;
    }

    if (state === 'waiting') {
      clearTimers();
      setState('idle');
      if (callbacks.onTooEarly) callbacks.onTooEarly();
      return true;
    }

    return false;
  }

  function cancel() {
    if (state === 'idle') return;
    clearTimers();
    setState('idle');
  }

  function interact() {
    if (state === 'idle') return startCast();
    return reelIn();
  }

  return {
    getState: () => state,
    startCast,
    reelIn,
    cancel,
    interact,
  };
}
