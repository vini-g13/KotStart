-- save_landlord_profile met een leeg IBAN-veld wiste het opgeslagen IBAN
-- (iban_encrypted werd null). Een leeg veld laat het bestaande IBAN nu staan.
-- Signatuur en rechten blijven gelijk aan 20261101120000.

create or replace function public.save_landlord_profile(
  p_first_name text,
  p_last_name text,
  p_street text,
  p_number text,
  p_postal_code text,
  p_city text,
  p_phone text,
  p_email text,
  p_iban_country text,
  p_iban text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_encrypted bytea;
begin
  if v_user_id is null then
    raise exception 'Niet ingelogd' using errcode = '42501';
  end if;

  if coalesce(p_iban, '') <> '' then
    v_encrypted := extensions.pgp_sym_encrypt(
      p_iban,
      (select ds.decrypted_secret from vault.decrypted_secrets ds where ds.name = 'iban_encryption_key')
    );
  end if;

  insert into public.landlord_profiles as lp (
    owner_id, first_name, last_name, street, number, postal_code,
    city, phone, email, iban_country, iban_encrypted, updated_at
  )
  values (
    v_user_id, p_first_name, p_last_name, p_street, p_number, p_postal_code,
    p_city, p_phone, p_email, p_iban_country, v_encrypted, now()
  )
  on conflict (owner_id) do update set
    first_name = excluded.first_name,
    last_name = excluded.last_name,
    street = excluded.street,
    number = excluded.number,
    postal_code = excluded.postal_code,
    city = excluded.city,
    phone = excluded.phone,
    email = excluded.email,
    iban_country = excluded.iban_country,
    iban_encrypted = coalesce(excluded.iban_encrypted, lp.iban_encrypted),
    updated_at = now();
end;
$$;
