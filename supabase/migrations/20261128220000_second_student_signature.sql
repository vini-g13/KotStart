-- A double room has two tenants, so each signs (or their guardian, for a minor). Stored like the other signatures.
alter table public.contracts
  add column if not exists second_student_signature_url text;

comment on column public.contracts.second_student_signature_url is 'storage://contract-signatures/<owner>/<contract>/<file>.png (tweede student of diens voogd)';
