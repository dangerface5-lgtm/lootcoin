// Enkle og morsomme minispill inne i Spillhallen (Issue #1):
// 1) Huskepar (Memory): finn 4 par med færrest trekk
// 2) Reaksjon: trykk så raskt du kan når boksen blir grønn
// 3) Treff stjernen: fang flest mulig stjerner på 15 sekunder

const MEMORY_ICONS = ['🐈', '💎', '🪙', '🍄'];

export function createMemoryDeck() {
  const deck = [...MEMORY_ICONS, ...MEMORY_ICONS].map((icon, idx) => ({
    id: idx,
    icon,
    flipped: false,
    matched: false,
  }));
  // Bland kortene (Fisher-Yates)
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function getMemoryReward(moves) {
  const bonus = moves <= 6 ? 8 : 0;
  return {
    coins: 12 + bonus,
    xp: 20 + (bonus ? 10 : 0),
    perfect: moves <= 6,
  };
}

export function getReactionReward(ms) {
  if (ms < 300) return { coins: 15, xp: 24, label: 'Lynrask!' };
  if (ms < 500) return { coins: 10, xp: 16, label: 'Kjempebra!' };
  return { coins: 6, xp: 10, label: 'Fin reaksjon!' };
}

export function getStarCatchReward(hits) {
  const safeHits = Math.max(0, Math.floor(hits));
  const coins = Math.min(36, safeHits * 2);
  const xp = Math.min(45, safeHits * 3);
  return { coins, xp, hits: safeHits };
}
