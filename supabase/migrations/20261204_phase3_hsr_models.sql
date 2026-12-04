-- PATHBOUND Phase 3: private, account-scoped HSR data model
-- Run in Supabase SQL Editor AFTER the game_accounts setup from Phase 2.
-- No user data is inserted; existing game accounts are preserved.
begin;

-- Support composite foreign keys to prevent cross-account references.
create unique index if not exists game_accounts_owner_id_uq
  on public.game_accounts (user_id, id);

alter table public.game_accounts
  add column if not exists subtitle text,
  add column if not exists priority text,
  add column if not exists source_metadata jsonb not null default '{}'::jsonb;

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  game_account_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  level integer check (level between 1 and 80),
  eidolons integer check (eidolons between 0 and 6),
  path text,
  element text,
  trace_levels jsonb not null default '{}'::jsonb,
  progress jsonb not null default '{}'::jsonb,
  notes text,
  source_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, game_account_id, id),
  foreign key (user_id, game_account_id) references public.game_accounts (user_id, id) on delete cascade
);
create index if not exists characters_account_idx on public.characters(user_id, game_account_id);

create table if not exists public.light_cones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  game_account_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 160),
  level integer check (level between 1 and 80),
  superimposition integer check (superimposition between 1 and 5),
  equipped_character_id uuid,
  notes text,
  source_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, game_account_id, id),
  foreign key (user_id, game_account_id) references public.game_accounts (user_id, id) on delete cascade,
  foreign key (user_id, game_account_id, equipped_character_id)
    references public.characters (user_id, game_account_id, id) on delete set null (equipped_character_id)
);
create index if not exists light_cones_account_idx on public.light_cones(user_id, game_account_id);

create table if not exists public.relics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  game_account_id uuid not null,
  set_name text not null,
  slot text not null check (slot in ('head','hands','body','feet','sphere','rope')),
  rarity integer check (rarity between 2 and 5),
  level integer check (level between 0 and 15),
  main_stat text,
  main_stat_value numeric,
  substats jsonb not null default '[]'::jsonb,
  equipped_character_id uuid,
  notes text,
  source_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, game_account_id, id),
  foreign key (user_id, game_account_id) references public.game_accounts (user_id, id) on delete cascade,
  foreign key (user_id, game_account_id, equipped_character_id)
    references public.characters (user_id, game_account_id, id) on delete set null (equipped_character_id)
);
create index if not exists relics_account_idx on public.relics(user_id, game_account_id);

create table if not exists public.character_builds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  game_account_id uuid not null,
  character_id uuid,
  name text not null check (char_length(trim(name)) between 1 and 160),
  status text not null default 'in_progress',
  role text,
  light_cone_summary text,
  relic_set_summary text,
  planar_set_summary text,
  main_stats_summary text,
  sheet_stats jsonb not null default '[]'::jsonb,
  target_stats jsonb not null default '[]'::jsonb,
  notes text,
  source_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, game_account_id, id),
  foreign key (user_id, game_account_id) references public.game_accounts (user_id, id) on delete cascade,
  foreign key (user_id, game_account_id, character_id)
    references public.characters (user_id, game_account_id, id) on delete set null (character_id)
);
create index if not exists character_builds_account_idx on public.character_builds(user_id, game_account_id);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  game_account_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 160),
  status text not null default 'in_progress',
  status_label text,
  description text,
  members jsonb not null default '[]'::jsonb check (jsonb_typeof(members) = 'array'),
  configuration jsonb not null default '{}'::jsonb,
  notes text,
  source_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, game_account_id, id),
  foreign key (user_id, game_account_id) references public.game_accounts (user_id, id) on delete cascade
);
create index if not exists teams_account_idx on public.teams(user_id, game_account_id);

create table if not exists public.roadmap_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  game_account_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 240),
  description text,
  status text not null default 'todo' check (status in ('todo','in_progress','done')),
  sort_order integer not null default 0,
  source_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, game_account_id, id),
  foreign key (user_id, game_account_id) references public.game_accounts (user_id, id) on delete cascade
);
create index if not exists roadmap_tasks_account_idx on public.roadmap_tasks(user_id, game_account_id);

-- Keep edit timestamps current.
create or replace function public.pathbound_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function public.pathbound_touch_updated_at() from public, anon, authenticated;

-- Each private table requires BOTH an API grant AND per-user row policies.
-- Account ownership is additionally enforced by composite foreign keys above.
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'characters','light_cones','relics','character_builds','teams','roadmap_tasks'
  ] loop
    execute format('alter table public.%I enable row level security',tbl);
    execute format('revoke all on public.%I from anon, authenticated',tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated',tbl);

    execute format('drop policy if exists "pathbound_owner_select" on public.%I',tbl);
    execute format('drop policy if exists "pathbound_owner_insert" on public.%I',tbl);
    execute format('drop policy if exists "pathbound_owner_update" on public.%I',tbl);
    execute format('drop policy if exists "pathbound_owner_delete" on public.%I',tbl);

    execute format('create policy "pathbound_owner_select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)',tbl);
    execute format('create policy "pathbound_owner_insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',tbl);
    execute format('create policy "pathbound_owner_update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',tbl);
    execute format('create policy "pathbound_owner_delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',tbl);

    execute format('drop trigger if exists pathbound_updated_at on public.%I',tbl);
    execute format('create trigger pathbound_updated_at before update on public.%I for each row execute function public.pathbound_touch_updated_at()',tbl);
  end loop;
end $$;

commit;

-- Confirm expected tables (no account data is populated).
select tablename, rowsecurity
from pg_tables
where schemaname='public'
and tablename in ('game_accounts','characters','light_cones','relics','character_builds','teams','roadmap_tasks')
order by tablename;
