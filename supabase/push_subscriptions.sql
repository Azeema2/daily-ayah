-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
create table if not exists public.push_subscriptions (
  endpoint     text primary key,
  subscription jsonb not null,
  created_at   timestamptz not null default now()
);

-- The two daily reminder times each user picks, in their own timezone.
alter table public.push_subscriptions
  add column if not exists time1      text not null default '08:00',
  add column if not exists time2      text not null default '20:00',
  add column if not exists timezone   text not null default 'UTC',
  add column if not exists last_sent1 text,  -- local date (YYYY-MM-DD) the time1 reminder last went out
  add column if not exists last_sent2 text;

-- Lock the table: no public access. The API uses the service role key, which bypasses RLS.
alter table public.push_subscriptions enable row level security;
