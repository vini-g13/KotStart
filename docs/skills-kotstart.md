# Skills voor KotStart: wat we gebruiken en wat niet

Stand 2026-11-28. Alle skills op deze pc zijn doorgelopen: 49 eigen (`~/.claude/skills`), 330 van de plugin ECC, 12 van ponytail, plus de Anthropic-skills en de officiële marketplace (62, grotendeels niet geïnstalleerd).

KotStart = React 18 + Vite + TS + Tailwind (PWA), Supabase (Postgres + RLS, Auth, Storage, Edge Functions in Deno), Node-server op Railway, statische landing met GSAP. Doel: verkoopbaar SaaS-product, sterk op telefoon, iPad en desktop.

## 1. Gebruiken we: kern

| Skill | Waarvoor bij KotStart | Wanneer |
|---|---|---|
| ponytail (+ ponytail-review, ponytail-audit) | Kleinste complete wijziging, geen bloat; repo-audit op bugs, security, wat weg kan | Altijd aan; audit één keer per ronde |
| security-audit (eigen) | Volledige audit app + Edge Functions + RLS | Security-ronde |
| ecc:security-review | Checklist bij auth, input, secrets, endpoints | Bij elke wijziging aan Edge Functions of data.ts |
| ecc:web-perimeter-owasp-2025-audit | Passieve check van app.kotstart.be en kotstart.be (headers, CSP, cookies) | Na deploy |
| ecc:postgres-patterns + agent ecc:database-reviewer | RLS-policies, indexen, SECURITY DEFINER-functies (F5, F6) | Security-ronde |
| ecc:database-migrations | Migraties veilig toevoegen (we gebruiken nooit `db push`) | Bij nieuwe migratie |
| ecc:production-audit | "Wat breekt in productie?" vóór launch | Voor de verkoop-launch |
| ecc:frontend-a11y + ecc:accessibility | Focus, labels, dialogen, contrast, touch targets (F06-F08, F15) | UI/UX-ronde |
| impeccable | Audit/polish van schermen: hiërarchie, states, spacing | UI/UX-ronde |
| ecc:make-interfaces-feel-better / emil-design-eng | Details: hit areas, randen, schaduwen, tekstwrap | UI/UX-ronde |
| apple-design | Sheets, swipe, safe areas, gevoel op iPhone/iPad | Mobiel/iPad-ronde |
| refero-design | Referenties voor dashboard-, wizard- en formulierpatronen | Voor elke herontwerp-beslissing |
| ecc:react-patterns / react-performance / react-testing | Hooks, error boundaries, Suspense; RTL-tests | App-werk |
| ecc:vite-patterns | PWA, env, chunking | Build/PWA |
| ecc:e2e-testing / ecc:browser-qa / ecc:click-path-audit | Playwright-flows: login → contract → handtekening → versturen | Gate vóór deploy |
| ecc:verification-loop / ecc:quality-gate | tsc, lint, vitest, build als vaste poort | Elke ronde |
| ecc:error-handling | Fout- en laadstatussen (F12, F13) | UI/UX-ronde |
| ecc:deployment-patterns / ecc:docker-patterns / ecc:canary-watch | Railway via Dockerfile, healthcheck, nakijken na deploy | Deploy |
| landing-page-craft (eigen) | Playbook van deze landing | Landingwerk |
| gsap-scrolltrigger / improve-animations / review-animations | Deur-scroll, tempo, mobiel = desktop | Landingwerk |
| humanizer | Copy zonder AI-toon (Vlaams) | Alle teksten |
| higgsfield-generate | Artwork (login, landing) | Alleen bij nieuw beeld |

## 2. Handig, af en toe

- **ecc:seo:** meta, structured data en sitemap voor kotstart.be vóór de launch.
- **ecc:mailtrap-email-integration:** alleen als we Resend ooit vervangen. Voor nu nee.
- **ecc:esign-field-placement:** niet nodig, want wij tekenen met de vinger op het scherm.
- **ecc:ui-demo:** een demovideo van de app, voor op de landing of voor verkoop.
- **ecc:marketing-campaign** en **ecc:market-research:** voor de launch, niet voor de code.
- **ecc:product-lens** en **ecc:intent-driven-development:** om features scherp te stellen met acceptatiecriteria.
- **frontend-design**, **taste-skill**, **redesign-skill**, **soft-skill** en **minimalist-skill:** alleen als richtingcheck. De app houdt zijn eigen stijl (zie HANDOVER §4), dus geen restyle.
- **design-md-library:** referenties van Linear en Stripe voor dashboarddichtheid.
- **logo-design:** als het merk (logo, favicon) nog herwerkt moet worden.
- **pick-ui-library:** alleen als er een echt gat is. Eerst wat al in de repo zit.
- **agents ecc:code-reviewer, ecc:react-reviewer, ecc:typescript-reviewer, ecc:security-reviewer, ecc:silent-failure-hunter:** een review na elke grote wijziging.

## 3. Niet voor KotStart

- **Andere stacks:** Django, Laravel, Rails, Spring/Quarkus/Java, Kotlin/Android, Swift, Flutter, Go, Rust, C++, C#/.NET, Perl, Vue/Nuxt, Angular, Next.js, NestJS, FastAPI, Prisma, MyBatis, MySQL, Redis, ClickHouse, Kubernetes, Terraform, Godot.
- **Andere domeinen:**
  - zorg (healthcare-*, hipaa);
  - logistiek, inkoop, energie en productie;
  - trading en crypto (trader-*, defi, evm, x402, ito-*, prediction-market);
  - wetenschap (scientific-*);
  - Bengaals en Yoruba;
  - netwerk en homelab;
  - Blender;
  - muziek- en videostijl (taste, taste-*, tasteforge, manim, remotion, video-editing, short-video).
- **Andere projecten van Arrya:** sip-development, career-apply, demo-sprint, rapid-frontend-prototyping (Etil), trader-*.
- **Agent- en harnessbeheer:** agent-*, autonomous-*, continuous-learning, config-gc, skill-*, ecc-*, dmux, devfleet, team-*, token-*, cost-*. Dat gaat over Claude zelf, niet over het product.
- **Social en outreach:** x-api, crosspost, social-publisher, investor-*, connections-optimizer. Later misschien, voor de marketing.
- **Stijlen die botsen met de afgesproken look:** brutalist-skill, stitch-skill, attio-design en gpt-tasteskill.

## 4. Ontbreekt nog (niet geïnstalleerd, wel beschikbaar)

- **claude-security** (officiële marketplace): `threat-model`, `attack-surface-analysis` en `ci-review`. Dit is de beste aanvulling voor de security-ronde, want het levert een threat model van Supabase, de tokens en de mail-relay. Installeren vraagt een configwijziging; eerst akkoord van de eigenaar.

## 5. Volgorde voor de SaaS-ronde

1. **Security:**
   - security-audit en claude-security:threat-model;
   - database-reviewer voor RLS;
   - fixes F4, F5, F6 en F7;
   - regressietests K1-K4.
2. **Data-integriteit:** handtekeningen naar Storage (F02) en de plaatsbeschrijving als concept bewaren (F04).
3. **UI/UX op drie formaten:**
   - impeccable-audit en frontend-a11y;
   - apple-design voor safe areas en sheets;
   - Playwright-screenshots op 390, 820 en 1280.
4. **Gate:**
   - verification-loop;
   - e2e-flows;
   - ponytail-review van de hele diff;
   - production-audit.
5. **Na deploy:** web-perimeter-owasp-2025-audit en canary-watch.
