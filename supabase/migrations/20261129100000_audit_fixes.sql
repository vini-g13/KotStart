-- Fixes from the repo audit of 2026-11-29. Live data was checked first: no student has two contracts in one
-- school year, and all delete cascades (contract -> inspections -> items, contract -> tokens) are in place.

-- 1. A rent the landlord sets becomes the new base for indexation. Before, editing a room kept the old base,
--    so the next renewal suggested an index on the old price (450 -> 474.91 instead of the new 500).
create or replace function public.rebase_room_rent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.monthly_rent is distinct from old.monthly_rent and new.base_rent is not distinct from old.base_rent then
    new.base_rent := new.monthly_rent;
    new.base_rent_year := extract(year from now())::int;
  end if;
  return new;
end;
$$;
drop trigger if exists rooms_rebase_rent on public.rooms;
create trigger rooms_rebase_rent
  before update of monthly_rent on public.rooms
  for each row execute function public.rebase_room_rent();

-- 2. One contract per student per school year, also across rooms (the app checks this too, but check-then-insert races).
create unique index if not exists contracts_one_per_student_year on public.contracts (school_year, student_id);

-- 3. After review the student's copy on the token is no longer needed: the app has stored the photos in
--    Storage and the RPC wrote the inspection. Keeping it doubled every photo as base64 text in the database.
create or replace function public.approve_inspection_token(p_token_id uuid, p_type text, p_items jsonb, p_photo_urls jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_contract uuid;
  v_inspection uuid;
begin
  update public.inspection_tokens
     set status = 'approved', reviewed_at = now(), student_items = null, student_photo_urls = null
   where id = p_token_id and owner_id = (select auth.uid()) and status = 'submitted'
  returning contract_id into v_contract;
  if v_contract is null then
    raise exception 'Deze plaatsbeschrijving is al verwerkt of niet meer geldig.' using errcode = 'P0001';
  end if;

  insert into public.inspections (contract_id, type, overview_photo_urls)
  values (v_contract, p_type, coalesce(array(select jsonb_array_elements_text(coalesce(p_photo_urls, '[]'::jsonb))), '{}'))
  returning id into v_inspection;

  insert into public.inspection_items (inspection_id, category, item_name, condition, key_count, meter_value, meter_unit, photo_url)
  select v_inspection, i->>'category', i->>'itemName', i->>'condition',
         (i->>'keyCount')::int, (i->>'meterValue')::numeric, i->>'meterUnit', i->>'photoUrl'
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) i;

  return v_inspection;
end;
$$;
revoke all on function public.approve_inspection_token(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.approve_inspection_token(uuid, text, jsonb, jsonb) to authenticated;

create or replace function public.reject_inspection_token(p_token_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old public.inspection_tokens%rowtype;
  v_new uuid;
begin
  -- A rejected submission is not kept: AVG data minimisation, and the student fills in a fresh link.
  update public.inspection_tokens
     set status = 'rejected', reviewed_at = now(), student_items = null, student_photo_urls = null
   where id = p_token_id and owner_id = (select auth.uid()) and status = 'submitted'
  returning * into v_old;
  if v_old.id is null then
    raise exception 'Deze plaatsbeschrijving is al verwerkt of niet meer geldig.' using errcode = 'P0001';
  end if;
  insert into public.inspection_tokens (contract_id, property_id, owner_id, landlord_items)
  values (v_old.contract_id, v_old.property_id, v_old.owner_id, v_old.landlord_items)
  returning token into v_new;
  return v_new;
end;
$$;
revoke all on function public.reject_inspection_token(uuid) from public, anon;
grant execute on function public.reject_inspection_token(uuid) to authenticated;

-- Tokens already reviewed before this migration.
update public.inspection_tokens set student_items = null, student_photo_urls = null
where status in ('approved', 'rejected') and (student_items is not null or student_photo_urls is not null);

-- 4. Fetch the Statbel gezondheidsindex monthly (Statbel publishes at the end of each month).
--    Before running this, a person stores the shared secret twice (never in this file):
--      select vault.create_secret('<secret>', 'sync_health_index_secret');   -- SQL Editor
--      npx supabase secrets set SYNC_HEALTH_INDEX_SECRET=<secret>            -- edge function
-- shortcut: the project URL is fixed here; a staging project needs its own copy of this schedule.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.unschedule('sync-health-index') where exists (select 1 from cron.job where jobname = 'sync-health-index');
select cron.schedule(
  'sync-health-index',
  '0 6 3 * *',
  $job$
  select net.http_post(
    url := 'https://fimwpuleixpoznryuzvg.supabase.co/functions/v1/sync-health-index',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sync-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_health_index_secret')
    ),
    body := '{}'::jsonb
  );
  $job$
);
