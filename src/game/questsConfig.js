// Felles liste over dagens småoppdrag og XP-regler.
// Bruker level og xp på spilleren (som allerede finnes i players-tabellen i supabase_schema.sql).

export const QUEST_POOL = [
  {
    id: 'slide_run',
    title: 'Kjør en runde i 3D-vannsklien',
    eventType: 'slide',
    target: 1,
    rewardXp: 30,
    rewardCoins: 10,
  },
  {
    id: 'collect_wood',
    title: 'Samle 5 tre',
    eventType: 'wood',
    target: 5,
    rewardXp: 25,
    rewardCoins: 8,
  },
  {
    id: 'find_chest',
    title: 'Finn 1 skjult skattekiste',
    eventType: 'chest',
    target: 1,
    rewardXp: 30,
    rewardCoins: 12,
  },
  {
    id: 'trade_copper',
    title: 'Bytt til 1 kobber på markedet',
    eventType: 'trade_copper',
    target: 1,
    rewardXp: 35,
    rewardCoins: 14,
  },
  {
    id: 'catch_fish',
    title: 'Fang 3 fisk i Byparken',
    eventType: 'fish',
    target: 3,
    rewardXp: 40,
    rewardCoins: 16,
  },
  {
    id: 'upgrade_home',
    title: 'Oppgrader boligen din',
    eventType: 'upgrade',
    target: 1,
    rewardXp: 50,
    rewardCoins: 20,
  },
];

export const PLAYER_TITLES = [
  'Nybegynner',
  'Utforsker',
  'Samler',
  'Byggmester',
  'Eventyrer',
  'Landsbyhelt',
  'Mester',
  'Legende',
];

export function getPlayerTitle(level) {
  const index = Math.max(0, Math.min(PLAYER_TITLES.length - 1, (level || 1) - 1));
  return PLAYER_TITLES[index];
}

export function getXpForNextLevel(level) {
  return Math.max(1, level) * 60;
}

export function getQuestDefinition(questId) {
  return QUEST_POOL.find((q) => q.id === questId) || null;
}

export function createDefaultQuests() {
  return QUEST_POOL.slice(0, 3).map((q) => ({
    id: q.id,
    progress: 0,
  }));
}

// Velger et nytt oppdrag fra listen som ikke allerede er aktivt
export function pickReplacementQuest(activeIds) {
  const candidates = QUEST_POOL.filter((q) => !activeIds.includes(q.id));
  if (candidates.length === 0) {
    return { id: QUEST_POOL[0].id, progress: 0 };
  }
  const next = candidates[Math.floor(Math.random() * candidates.length)];
  return { id: next.id, progress: 0 };
}
