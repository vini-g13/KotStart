-- Scale: a bare auth.uid() in an RLS policy is evaluated for every row; wrapped in (select ...) Postgres
-- evaluates it once per query (Supabase advisor "auth_rls_initplan"). Same rules, only faster on big tables.
-- Rewrites every public policy that still has a bare call; policies already wrapped are left alone.
do $$
declare
  p record;
  bare constant text := '(?<!SELECT )auth\.uid\(\)';
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check from pg_policies
    where schemaname = 'public' and (qual ~ bare or with_check ~ bare)
  loop
    if p.qual ~ bare then
      execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename,
        regexp_replace(p.qual, bare, '(select auth.uid())', 'g'));
    end if;
    if p.with_check ~ bare then
      execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename,
        regexp_replace(p.with_check, bare, '(select auth.uid())', 'g'));
    end if;
  end loop;
end;
$$;
