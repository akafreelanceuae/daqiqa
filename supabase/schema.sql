-- Daqiqa progress sync. Run once in Supabase Dashboard -> SQL Editor.
-- One row per user; the whole local state object lives in `data` (jsonb).
create table if not exists public.progress (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;

-- Users can read/write ONLY their own row. Anon key + these policies = safe.
drop policy if exists "own progress select" on public.progress;
drop policy if exists "own progress insert" on public.progress;
drop policy if exists "own progress update" on public.progress;
drop policy if exists "own progress delete" on public.progress;

create policy "own progress select" on public.progress
  for select using (auth.uid() = user_id);
create policy "own progress insert" on public.progress
  for insert with check (auth.uid() = user_id);
create policy "own progress update" on public.progress
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own progress delete" on public.progress
  for delete using (auth.uid() = user_id);

-- Telegram code login: bot writes a hashed 6-digit code per login attempt.
-- RLS on with NO policies = only the service role (server) can touch it.
create table if not exists public.login_codes (
  nonce       text primary key,
  code_hash   text not null,
  telegram_id text not null,
  first_name  text,
  last_name   text,
  username    text,
  expires_at  timestamptz not null,
  attempts    int not null default 0,
  used        boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.login_codes enable row level security;
