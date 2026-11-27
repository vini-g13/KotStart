# KotStart — Security Overzicht

Laatst geverifieerd: 2026-06-20
Omgeving: **staging** (Supabase project `bqlykafglpdumupesdsl`)

---

## 1. Row Level Security (RLS)

RLS is **ingeschakeld op alle 9 tabellen** in het `public` schema. Alle policies zijn beperkt tot de `authenticated` role — de `anon` role heeft **0 policies** en is volledig geblokkeerd.

| Tabel | SELECT | INSERT | UPDATE | DELETE |
|-------|--------|--------|--------|--------|
| `properties` | `owner_id = auth.uid()` | `owner_id = auth.uid()` | `owner_id = auth.uid()` | — *(bewust geen)* |
| `rooms` | via `properties` join | via `properties` join | via `properties` join | via `properties` join |
| `students` | `owner_id = auth.uid()` | `owner_id = auth.uid()` | `owner_id = auth.uid()` | `owner_id = auth.uid()` |
| `contracts` | via `rooms` → `properties` join | via `rooms` → `properties` + `students` join | via `rooms` → `properties` join | via `rooms` → `properties` join |
| `inspections` | via `contracts` → `rooms` → `properties` join | idem | — | idem |
| `inspection_items` | via `inspections` → `contracts` → `rooms` → `properties` join | idem | — | idem |
| `landlord_profiles` | `owner_id = auth.uid()` | `owner_id = auth.uid()` | `owner_id = auth.uid()` | `owner_id = auth.uid()` |
| `school_years` | `owner_id = auth.uid()` | `owner_id = auth.uid()` | `owner_id = auth.uid()` | `owner_id = auth.uid()` |
| `inspection_templates` | `owner_id = auth.uid()` | `owner_id = auth.uid()` | `owner_id = auth.uid()` | `owner_id = auth.uid()` |

**Opmerking:** `properties` heeft bewust geen DELETE policy om te voorkomen dat panden met actieve contracten per ongeluk verwijderd worden.

---

## 2. Storage Policies

Beide buckets (`student-photos`, `inspection-photos`) hebben volledige CRUD-policies, beperkt tot de eigen folder (`storage.foldername(name)[1] = auth.uid()`).

| Bucket | SELECT | INSERT | UPDATE | DELETE |
|--------|--------|--------|--------|--------|
| `student-photos` | eigen folder | eigen folder | eigen folder | eigen folder |
| `inspection-photos` | eigen folder | eigen folder | eigen folder | eigen folder |

Alleen `authenticated` users — geen `anon` toegang tot storage.

---

## 3. IBAN Encryptie (pgcrypto + Vault)

| Onderdeel | Status |
|-----------|--------|
| `pgcrypto` extensie | v1.3 actief |
| Vault secret `iban_encryption_key` | aangemaakt 2026-06-20 |
| RPC `save_landlord_profile` | aanwezig — versleutelt IBAN bij opslaan |
| RPC `get_landlord_profile` | aanwezig — ontsleutelt IBAN bij ophalen |

De frontend gebruikt `supabase.rpc()` calls in plaats van directe tabel-toegang voor landlord profiles.

**Let op bij productie-deployment:** de IBAN encryptie draait alleen op staging. Bij deployment naar productie (`tsieqsxzjrfnevcrbswg`) moeten de volgende stappen handmatig worden uitgevoerd:
1. `pgcrypto` extensie activeren
2. IBAN encryptie migratie uitvoeren
3. Vault secret `iban_encryption_key` aanmaken (met nieuwe sleutel)
4. RPC functies `save_landlord_profile` en `get_landlord_profile` deployen

---

## 4. Git & Secrets

| Item | Status |
|------|--------|
| `.mcp.json` (bevat Supabase PAT) | uit git tracking, in `.gitignore` (regel 10) |
| `.env` / `.env.*` | in `.gitignore`, niet getrackt |
| `.env.example` | wel getrackt (bevat geen echte waarden) |

---

## 5. JWT / Auth (Supabase)

- Supabase geeft bij login een JWT als access token: `sub` = user id, `role` = rol
- Access token verloopt standaard na 1 uur, refresh token is apart
- JWT payload is publiek leesbaar (ondertekend, niet versleuteld) — geen gevoelige data erin
- Supabase PAT (Management API / MCP) is een aparte statische token, niet te verwarren met user-session JWT

---

## 6. Nog open / aanbevelingen

| Item | Prioriteit | Toelichting |
|------|-----------|-------------|
| Asymmetrische JWT signing | medium | Instelling in Supabase dashboard (private key tekent, public key verifieert) |
| Rate limiting backend | hoog | Nog niet geimplementeerd; `slowapi` toevoegen aan eventuele eigen API endpoints |
| Edge Functions JWT verificatie | laag | Edge Functions draaien met service_role; bij eigen Edge Functions expliciet JWT verifieren |
| Nieuwe key-types (`sb_publishable` / `sb_secret`) | laag | Oude `anon`/`service_role` keys worden eind 2026 verwijderd door Supabase |
| Productie IBAN encryptie | blokkerend voor launch | Zie sectie 3 hierboven |
