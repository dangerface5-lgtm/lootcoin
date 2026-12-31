// Delt Supabase-klient for både Auth (innlogging), skylagring og multiplayer.
// Bruker KUN offentlig Project URL og publishable/anon key fra supabaseConfig.js.

import { SUPABASE_CONFIG, isSupabaseConfigured } from '../config/supabaseConfig.js';

let clientPromise = null;

export async function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!clientPromise) {
    clientPromise = import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')
      .then((mod) =>
        mod.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
          realtime: {
            params: { eventsPerSecond: 10 },
          },
        })
      )
      .catch((err) => {
        clientPromise = null;
        throw err;
      });
  }
  return clientPromise;
}
