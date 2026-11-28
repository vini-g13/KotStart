-- Beheerdersdashboard (/admin): alleen totalen, geen persoonsgegevens (AVG art. 5.1.c, dataminimalisatie).
-- Een beheerder toevoegen doet de eigenaar zelf in de SQL Editor:
--   insert into public.admin_users (user_id) select id from auth.users where email = '<jouw e-mail>';

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;

create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not exists (select 1 from public.admin_users where user_id = auth.uid()) then
    raise exception 'Geen toegang' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'generatedAt', now(),
    'landlords', (select count(*) from auth.users),
    'landlordsConfirmed', (select count(*) from auth.users where email_confirmed_at is not null),
    'signups7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'signups30d', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'active7d', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'active30d', (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
    'landlordsWithContract', (select count(distinct p.owner_id) from public.contracts c join public.rooms r on r.id = c.room_id join public.properties p on p.id = r.property_id),
    'landlordsWithProfile', (select count(*) from public.landlord_profiles),
    'properties', (select count(*) from public.properties),
    'rooms', (select count(*) from public.rooms),
    'students', (select count(*) from public.students),
    'contractsByStatus', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from public.contracts group by status) s),
    'contracts30d', (select count(*) from public.contracts where created_at > now() - interval '30 days'),
    'inspectionsByType', (select coalesce(jsonb_object_agg(type, n), '{}'::jsonb) from (select type, count(*) n from public.inspections group by type) s),
    'delegationByStatus', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from public.inspection_tokens group by status) s),
    'emails24h', (select count(*) from public.email_send_log where created_at > now() - interval '24 hours'),
    'signupsPerWeek', (
      select coalesce(jsonb_agg(jsonb_build_object('week', w.week, 'count', coalesce(u.n, 0)) order by w.week), '[]'::jsonb)
      from (select generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '1 week')::date as week) w
      left join (select date_trunc('week', created_at)::date as week, count(*) n from auth.users group by 1) u on u.week = w.week
    )
  ) into result;

  return result;
end;
$$;

revoke all on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;
