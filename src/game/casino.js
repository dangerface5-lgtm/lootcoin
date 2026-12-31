// Kasino-logikk for LootCoin (KUN lekepenger / spillmynter!).
// Huset har alltid en tydelig matematisk fordel over tid ("huset vinner alltid"):
// - Spilleautomat: ~82 % teoretisk tilbakebetaling (huset vinner ~18 %)
// - Myntkast: 42 % vinnersjanse til 2× innsats (~84 % tilbakebetaling, huset vinner ~16 %)

export const CASINO_BETS = [5, 10, 25, 50];

export const SLOT_SYMBOLS = ['🍒', '🔔', '⭐', '💎', '👑'];

export function spinSlotMachine(bet) {
  const safeBet = Math.max(1, Math.floor(bet));
  const roll = Math.random() * 100;

  let reels = ['🍒', '🔔', '⭐'];
  let payout = 0;
  let tier = 'loss'; // 'mega' | 'big' | 'win' | 'push' | 'loss'
  let message = 'Huset vinner denne runden! Prøv igjen?';

  if (roll < 1) {
    // 1 %: Mega Jackpot (10×)
    reels = ['👑', '👑', '👑'];
    payout = safeBet * 10;
    tier = 'mega';
    message = 'MEGA JACKPOT! Du slo huset denne gangen!';
  } else if (roll < 4) {
    // 3 %: Stor gevinst (5×)
    reels = ['💎', '💎', '💎'];
    payout = safeBet * 5;
    tier = 'big';
    message = 'STORGEVINST! Tre diamanter på rad!';
  } else if (roll < 14) {
    // 10 %: Fin gevinst (2.5×)
    const sym = SLOT_SYMBOLS[Math.floor(Math.random() * 3)]; // 🍒, 🔔 eller ⭐
    reels = [sym, sym, sym];
    payout = Math.round(safeBet * 2.5);
    tier = 'win';
    message = `Flott! Tre ${sym} på rad!`;
  } else if (roll < 46) {
    // 32 %: To like -> innsatsen tilbake (holder spenningen oppe!)
    const pairSym = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
    let otherSym = pairSym;
    while (otherSym === pairSym) {
      otherSym = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
    }
    reels = [pairSym, pairSym, otherSym];
    // Bland litt slik at paret ikke alltid er de to første
    if (Math.random() < 0.5) {
      reels = [pairSym, otherSym, pairSym];
    }
    payout = safeBet;
    tier = 'push';
    message = 'Nesten! To like gir innsatsen tilbake!';
  } else {
    // 54 %: Huset vinner (pass på at det aldri blir 3 like, men gi ofte «nesten»-følelse!)
    const pool = [...SLOT_SYMBOLS];
    const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const b = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const c = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    reels = [a, b, c];
    payout = 0;
    tier = 'loss';
    const quips = [
      'Huset smiler og tar potten! Bedre lykke neste spinn!',
      'Huset vinner alltid til slutt... Tør du én til?',
      'Nesten denne gangen – huset sier takk!',
    ];
    message = quips[Math.floor(Math.random() * quips.length)];
  }

  return {
    reels,
    bet: safeBet,
    payout,
    net: payout - safeBet,
    tier,
    message,
  };
}

export function flipCasinoCoin(bet, guess = 'heads') {
  const safeBet = Math.max(1, Math.floor(bet));
  const won = Math.random() < 0.42; // 42 % vinnersjanse -> huset vinner alltid over tid!
  const resultSide = won ? guess : guess === 'heads' ? 'tails' : 'heads';
  const sideLabel = resultSide === 'heads' ? 'Krone' : 'Mynt';
  const payout = won ? safeBet * 2 : 0;

  return {
    resultSide,
    sideLabel,
    won,
    bet: safeBet,
    payout,
    net: payout - safeBet,
    message: won
      ? `${sideLabel}! Du vant +${payout} mynter!`
      : `${sideLabel}! Huset tar innsatsen denne gangen.`,
  };
}
