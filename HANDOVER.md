# KotStart handover

Last updated: 2026-11-28. This file is the single starting point for anyone (person or agent) taking over. Read it top to bottom once; every path is relative to the repo root unless it starts with `C:\`.

## 1. What KotStart is

A Flemish-language PWA for student landlords ("kotbazen"): rental contracts under the Vlaams Woninghuurdecreet, move-in/move-out inspections ("plaatsbeschrijving") with photos that students can fill in themselves via a link, rent indexation at renewal, on-screen signing, PDFs by mail.

Two deliverables live in this repo:

| Part | Folder | Stack | Served by |
|---|---|---|---|
| App | `src/`, `public/`, `index.html` | React 18 + Vite + TS + Tailwind, Supabase | `server.js` (Node, hardened static server) via `Dockerfile` |
| Landing page | `landing/` | Plain HTML/CSS/JS, GSAP 3.12.5 + ScrollTrigger, Lenis | Static (see section 6) |

## 2. Accounts and environments

| What | Where | Notes |
|---|---|---|
| Git | `https://github.com/vini-g13/KotStart.git` | Work branch: `frontend-voorzet`. Nothing pushed or merged from this round yet. |
| Supabase | project ref `fimwpuleixpoznryuzvg` (AV Solutions) | Auth, Postgres with RLS, Storage, Edge Functions. Older refs in old docs are dead. |
| Railway | project `KotStart`, account Vini G (GitHub login `vincentgrobben13`) | Two services planned: app and landing. Domains on `kotstart.be` are already attached. |
| Mail | Resend, via Edge Function `send-contract-email` | Sender and DNS need a final check on the production domain. |

Secrets are never in the repo. Env vars: see `.env.example` (app build args: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DEMO_MODE`).

## 3. Run it locally

```powershell
npm ci
$env:VITE_DEMO_MODE='true'; npx vite --port 5180   # app with mock data, no Supabase, auto-login
npx http-server landing -p 5599 -c-1                 # landing page
```

- Demo mode (`VITE_DEMO_MODE=true`) uses `src/lib/mockData.ts` and a demo user. The landlord profile lives in localStorage key `kotstart_landlord_profile`; contracts need a complete profile (incl. IBAN).
- Quality gate: `npx tsc --noEmit -p .`, `npm run lint`, `npx vitest run`, `npm run build`.
- Screenshots of every app screen (mobile + desktop): `node C:\ks\tools\shots\shots.mjs <outDir>` (Playwright, uses the local Chromium 1248). Landing scroll samples: `node C:\ks\tools\shots\land.mjs <outDir>`.

## 4. Design direction (decided)

- **App: the original look stays.** The owner tried a redesign (flat limewash, Archivo) and preferred the original. Keep:
  - Bricolage Grotesque;
  - pastel gradient backgrounds with frosted panels;
  - indigo accent `#6366f1` / `#4f46e5`;
  - green/blue/purple action icons;
  - drawer + top bar.

  Only refine: spacing, contrast, states, copy, touch targets, safe areas. The discarded redesign is kept as a patch in `C:\ks\backup\2026-11-28-designronde`. `DESIGN.md` describes that redesign and is **not** the current direction.
- Landing: limewash `#edece8`, ink `#16233a`, brass `#c9973b` on the one primary button, font **Bricolage Grotesque** (same as the app). Playbook: personal skill `landing-page-craft` (`C:\Users\ArryaWillems\.claude\skills\landing-page-craft\SKILL.md`).
- UX laws the owner insists on: Hick, Fitts, 60-30-10, Von Restorff, aesthetic-usability, peak-end, Doherty. Avoid AI tells (list in `DESIGN.md` and the skill).
- Facts for marketing copy: no price yet ("Gratis beginnen"), no social proof yet (never invent stats, logos or quotes), the Vlaams Woninghuurdecreet may be named.

## 5. State of the work (2026-11-28)

**Landing (`landing/`): done, pending owner approval.**
- Hero: big cut-out door (`assets/door-cut.webp`), limewash texture, one brass CTA.
- Scroll: the door glides onto frame 1 of a scroll-scrubbed video (`assets/door/f_###.webp` + `manifest.json`). Light floods in and a sentence reveals word by word. The first app screen grows out of the door into the product-tour phone.
- Sections: product tour, "zonder/met", the school year, install, FAQ, send-off. Dark and white sections slide up as rounded panels.
- Door video sharpening: frames are being upscaled with Real-ESRGAN x4plus (`C:\ks\tools\esrgan`). When `out73` has 73 PNGs, run `python -I C:\ks\tools\esrgan\post.py C:\ks\tools\esrgan\out73 C:\ks\repo\landing\assets\door` and set `width`/`height` in `landing/assets/door/manifest.json` to 1920/1080 (`doorBox` stays).
- Links to the app (`/login`) must point to the app domain once the domains are final (section 6).

**App (`src/`): original UI restored, production round running** (workflow `wf_0581d826-687`). Steps:
1. audit (UX, security, readiness)
2. lead plan
3. three fix groups in parallel
4. verify (gate, screenshots in `C:\ks\tools\shots\prod` compared with `orig`, adversarial security check)

If it was interrupted, resume it with the Workflow tool (`resumeFromRunId`). Already on top of the original:
- data-layer security (K2, K3, K4, H5);
- the contract mail passes `contract.id`;
- the dashboard shows the "vul je profiel aan" prompt on first visit, and the account page returns there once the profile is complete.

**Security** (review: `C:\ks\KotStart-review.md`, section numbers there):
- In code now: K1 path traversal fix and security headers in `server.js`; K2 mail relay locked to `contractId` plus a per-user limit; K3 HTML escaping of photo URLs in PDFs.
- To verify: K4 (deleting a contract must not delete a student still used by a renewal).
- Still open: regression tests for K1-K4, RLS review of all migrations, Supabase dashboard settings (open signup, email confirmation, redirect allow-list), Cloudflare settings.

### Round 2026-11-28 (afternoon): done, not committed

The production workflow `wf_0581d826-687` stopped on the spend limit after the UX and security audits; the readiness audit never ran. Findings were fixed by hand:
- Student link works again. The page POSTs the token (the function rejects GET) with anon `apikey`/`Authorization` headers.
- All three photo inputs go through `resizeImage`, so uploads are downscaled JPEG and SVG can't get through (audit F2, F8).
- Self-hosted Bricolage via `@fontsource-variable/bricolage-grotesque`. The CSP blocked Google Fonts in production. The unused Archivo package is removed.
- Mail sender fallback is `noreply@kotstart.be` (was another company's domain). The Cloudcast text on the login page is gone.
- Login screen makeover in the app style. The Google button only shows with `VITE_GOOGLE_AUTH=true`, and it gets a "Laatst gebruikt" badge.
- Landing CTAs point to `https://app.kotstart.be/login`.
- Gate: tsc, lint, 246/246 tests, build all green.

**Still open from the audits, most important first:**
1. Signatures are not persisted. Only the status is saved (UX F02, critical).
2. Inspection answers and photos live only in React state, so a refresh loses them (F04).
3. Safe areas in the app shell (F05).
4. Focus rings, contrast and touch targets (F06-F08).
5. send-contract-email recipient check (sec F4).
6. sync-health-index has no auth (F7).
7. The dashboard items D1-D8.

**Railway:** the CLI is logged in as Vini G, and the repo is linked to project KotStart / production / service "KotStart PWA".
- Service "KotStart PWA": `app.kotstart.be`.
- Service "KotStart Landingpage": `kotstart.be` + `www`.
- **Deployed 2026-11-28 13:30-13:40** (owner approved):
  - Railway "KotStart PWA" deploys with `railway up --service "KotStart PWA"`. `.dockerignore` lets `supabase/functions/_shared/validation.ts` through, because `src/lib/data.ts` imports it.
  - Railway "KotStart Landingpage" deploys with `railway up landing --path-as-root --service "KotStart Landingpage"`. It is a Railpack static site, and `landing/.railwayignore` keeps the unused renders out.
  - Supabase: migrations `20261127120000` and `20261127120100` were applied with `supabase db query -f`. Never use `db push`, because older migrations were applied by hand.
  - Supabase: the Edge Functions `inspection-token-validate`/`-submit` (`--no-verify-jwt`) and `send-contract-email` are at v6.
  - Supabase: the secret `ALLOWED_ORIGIN` is `https://app.kotstart.be,https://kotstart-production.up.railway.app`. The first entry builds the delegation links.
- Login artwork: `public/art/login-room.webp`, generated with Higgsfield Nano Banana Pro (free trial, website only). The original is in `C:\ks\tools\art`.
- Still not committed: everything is on `frontend-voorzet` in the working tree only.

**Secrets:** `.env` (gitignored) lists every key with where to find it. The owner fills it in.

## 6. Deploy plan (Railway)

Target: two services in one Railway project.

| Service | Root | Build | Domain |
|---|---|---|---|
| app | repo root | `Dockerfile` + `railway.json` (healthcheck `/healthz`) | `app.kotstart.be` (proposed) |
| landing | `landing/` | static | `kotstart.be` + `www` redirect |

After the domains are final:
- Supabase: Auth → URL configuration: site URL = app domain; add it to the redirect allow-list.
- Edge Function secret `ALLOWED_ORIGIN` = app domain.
- Landing CTAs point to `https://<app domain>/login`.

Google login (optional):
1. Google Cloud console: OAuth client (web). Authorized redirect URI = `https://fimwpuleixpoznryuzvg.supabase.co/auth/v1/callback`.
2. Supabase → Auth → Providers → Google: paste client ID and secret.
3. The app already calls `signInWithOAuth({ provider: 'google' })`.

## 7. Rules for whoever continues

- Never commit, push or deploy without the owner's explicit yes. Work on `frontend-voorzet`.
- No self-hosting of Supabase. Do not buy plans or credits.
- Passwords and logins are entered by the owner, never by an agent.
- Copy in Flemish Dutch, the product's own words. No made-up numbers, logos or quotes.
