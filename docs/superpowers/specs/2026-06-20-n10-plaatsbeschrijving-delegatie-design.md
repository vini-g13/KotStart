# N10 — Plaatsbeschrijving uitbesteden aan student

**Datum:** 2026-06-20
**Status:** Design goedgekeurd, implementatieplan volgt
**Branch:** `staging`
**Cluster:** F (Plaatsbeschrijving uitbesteden & indexatie)

---

## Samenvatting

Verhuurders kunnen per pand instellen dat de plaatsbeschrijving (inspectie) wordt uitbesteed aan de student. De student ontvangt een unieke token-link (zonder account/login) en vult de plaatsbeschrijving zelfstandig in via een publieke pagina. Meterstanden (gas, elektriciteit, water) en sleutels worden altijd vooraf door de verhuurder ingevuld. Na invulling door de student keurt de verhuurder het resultaat goed of af. Bij goedkeuring wordt de data omgezet naar een volledige inspectie op het dashboard.

---

## Beslissingen (uit brainstorm)

| Vraag | Beslissing |
|-------|-----------|
| Instelling scope | Per pand (niet per student) |
| Toegangsmodel | Unieke token-link, geen account nodig |
| Link versturen | Automatisch per e-mail + verhuurder kan link kopiëren |
| Token geldigheid | Tot ingevuld, met maximale vervaldatum (30 dagen) |
| Na invulling student | Verhuurder keurt goed (review-gate) |
| Overzichtsfoto's | Student maakt ze (5-8 stuks, onderdeel van de uitbestede flow) |
| Meterstanden + sleutels | Verhuurder vult vooraf in bij het uitbesteden |
| Tussentijds opslaan | Nee — student vult alles in één sessie in |
| Technische aanpak | Aanpak A: Supabase Edge Functions + `inspection_tokens` tabel |

---

## Datamodel

### Nieuwe tabel: `inspection_tokens`

| Kolom | Type | Beschrijving |
|-------|------|-------------|
| `id` | UUID (PK) | Primary key |
| `token` | UUID (unique, indexed) | De token in de URL |
| `contract_id` | UUID (FK → contracts) | Welk contract |
| `property_id` | UUID (FK → properties) | Welk pand (gedenormaliseerd voor snelle lookup) |
| `owner_id` | UUID (FK → auth.users) | Verhuurder die het aanmaakte |
| `status` | text | `pending` → `submitted` → `approved` / `rejected` |
| `expires_at` | timestamptz | Vervaldatum (30 dagen na aanmaken) |
| `landlord_items` | jsonb | Meterstanden + sleutels die de verhuurder invulde |
| `student_items` | jsonb | Wat de student heeft ingevuld (null tot invulling) |
| `student_photo_urls` | text[] | Overzichtsfoto's van de student |
| `submitted_at` | timestamptz | Wanneer de student afrondde |
| `reviewed_at` | timestamptz | Wanneer de verhuurder keurde |
| `created_at` | timestamptz | Aanmaakdatum |

**RLS:** Alleen `authenticated` met `owner_id = auth.uid()`. Student-toegang gaat volledig via Edge Functions — geen directe tabel-toegang voor de `anon` role.

### Nieuw veld op `properties`

| Kolom | Type | Default | Beschrijving |
|-------|------|---------|-------------|
| `inspection_delegation` | text | `'together'` | `'together'` of `'delegate'` |

---

## Edge Functions

### `inspection-token-validate` (GET)

- Input: `token` (UUID, via URL parameter)
- Valideert: token bestaat, niet verlopen, status = `pending`
- Retourneert: pandnaam, kamernummer, studentnaam, inspectiecategorieën (zonder meters/sleutels)
- Geen auth vereist (publiek)

### `inspection-token-submit` (POST)

- Input: `token`, `student_items` (jsonb), `student_photo_urls` (text[])
- Valideert: token bestaat, niet verlopen, status = `pending`
- Update: `inspection_tokens.student_items`, `student_photo_urls`, `status` → `submitted`, `submitted_at`
- Stuurt e-mail naar verhuurder: "Plaatsbeschrijving ingevuld — bekijken & goedkeuren"
- Geen auth vereist (publiek)

### `inspection-token-create` (POST, authenticated)

- Input: `contract_id`, `landlord_items` (jsonb)
- Genereert token, slaat op in `inspection_tokens`
- Stuurt e-mail naar student met de link
- Retourneert: token URL + vervaldatum

---

## Flows

### Flow 1: Verhuurder stelt delegatie in (SettingsPage)

1. Verhuurder gaat naar Instellingen, kiest een pand
2. **Boven** de bestaande "Plaatsbeschrijving aanpassen" sectie staat een **aparte kaart** met een toggle:
   - `○ Samen met student` — verhuurder en student vullen de plaatsbeschrijving samen ter plaatse in (huidige flow, default)
   - `● Uitbesteden aan student` — student vult zelfstandig in via een persoonlijke link. Meterstanden & sleutels vul je altijd zelf in.
3. Instelling wordt opgeslagen als `inspection_delegation` op de `properties` tabel

### Flow 2: Verhuurder besteedt uit (via dashboard S-knop)

**Voorwaarde:** `inspection_delegation = 'delegate'` voor het betreffende pand.

1. Verhuurder klikt S-knop (startplaatsbeschrijving) op het dashboard
2. In plaats van de volledige inspectie-wizard, opent een scherm: **"Meterstanden & Sleutels"**
   - Elektriciteitsmeter (kWh), Gasmeter (m³), Watermeter (m³) — inputvelden
   - Sleutels — counter (min/plus, stuks)
   - Eventuele andere `meter`/`count`-type items uit de "Algemeen" categorie
3. Verhuurder klikt **"Verstuur naar student"**
4. Systeem:
   - Genereert een token via `inspection-token-create` Edge Function
   - Slaat de `landlord_items` op
   - Stuurt automatisch een e-mail naar de student (e-mailadres uit het contract)
5. Verhuurder ziet een bevestigingsscherm:
   - "Link verstuurd naar emma.janssen@student.ugent.be"
   - "Geldig tot: 20 juli 2026"
   - Link weergave + **"Link kopiëren"** knop
   - **"Terug naar dashboard"** knop

### Flow 3: Student vult in (publieke pagina)

**Route:** `/inspection/student/:token` (publiek, geen auth)

1. Student opent de link in de browser
2. Pagina toont:
   - KotStart logo
   - Pandnaam + kamernummer
   - Persoonlijke begroeting: "Hallo Emma, vul de plaatsbeschrijving in voor je kamer."
   - "Je verhuurder heeft de meterstanden al ingevuld."
3. Student doorloopt de inspectie-wizard:
   - Stappen: alleen de `condition`-categorieën (Keuken, Badkamer, Kamer, Inkom, + eventuele custom categorieën)
   - **Geen** "Algemeen" categorie (meters + sleutels zijn al ingevuld)
   - Laatste stap: overzichtsfoto's (5-8 stuks)
4. Student klikt **"Plaatsbeschrijving afronden"**
5. Data wordt verstuurd via `inspection-token-submit` Edge Function
6. Bevestigingsscherm: "Plaatsbeschrijving ingediend! Je verhuurder zal deze bekijken en goedkeuren. Je kunt dit venster sluiten."
7. Verhuurder ontvangt e-mail: "Emma heeft de plaatsbeschrijving ingevuld — bekijken & goedkeuren"

**Foutstatussen:**
- Token verlopen → "Deze link is verlopen. Neem contact op met je verhuurder."
- Token al gebruikt → "Deze plaatsbeschrijving is al ingevuld."
- Token niet gevonden → "Ongeldige link."

### Flow 4: Verhuurder reviewt en keurt goed/af

1. Verhuurder klikt op de **gearceerde S-knop** (status: `submitted`) op het dashboard
2. Opent een review-scherm met:
   - Alle categorieën die de student invulde, per item met conditie-chip
   - Foto's bij items met conditie "Slecht" of "Onbruikbaar"
   - Meterstanden + sleutels (door verhuurder ingevuld, read-only weergegeven)
   - Overzichtsfoto's (grid)
3. Twee knoppen onderaan:
   - **"Afwijzen"** (rood outline): `status` → `rejected`, nieuwe token gegenereerd, student krijgt e-mail met nieuwe link om opnieuw in te vullen. S-knop terug naar outline.
   - **"Goedkeuren"** (groen): `status` → `approved`, data wordt omgezet naar echte `inspection` + `inspection_items` records. S-knop wordt solid groen.

---

## Dashboard: S-knop visuele staten

De S-knop op `StudentRow` krijgt 3 visuele staten (i.p.v. de huidige 2):

| Visueel | Staat | Klik-actie |
|---------|-------|-----------|
| Outline groen | Niet gestart (of wacht op student, `pending`) | Start inspectie (samen-modus) of toont link/status (delegatie-modus) |
| Gearceerd/half-gevuld | Ter goedkeuring (`submitted`) | Opent review-scherm |
| Solid groen | Afgerond (`approved` of direct afgerond in samen-modus) | Opent inspectie-detailpagina |

**Samen-modus** (`inspection_delegation = 'together'`): werkt exact zoals nu — outline → solid na invullen. Geen tussenstand.

---

## Niet-delegeerbare items

Items in de "Algemeen" categorie met type `meter` of `count` worden **nooit** meegestuurd naar de student. Dit zijn:

- Elektriciteitsmeter (meter, kWh)
- Gasmeter (meter, m³)
- Watermeter (meter, m³)
- Sleutels (count)

Andere `condition`-type items in "Algemeen" (bijv. "Verwarming") worden wél meegestuurd naar de student.

De filtering is generiek op `item.type`: alle items met type `meter` of `count` zijn verhuurder-only. Custom categorieën met `condition`-items worden wel gedelegeerd.

---

## E-mails

### E-mail 1: Link naar student

- **Trigger:** Verhuurder klikt "Verstuur naar student"
- **Aan:** Student e-mailadres (uit contract)
- **Onderwerp:** "Vul je plaatsbeschrijving in — [pandnaam] kamer [nummer]"
- **Inhoud:** Persoonlijke begroeting, uitleg, link, vervaldatum

### E-mail 2: Notificatie naar verhuurder

- **Trigger:** Student rondt plaatsbeschrijving af
- **Aan:** Verhuurder e-mailadres
- **Onderwerp:** "Plaatsbeschrijving ingevuld — [studentnaam] kamer [nummer]"
- **Inhoud:** Student heeft ingevuld, link naar review-scherm in de app

### E-mail 3: Afwijzing naar student

- **Trigger:** Verhuurder wijst af
- **Aan:** Student e-mailadres
- **Onderwerp:** "Plaatsbeschrijving opnieuw invullen — [pandnaam] kamer [nummer]"
- **Inhoud:** Verhuurder heeft afgekeurd, nieuwe link om opnieuw in te vullen

---

## Bestandswijzigingen (verwacht)

| Bestand | Wijziging |
|---------|----------|
| `src/types/index.ts` | `InspectionToken` interface, `Property.inspectionDelegation` veld |
| `src/lib/data.ts` | Nieuwe functies: `createInspectionToken`, `getInspectionTokenStatus`, `reviewInspectionToken` |
| `src/lib/mockData.ts` | Rookmelder al verwijderd uit `DEFAULT_INSPECTION_CATEGORIES` |
| `src/pages/SettingsPage.tsx` | Nieuwe kaart bovenaan: delegatie-toggle per pand |
| `src/pages/InspectionNewPage.tsx` | Bij delegatie-modus: alleen meters/sleutels tonen, dan token genereren |
| `src/pages/InspectionStudentPage.tsx` | **Nieuw:** publieke student-pagina (wizard zonder meters/sleutels) |
| `src/pages/InspectionReviewPage.tsx` | **Nieuw:** review-scherm voor verhuurder |
| `src/pages/components/StudentRow.tsx` | Derde visuele staat (gearceerd) voor S-knop |
| `src/App.tsx` | Nieuwe routes: `/inspection/student/:token`, review-route |
| `supabase/migrations/` | `inspection_tokens` tabel + `inspection_delegation` kolom op `properties` |
| `supabase/functions/` | 3 Edge Functions: `inspection-token-create`, `inspection-token-validate`, `inspection-token-submit` |

---

## Buiten scope

- Tussentijds opslaan door student (besluit: één sessie)
- Student-accounts / login
- Eindplaatsbeschrijving delegatie (toekomstig — zelfde mechanisme herbruikbaar)
- PDF-generatie vanuit student-flow (komt in N6/N7)
- Push-notificaties (toekomstig)
