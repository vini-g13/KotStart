-- AVG art. 5.1.e (opslagbeperking): dagelijkse opruiming van gegevens die we volgens de privacyverklaring
-- niet langer bewaren. Idempotent. De termijnen staan ook in src/lib/legal.ts (UNREVIEWED_SUBMISSION_DAYS).
--
-- 1. email_send_log: enkel nodig voor de uurlimiet. Tot nu werd het alleen opgeruimd als dezelfde verhuurder
--    opnieuw mailde, dus wie stopte met mailen hield zijn regels voor altijd.
-- 2. inspection_tokens 'submitted' die de verhuurder na 60 dagen nog niet beoordeelde: de inzending van de
--    student (items en foto's als base64) gaat weg. De verhuurder kan daarna een nieuwe link sturen.
-- 3. inspection_tokens 'pending' die al 30 dagen verlopen zijn: bevatten geen studentgegevens, maar hebben geen nut meer.

create or replace function public.purge_expired_personal_data()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.email_send_log
   where created_at < now() - interval '24 hours';

  delete from public.inspection_tokens
   where status = 'submitted'
     and submitted_at < now() - interval '60 days';

  delete from public.inspection_tokens
   where status = 'pending'
     and expires_at < now() - interval '30 days';
end;
$$;

revoke all on function public.purge_expired_personal_data() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;

select cron.unschedule('purge-expired-personal-data')
 where exists (select 1 from cron.job where jobname = 'purge-expired-personal-data');
select cron.schedule('purge-expired-personal-data', '17 3 * * *', $job$ select public.purge_expired_personal_data(); $job$);
