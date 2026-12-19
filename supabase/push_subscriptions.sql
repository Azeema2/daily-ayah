-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists public.push_subscriptions (
  endpoint     text primary key,
  subscription jsonb not null,
  created_at   timestamptz not null default now()
);

-- Lock the table: no public access. The API uses the service role key, which bypasses RLS.
alter table public.push_subscriptions enable row level security;
