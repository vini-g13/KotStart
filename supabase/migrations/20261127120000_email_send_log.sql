-- Teller voor send-contract-email: maximum aantal mails per verhuurder per uur.
-- Alleen de edge function (service role) leest en schrijft; RLS aan zonder policies
-- zodat anon en authenticated er niets mee kunnen.

create table if not exists public.email_send_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);

create index if not exists email_send_log_user_created_idx
  on public.email_send_log (user_id, created_at desc);

alter table public.email_send_log enable row level security;
revoke all on public.email_send_log from anon, authenticated;
