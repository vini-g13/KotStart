-- Handtekeningen bewaren (audit F02): tot nu leefden ze enkel in React-state, dus een reload tussen
-- tekenen en versturen gaf een contract zonder handtekening. Nu: PNG in een private bucket, verwijzing op het contract.
-- Additief en idempotent; de app valt terug op het oude gedrag zolang deze migratie niet is toegepast.

alter table public.contracts
  add column if not exists landlord_signature_url text,
  add column if not exists student_signature_url text;

comment on column public.contracts.landlord_signature_url is 'storage://contract-signatures/<owner>/<contract>/<file>.png';
comment on column public.contracts.student_signature_url is 'storage://contract-signatures/<owner>/<contract>/<file>.png (student of voogd)';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contract-signatures', 'contract-signatures', false, 524288, array['image/png'])
on conflict (id) do update set public = false, file_size_limit = 524288, allowed_mime_types = array['image/png'];

-- Enkel de eigenaar, in zijn eigen map (eerste mapnaam = auth.uid()).
drop policy if exists "Owners can read contract signatures" on storage.objects;
create policy "Owners can read contract signatures"
on storage.objects for select to authenticated
using (bucket_id = 'contract-signatures' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Owners can upload contract signatures" on storage.objects;
create policy "Owners can upload contract signatures"
on storage.objects for insert to authenticated
with check (bucket_id = 'contract-signatures' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Owners can delete contract signatures" on storage.objects;
create policy "Owners can delete contract signatures"
on storage.objects for delete to authenticated
using (bucket_id = 'contract-signatures' and (storage.foldername(name))[1] = auth.uid()::text);
