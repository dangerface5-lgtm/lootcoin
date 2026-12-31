// Offentlig Supabase-konfigurasjon for LootCoin (KUN URL og publishable/anon key!).
// ALDRI legg inn service_role key eller databasepassord her – denne filen er offentlig i nettleseren.
//
// Slik skrur du på ekte global multiplayer (PC <-> mobil <-> venner):
// 1. Lag et gratis prosjekt på https://supabase.com
// 2. Gå til Project Settings -> API
// 3. Lim inn Project URL og anon / publishable key under her, lagre og push til GitHub!
//
// Mens feltene er tomme, bruker spillet lokal multi-fane-synk (BroadcastChannel),
// slik at du kan teste flere spillere samtidig i to faner i nettleseren med én gang.

export const SUPABASE_CONFIG = {
  url: 'https://tkpnoxhxybpbcxpulqok.supabase.co',
  anonKey: 'sb_publishable_MtSo2C-LxMOZ2oXS3oX27A_OSnixwMb',
};

export function isSupabaseConfigured() {
  return Boolean(
    SUPABASE_CONFIG.url &&
      SUPABASE_CONFIG.anonKey &&
      SUPABASE_CONFIG.url.startsWith('https://')
  );
}
