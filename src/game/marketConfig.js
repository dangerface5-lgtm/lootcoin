// Felles liste over alle materialer og byttehandler på Markedet.
// Når vi vil legge til nye mineraler senere (som jern, gull eller krystall),
// legger vi dem bare inn her!

export const RESOURCE_INFO = {
  coins: { name: 'mynter', icon: '🪙' },
  wood: { name: 'tre', icon: '🪵' },
  stone: { name: 'stein', icon: '🪨' },
  copper: { name: 'kobber', icon: '🔶' },
  iron: { name: 'jern', icon: '⚙️' },
  gold: { name: 'gull', icon: '🟡' },
  crystal: { name: 'krystall', icon: '💎' },
};

// Aktive byttehandler (inkl. enkel kjøp for mynter!) og fremtidige mineraler
export const MARKET_TRADES = [
  {
    id: 'coins-to-wood',
    title: 'Kjøp tre for mynter',
    give: { coins: 8 },
    receive: { wood: 5 },
    available: true,
    isCoinBuy: true,
  },
  {
    id: 'coins-to-stone',
    title: 'Kjøp stein for mynter',
    give: { coins: 10 },
    receive: { stone: 5 },
    available: true,
    isCoinBuy: true,
  },
  {
    id: 'coins-to-copper',
    title: 'Kjøp kobber for mynter',
    give: { coins: 22 },
    receive: { copper: 2 },
    available: true,
    isCoinBuy: true,
  },
  {
    id: 'coins-to-bundle',
    title: 'Byggepakke (spar mynter!)',
    give: { coins: 25 },
    receive: { wood: 8, stone: 6, copper: 1 },
    available: true,
    isCoinBuy: true,
  },
  {
    id: 'combo-to-copper',
    title: 'Blandet bytte → Kobber',
    give: { wood: 4, stone: 2 },
    receive: { copper: 1 },
    available: true,
  },
  {
    id: 'wood-to-copper',
    title: 'Tre → Kobber',
    give: { wood: 6 },
    receive: { copper: 1 },
    available: true,
  },
  {
    id: 'stone-to-copper',
    title: 'Stein → Kobber',
    give: { stone: 4 },
    receive: { copper: 1 },
    available: true,
  },
  {
    id: 'future-iron',
    title: 'Kobber + Stein → Jern',
    give: { copper: 2, stone: 4 },
    receive: { iron: 1 },
    available: false,
    note: 'Kommer snart',
  },
  {
    id: 'future-gold',
    title: 'Jern + Kobber → Gull',
    give: { iron: 2, copper: 3 },
    receive: { gold: 1 },
    available: false,
    note: 'Kommer snart',
  },
];

// Sjekker om spilleren har nok mynter/ressurser til en byttehandel
export function canAffordTrade(trade, inventory, coins = 0) {
  if (!trade.available) return false;
  return Object.entries(trade.give).every(([itemKey, amount]) => {
    if (itemKey === 'coins') return (coins ?? 0) >= amount;
    return (inventory[itemKey] ?? 0) >= amount;
  });
}

// Lager lesbar tekst av en ressursliste (f.eks. "4 tre + 2 stein")
export function formatResourceBundle(bundle) {
  return Object.entries(bundle)
    .map(([key, amount]) => {
      const info = RESOURCE_INFO[key] || { name: key, icon: '' };
      return `${info.icon} ${amount} ${info.name}`.trim();
    })
    .join(' + ');
}
