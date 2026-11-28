-- Integrity and tenant-isolation hardening before the first customer (review 2026-11-28).
-- Live data was checked first: no duplicate contracts, no over-full rooms, no duplicate room numbers,
-- no null statuses and no contract with two active student links.

-- 1. Contracts may only point at students of the same landlord (also the second student, also on update).
drop policy if exists "Users can insert own contracts" on public.contracts;
create policy "Users can insert own contracts" on public.contracts for insert to authenticated
with check (
  exists (select 1 from public.rooms r join public.properties p on p.id = r.property_id
          where r.id = contracts.room_id and p.owner_id = (select auth.uid()))
  and exists (select 1 from public.students s where s.id = contracts.student_id and s.owner_id = (select auth.uid()))
  and (contracts.second_student_id is null
       or exists (select 1 from public.students s where s.id = contracts.second_student_id and s.owner_id = (select auth.uid())))
);

drop policy if exists "Users can update own contracts" on public.contracts;
create policy "Users can update own contracts" on public.contracts for update to authenticated
using (
  exists (select 1 from public.rooms r join public.properties p on p.id = r.property_id
          where r.id = contracts.room_id and p.owner_id = (select auth.uid()))
)
with check (
  exists (select 1 from public.rooms r join public.properties p on p.id = r.property_id
          where r.id = contracts.room_id and p.owner_id = (select auth.uid()))
  and exists (select 1 from public.students s where s.id = contracts.student_id and s.owner_id = (select auth.uid()))
  and (contracts.second_student_id is null
       or exists (select 1 from public.students s where s.id = contracts.second_student_id and s.owner_id = (select auth.uid())))
);

-- 2. Student links may only be made for your own contract and property.
drop policy if exists "Users can insert own inspection tokens" on public.inspection_tokens;
create policy "Users can insert own inspection tokens" on public.inspection_tokens for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.contracts c join public.rooms r on r.id = c.room_id
              where c.id = inspection_tokens.contract_id and r.property_id = inspection_tokens.property_id)
  and exists (select 1 from public.properties p where p.id = inspection_tokens.property_id and p.owner_id = (select auth.uid()))
);
drop policy if exists "Users can update own inspection tokens" on public.inspection_tokens;
create policy "Users can update own inspection tokens" on public.inspection_tokens for update to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.properties p where p.id = inspection_tokens.property_id and p.owner_id = (select auth.uid()))
);

-- 3. Removing the second student of a double room keeps the first student's signed contract.
alter table public.contracts drop constraint if exists contracts_second_student_id_fkey;
alter table public.contracts add constraint contracts_second_student_id_fkey
  foreign key (second_student_id) references public.students(id) on delete set null;

-- 4. Constraints the client already assumed.
update public.contracts set status = 'draft' where status is null;
alter table public.contracts alter column status set default 'draft';
alter table public.contracts alter column status set not null;
alter table public.rooms drop constraint if exists rooms_property_room_number_key;
alter table public.rooms add constraint rooms_property_room_number_key unique (property_id, room_number);
alter table public.contracts drop constraint if exists contracts_room_year_student_key;
alter table public.contracts add constraint contracts_room_year_student_key unique (room_id, school_year, student_id);
create unique index if not exists inspection_tokens_one_active_per_contract
  on public.inspection_tokens (contract_id) where status in ('pending', 'submitted');

-- 5. Room capacity in people (studio/single 1, double 2), checked under a row lock so two tabs cannot both win.
create or replace function public.enforce_room_capacity()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_type text;
  v_taken int;
  v_cap int;
begin
  select room_type into v_type from public.rooms where id = new.room_id for update;
  v_cap := case when v_type = 'double' then 2 else 1 end;
  select coalesce(sum(1 + (c.second_student_id is not null)::int), 0) into v_taken
  from public.contracts c
  where c.room_id = new.room_id and c.school_year = new.school_year and c.id <> new.id;
  if v_taken + 1 + (new.second_student_id is not null)::int > v_cap then
    raise exception 'Deze kamer is al volzet voor schooljaar %.', new.school_year using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists contracts_room_capacity on public.contracts;
create trigger contracts_room_capacity
  before insert or update of room_id, school_year, second_student_id on public.contracts
  for each row execute function public.enforce_room_capacity();

-- 6. Indexes on foreign keys used in deletes and lookups.
create index if not exists contracts_second_student_id_idx on public.contracts (second_student_id);
create index if not exists inspection_tokens_property_id_idx on public.inspection_tokens (property_id);
create index if not exists inspection_templates_property_id_idx on public.inspection_templates (property_id);
drop index if exists public.idx_inspection_tokens_token;

-- 7. Only images, at most 10 MB, in the photo buckets (the app sends ~1600px JPEGs).
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id in ('student-photos', 'inspection-photos');

-- 8. Approving a student submission in one transaction: token, inspection and items together or not at all.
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
     set status = 'approved', reviewed_at = now()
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

-- 9. Rejecting gives the student a fresh link in the same transaction.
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
  update public.inspection_tokens
     set status = 'rejected', reviewed_at = now()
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
