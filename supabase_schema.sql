-- Databaseskjema for Supabase (PostgreSQL)
-- Designet for å være enkelt å portere til MySQL senere (rene tabeller,
-- standard fremmednøkler og tydelige typer).
--
-- Merk for MySQL-bytte:
-- - uuid        -> CHAR(36)
-- - timestamptz -> DATETIME / TIMESTAMP
-- - jsonb       -> JSON
-- - boolean     -> TINYINT(1)
-- - text        -> VARCHAR(...) eller TEXT

CREATE TABLE players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid UNIQUE, -- Valgfri kobling mot Supabase Auth (auth.users.id)
  username text NOT NULL UNIQUE,
  display_name text,
  coins integer NOT NULL DEFAULT 0 CHECK (coins >= 0),
  level integer NOT NULL DEFAULT 1 CHECK (level >= 1),
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item_key text NOT NULL,
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, item_key)
);

CREATE TABLE buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  building_type text NOT NULL,
  level integer NOT NULL DEFAULT 1 CHECK (level >= 1),
  pos_x integer NOT NULL DEFAULT 0,
  pos_y integer NOT NULL DEFAULT 0,
  state text NOT NULL DEFAULT 'active',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE minigame_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  minigame_key text NOT NULL,
  score integer NOT NULL CHECK (score >= 0),
  duration_ms integer CHECK (duration_ms IS NULL OR duration_ms >= 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  played_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE entitlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  entitlement_key text NOT NULL,
  source text NOT NULL DEFAULT 'manual',
  is_active boolean NOT NULL DEFAULT true,
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz, -- NULL betyr permanent
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (player_id, entitlement_key)
);

-- Indekser for vanlige oppslag
CREATE INDEX idx_inventory_player_id ON inventory (player_id);
CREATE INDEX idx_buildings_player_id ON buildings (player_id);
CREATE INDEX idx_minigame_scores_player_id ON minigame_scores (player_id);
CREATE INDEX idx_minigame_scores_leaderboard ON minigame_scores (minigame_key, score DESC);
CREATE INDEX idx_entitlements_player_id ON entitlements (player_id);

-- Husk å aktivere Row Level Security (RLS) og lage policies i Supabase
-- før spillet tas i bruk med ekte spillere.

-- Fremtidig server-side tabell for Administrator-panelet (Issue #6).
-- VIKTIG: IP-adresse bør KUN skrives via en sikker Supabase Edge Function
-- (med samtykke/personvernerklæring i tråd med GDPR) og kun leses av brukere med admin-rolle.
CREATE TABLE admin_player_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id text NOT NULL,
  display_name text,
  server_room text NOT NULL DEFAULT 'no-1',
  country text, -- Grov lokasjon (land), aldri eksakt GPS-adresse
  age_group text, -- Aldersgruppe (f.eks. under13, 13-17, 18-24, 25-34, 35-49, 50+)
  ad_consent boolean NOT NULL DEFAULT false, -- Samtykke for tilpasset reklame (GDPR)
  location_label text,
  level integer NOT NULL DEFAULT 1,
  cabin_level integer NOT NULL DEFAULT 1,
  coins integer NOT NULL DEFAULT 0,
  ip_address text, -- Kun fra server/Edge Function senere (aldri fra nettleser)
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_admin_player_logs_last_seen ON admin_player_logs (last_seen_at DESC);
