-- ============================================================================
-- LIFE RPG // DEBT SLAYER — SCHEMA COMPLETO + RLS + SEED DATA (SUPABASE)
-- Pegá y ejecutá este script en Supabase -> SQL Editor
-- ============================================================================

-- 1. EXTENSIONES
create extension if not exists "pgcrypto";

-- 2. TABLA: profiles
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  username text not null default 'Chicha',
  current_level integer not null default 1 check (current_level >= 1),
  current_xp integer not null default 0 check (current_xp >= 0),
  net_worth numeric(12, 2) not null default 0,
  updated_at timestamptz not null default now()
);

-- 3. TABLA: debts (Jefes Activos)
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  total_amount numeric(12, 2) not null check (total_amount > 0),
  paid_amount numeric(12, 2) not null default 0 check (paid_amount >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. TABLA: assets (Mis Activos / Loot en USD)
create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  value_amount numeric(12, 2) not null check (value_amount >= 0),
  asset_category text not null default 'Tecnología',
  created_at timestamptz not null default now()
);

-- 5. TABLA: physical_stats (Estado Físico / SportClub)
create table if not exists public.physical_stats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  weight_kg numeric(5, 2) not null default 82.4,
  target_weight_kg numeric(5, 2) not null default 76.0,
  sportclub_sessions_week integer not null default 0 check (sportclub_sessions_week >= 0),
  updated_at timestamptz not null default now()
);

-- 6. TABLA: transactions (Historial de Batalla)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  amount numeric(12, 2) not null default 0,
  description text not null,
  created_at timestamptz not null default now()
);

-- Índices para consultas rápidas por usuario
create index if not exists idx_debts_user_id on public.debts(user_id);
create index if not exists idx_assets_user_id on public.assets(user_id);
create index if not exists idx_transactions_user_created on public.transactions(user_id, created_at desc);

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS)
-- Cada usuario autenticado solo puede leer y modificar sus propios registros
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.debts enable row level security;
alter table public.assets enable row level security;
alter table public.physical_stats enable row level security;
alter table public.transactions enable row level security;

-- Políticas para profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Políticas para debts
drop policy if exists "debts_all_own" on public.debts;
create policy "debts_all_own"
  on public.debts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Políticas para assets
drop policy if exists "assets_all_own" on public.assets;
create policy "assets_all_own"
  on public.assets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Políticas para physical_stats
drop policy if exists "physical_stats_all_own" on public.physical_stats;
create policy "physical_stats_all_own"
  on public.physical_stats for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Políticas para transactions
drop policy if exists "transactions_all_own" on public.transactions;
create policy "transactions_all_own"
  on public.transactions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================================
-- 8. SEED DATA INICIAL PARA "CHICHA"
-- Si ya creaste tu usuario en Supabase Auth, toma automáticamente tu auth.uid().
-- Si todavía no creaste un usuario en Auth, usa el UUID por defecto y luego
-- podés actualizarlo con tu auth.uid() real.
-- ============================================================================

do $$
declare
  v_user_id uuid;
begin
  select id into v_user_id from auth.users order by created_at asc limit 1;
  if v_user_id is null then
    v_user_id := '11111111-1111-1111-1111-111111111111'::uuid;
  end if;

  -- Perfil de Chicha (Activos: 6150 USD - Deudas restantes: 6600 USD = -450 USD Net Worth)
  insert into public.profiles (id, username, current_level, current_xp, net_worth)
  values (v_user_id, 'Chicha', 1, 250, -450.00)
  on conflict (id) do update set
    username = excluded.username,
    current_level = excluded.current_level,
    current_xp = excluded.current_xp,
    net_worth = excluded.net_worth;

  -- Activos (Loot en USD)
  insert into public.assets (user_id, name, value_amount, asset_category)
  values
    (v_user_id, 'MacBook Pro M5 Pro', 3200.00, 'Tecnología'),
    (v_user_id, 'PC Windows Workstation', 1650.00, 'Tecnología'),
    (v_user_id, 'Smartphone Flagship', 850.00, 'Hardware'),
    (v_user_id, 'Liquidez / Fondo USD', 450.00, 'Liquidez');

  -- 2 Deudas de prueba (Jefes Activos)
  insert into public.debts (user_id, name, total_amount, paid_amount, is_active)
  values
    (v_user_id, 'Tarjeta de Crédito Visa', 3200.00, 1100.00, true),
    (v_user_id, 'Préstamo Personal Banco', 5300.00, 800.00, true);

  -- Estado físico base (SportClub)
  insert into public.physical_stats (user_id, weight_kg, target_weight_kg, sportclub_sessions_week)
  values (v_user_id, 82.40, 76.00, 3)
  on conflict (user_id) do update set
    weight_kg = excluded.weight_kg,
    target_weight_kg = excluded.target_weight_kg,
    sportclub_sessions_week = excluded.sportclub_sessions_week;

  -- Logs iniciales del Historial de Batalla
  insert into public.transactions (user_id, type, amount, description)
  values
    (v_user_id, 'workout_checkin', 50.00, '+50 XP por SportClub (3/4 sesiones semanales)'),
    (v_user_id, 'debt_attack', 350.00, '-US$ 350 HP a Tarjeta de Crédito Visa (+210 XP)'),
    (v_user_id, 'extra_expense', 45.00, '-US$ 45 Daño recibido (Gasto hormiga)'),
    (v_user_id, 'extra_income', 200.00, '+US$ 200 XP ganada (Trabajo extra freelance)');
end $$;
