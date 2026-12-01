# Google-login instellen voor KotStart

Voor Vincent. Reken op een halfuur. De code in de app is klaar: de knop "Verder met Google" verschijnt zodra stap 6 gedaan is.

Wat je nodig hebt: toegang tot de mailbox contact@kotstart.be, je login voor Supabase (organisatie AV Solutions) en voor Railway.

## 1. Google-account voor KotStart

1. Open een privévenster en ga naar <https://accounts.google.com/signup>.
2. Voornaam: `KotStart`. Achternaam laat je leeg.
3. Geboortedatum en gender vul je zelf in.
4. Kies **Je bestaande e-mailadres gebruiken** en vul `contact@kotstart.be` in. Er is geen Gmail-adres nodig.
5. Vul de code in die Google naar contact@kotstart.be stuurt, en kies een sterk wachtwoord. Bewaar het in een wachtwoordmanager.
6. Zet daarna tweestapsverificatie aan via <https://myaccount.google.com/security>. Dit account beheert straks de login van al jullie klanten.

## 2. Project in Google Cloud

1. Ga, ingelogd als contact@kotstart.be, naar <https://console.cloud.google.com/projectcreate>.
2. Projectnaam: `KotStart`. Organisatie: geen. Klik **Create**.
3. Controleer bovenaan in de balk dat project KotStart geselecteerd is.

Google Cloud vraagt hiervoor geen betaalgegevens. Vraagt het scherm toch om een creditcard, stop dan en laat het weten.

## 3. Toestemmingsscherm (Google Auth Platform)

Ga naar <https://console.cloud.google.com/auth/overview> en klik **Get started**.

| Veld | Waarde |
|---|---|
| App name | `KotStart` |
| User support email | `contact@kotstart.be` |
| Audience | **External** |
| Contact information | `contact@kotstart.be` |

Vink het akkoord met de Google API Services User Data Policy aan en klik **Create**.

Vul daarna onder **Branding** aan:

| Veld | Waarde |
|---|---|
| Application home page | `https://kotstart.be` |
| Application privacy policy link | `https://app.kotstart.be/privacy` |
| Application terms of service link | `https://app.kotstart.be/voorwaarden` |
| Authorized domains | `kotstart.be` en `fimwpuleixpoznryuzvg.supabase.co` |

Een logo laat je voorlopig weg. Met een logo moet Google het merk eerst laten controleren, en dat duurt dagen.

Onder **Data Access** voeg je geen extra scopes toe. KotStart vraagt alleen e-mail, naam en openid. Daar is geen verificatie door Google voor nodig.

Onder **Audience** klik je **Publish app** en bevestig je. Anders kunnen alleen testgebruikers inloggen.

## 4. OAuth-client

1. Ga naar **Clients** en klik **Create client**.
2. Application type: **Web application**. Name: `KotStart app`.
3. Authorized JavaScript origins: `https://app.kotstart.be`
4. Authorized redirect URIs: `https://fimwpuleixpoznryuzvg.supabase.co/auth/v1/callback`
5. Klik **Create**. Google toont een **Client ID** en een **Client secret**. Laat dit venster open voor stap 5.

Het client secret is geheim. Zet het nergens anders dan in Supabase: niet in de code, niet in Railway, niet in een chat.

## 5. Google aanzetten in Supabase

1. Ga naar <https://supabase.com/dashboard/project/fimwpuleixpoznryuzvg/auth/providers> en klik **Google**.
2. Zet **Enable Sign in with Google** aan.
3. Plak de Client ID in **Client IDs** en het secret in **Client Secret (for OAuth)**.
4. Laat **Skip nonce checks** uit en klik **Save**.

De Site URL (`https://app.kotstart.be`) en de redirect-lijst staan al goed. Die zijn op 28 november 2026 ingesteld.

## 6. De knop tonen in de app

In een terminal in de repo, ingelogd bij Railway:

```powershell
railway variables --service "KotStart PWA" --set "VITE_GOOGLE_AUTH=true"
```

```powershell
railway up --service "KotStart PWA" --ci
```

De variabele wordt bij de build in de app gebakken, dus zonder nieuwe deploy verschijnt de knop niet.

Zet daarna op de landingpage (`landing/index.html`, vraag "Werkt KotStart ook op mijn computer?") de zin terug: "Inloggen kan met e-mail en wachtwoord of met je Google-account." Deploy de landing met `railway up landing --path-as-root --service "KotStart Landingpage" --ci`.

## 7. Testen

1. Open <https://app.kotstart.be/login> in een privévenster.
2. Klik **Verder met Google** en log in met een gewoon Google-account (niet contact@kotstart.be).
3. Google toont "KotStart wil toegang tot..." met jullie privacy- en voorwaardenlinks.
4. Na akkoord kom je op het dashboard terecht. In Supabase › Authentication › Users staat de nieuwe gebruiker met provider Google.

Gaat het mis met `redirect_uri_mismatch`, vergelijk dan de redirect-URI uit stap 4 letter voor letter. Er mag geen `/` achter `callback` staan.

## Google-knop op ons eigen domein (geen Supabase-adres in het Google-scherm)

Met `VITE_GOOGLE_CLIENT_ID` gebruikt de app de eigen knop van Google (Google Identity Services), en logt hij via `signInWithIdToken` in bij Supabase. Het Google-scherm noemt dan `app.kotstart.be` in plaats van `…supabase.co`.

1. Google Cloud Console → Credentials → de Web OAuth-client → **Authorized JavaScript origins**: voeg `https://app.kotstart.be` toe (en eventueel `https://kotstart-production.up.railway.app`).
2. Supabase → Authentication → Providers → Google: zorg dat deze Client ID bij **Client IDs** staat (dezelfde client volstaat).
3. Railway: `railway variables --service "KotStart PWA" --set "VITE_GOOGLE_CLIENT_ID=<client-id>.apps.googleusercontent.com"` en opnieuw deployen. De Dockerfile geeft deze build-arg door.

Laadt het script van Google niet (geblokkeerd, offline), dan valt de knop terug op de oude redirect-login.
