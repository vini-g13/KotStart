# KotStart app design

This file covers the app (`src/`). The marketing site in `landing/` has its own styling and its own owner. Both share one brand world: ink `#16233a`, limewash `#edece8`, the Archivo typeface and the "door ajar" mark. Brass `#c9973b` belongs to the landing page only.

Mode: **Operate.** A kotbaas opens the app every week to finish a task: draw up a contract, do a plaatsbeschrijving, index the rent. Scanning speed, consistency and native mobile behaviour come before expression. The brand shows in precise details, not in decoration. Mobile is the main platform. Installed as a PWA it must feel like a native app.

Dark mode is out of scope for v1. Every colour is a token, so dark mode can be added later without touching components.

---

## 1. Tokens

### Colour

The existing `slate-*` classes are remapped from warm stone to a limewash-to-ink ramp. About 600 class usages then move into the new world without touching markup. New code should use the role names in the right-hand column.

| Token | Value | Tailwind | Role |
|---|---|---|---|
| canvas | `#edece8` | `bg-canvas` / `slate-100` | Page background (limewash) |
| surface | `#ffffff` | `bg-white` | Grouped sections, sheets, inputs |
| surface-sunk | `#f6f5f2` | `slate-50` | Pressed rows, read-only fields |
| line | `#dedcd6` | `slate-200` | Hairlines between rows, input borders |
| line-strong | `#c7c6c0` | `slate-300` | Secondary button border, dividers on white |
| ink-faint | `#9a9ea8` | `slate-400` | Placeholder, disabled text. Not for meaningful text |
| ink-muted | `#5c6478` | `slate-500` | Meta and timestamps (4.9:1 on canvas) |
| ink-soft | `#4a5368` | `slate-600` | Secondary text |
| ink-700 | `#343e52` | `slate-700` | Labels |
| ink-800 | `#222d42` | `slate-800` | |
| ink | `#16233a` | `ink` / `slate-900` | Headings, body text, selected border, dark panels |
| accent | `#2b4c7e` | `accent` | The one primary action, active tab, the "next step" text |
| accent-dark | `#1f3a63` | `accent-dark` | Pressed state of accent |
| accent-soft | `#e7edf5` | `accent-soft` | Selected option background, focus ring fill |
| success | `#2f6b46` on `#e6f0e9` | `green-700` / `green-50` | Signed, sent, done |
| warning | `#8a5a12` on `#f7edda` | `amber-800` / `amber-50` | Action needed |
| danger | `#a3392b` on `#f7e5e1` | `red-700` / `red-50` | Errors, overdue, destructive |
| scrim | `rgb(22 35 58 / 0.4)` | `bg-ink/40` | Dims the content behind a sheet |

The status colours only appear on small chips, dots, icons and error text. They never fill a large surface.

**60-30-10**

- **60%:** canvas plus white sections.
- **30%:** ink, in text, headings, the selected border and the login artwork panel.
- **10%:** accent, used for one filled primary button per screen, the active tab and the "Volgende stap" line on a row. If a screen has two accent-filled things, one of them is wrong.

### Type

**Typeface.** Archivo is self-hosted through `@fontsource-variable/archivo`, so it works offline in the PWA. Use the system sans stack as the fallback. Turn on `font-variant-numeric: tabular-nums` for amounts and dates.

**Weights.** Use 400, 500, 600 and 700. Use 700 only for the large title and the wizard question.

| Token | Size / line | Weight | Tracking | Use |
|---|---|---|---|---|
| title-lg | 30/36 mobile, 34/40 md+ | 700 | -0.02em | Page title (Overzicht, Panden, Profiel, a contract's name) |
| title-q | 26/32 | 700 | -0.015em | Wizard or onboarding question, max 2 lines, left-aligned |
| title-sec | 20/26 | 600 | -0.01em | Section title inside a page |
| row-title | 17/22 | 600 | 0 | List row title, sheet title |
| body | 16/24 | 400 | 0 | Body text and every input (16px stops iOS zoom) |
| body-sm | 15/20 | 400 | 0 | Secondary row line, helper text |
| meta | 13/18 | 500 | 0 | Timestamps, counts, chip text, legal links |
| tab | 11/14 | 500 | 0.01em | Bottom tab label |

Avoid sizes between these steps, and don't use uppercase kickers or eyebrows. Headings get `text-wrap: balance` and paragraphs get `text-wrap: pretty`.

### Spacing

The base unit is 4px. Use only these values: 4, 8, 12, 16, 20, 24, 32, 40, 56.

| Measure | Value |
|---|---|
| Page gutter | 16px on mobile, 24px on md+ |
| Gap between sections | 32px |
| Gap from section title to its content | 12px |
| List row height | 64–72px, padding 12px vertical and 16px horizontal |
| Settings or form row height | 52–56px |
| Content max width on desktop | 720px for forms and detail; full width for the overview list |

### Radius

| Tailwind | Value | Use |
|---|---|---|
| `rounded-lg` | 8px | Photo thumbnails, chips with text |
| `rounded-xl` | 10px | Buttons, inputs, segmented control |
| `rounded-2xl` | 14px | Inset grouped sections (the white blocks on canvas) |
| `rounded-3xl` | 24px | Top corners of bottom sheets |
| `rounded-full` | | Status chips, avatar tiles, the two sign-in buttons, the "Opnieuw" pill over a photo |

### Elevation

The UI is flat, and hairlines carry the structure. Shadows appear only in three places.

| Token | Value | Only on |
|---|---|---|
| `shadow-sheet` | `0 -1px 0 #dedcd6, 0 -12px 32px rgb(22 35 58 / 0.10)` | Bottom sheets, sticky footer when content scrolls under it |
| `shadow-menu` | `0 1px 2px rgb(22 35 58 / 0.08), 0 8px 24px rgb(22 35 58 / 0.12)` | Dropdowns, overflow menu |
| none | | Everything else, including cards, buttons and the action bar |

### Motion

Defined as CSS custom properties in `index.css` and mirrored as Tailwind `transitionTimingFunction` and `transitionDuration` keys.

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Default for everything that enters or responds |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | An element moving or morphing on screen (layout changes) |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | Bottom sheets |
| `--dur-press` | 140ms | Press scale |
| `--dur-fast` | 160ms | Colour, icon crossfade, chip state |
| `--dur-base` | 220ms | Expand or collapse, dropdown, step change |
| `--dur-sheet` | 280ms in, 200ms out | Sheets |
| `--dur-peak` | up to 900ms total | One-time celebrations only (onboarding done, contract sent) |

---

## 2. Motion rules

1. **Press.** Anything pressable gets `active:scale-[0.97]` with `transition: transform var(--dur-press) var(--ease-out)`. Do not use `translateY`.
2. **Hover.** Gate every hover style behind `@media (hover: hover) and (pointer: fine)` using the Tailwind variant `hoverable:`. Touch screens must never show a hover state that looks like a selection.
3. **Expand the same element; never swap it.** The email button grows into the email form. A timeline step grows into its confirmation. The onboarding badge grows into the final check through `layoutId`. Animate height with framer-motion `layout` or `clip-path`. Do not fade one block out and another in.
4. **Icon swaps crossfade with blur:** opacity 0 to 1, `filter: blur(4px)` to 0, `scale(0.9)` to 1, over 160ms. `PasswordInput` already does this and is the reference.
5. **Success is felt.** Use the shared `<SuccessPulse>`: the same button morphs to a check that draws in (stroke-dashoffset, 220ms), and the button pulses `scale 1 → 1.04 → 1` (240ms). Never use a text swap to "Opgeslagen" alone.
6. **Reveal with mass.** Entrances of meaningful content use a `clip-path: inset()` wipe or a short `translateY(8px)` plus opacity. Do not use plain fades for important reveals. Never start from `scale(0)`; start at 0.95 or higher.
7. **Stage to focus.** A sheet dims everything behind it to scrim. The rest of the page does not move.
8. **Rubber-band.** Let the document scroll natively, so iOS gives overscroll bounce and tap-status-bar-to-top. A sheet dragged past its top resists (damping), and a quick flick down dismisses it.
9. **Frequency rule.** Inspection ratings, tab switches and row taps get press feedback only, with no entrance animation. Onboarding done and contract sent get the most motion.
10. **Speed.** UI motion stays under 300ms. Never use `ease-in`. Exits are faster than entrances.
11. **Reduced motion.** Under `prefers-reduced-motion: reduce`, remove transforms and position changes, and keep opacity and colour transitions at 150ms. The success check still appears, but without the pulse. Do not use the global `0.01ms` kill. `MotionConfig reducedMotion="user"` stays.
12. **Doherty.** Respond within 400ms. Saves are optimistic: the UI updates first and rolls back with an error line if the call fails. Content that loads uses `.skeleton` blocks shaped like the real rows, never "Laden...".

---

## 3. Components

### Buttons

| Kind | Look | Rules |
|---|---|---|
| Primary (`.btn-primary`) | Accent fill, white 16/600 text, `rounded-xl` | 52px tall on mobile, full width in the bottom area. At most one per screen. The label names the action ("Contract aanmaken", "Laten ondertekenen", "Versturen naar student"). Never "OK" or "Verder" alone, and no trailing arrow. |
| Secondary (`.btn-secondary`) | White, 1px `line-strong` border, ink text | 48–52px. For the second choice next to a primary. |
| Ghost / text (`.btn-ghost`) | No border, accent or ink text | For "Terug", "Annuleren" and inline links. Hit area at least 44×44px through padding. |
| Destructive | White with danger text, inside a confirm sheet | The filled danger button exists only inside the `ConfirmSheet`. |
| Icon button | 44×44px hit area, 20–24px lucide icon, ink-soft | Always has an `aria-label`. |
| Disabled | `bg-slate-200 text-slate-400`, no opacity on accent | Prefer hiding a primary that does not apply yet over showing it disabled. If it stays, a one-line reason sits under it. |

Do not put an arrow or chevron inside an action button. A chevron appears only on a navigation row that opens a page, and even there leave it out when the row clearly opens something.

### Rows and lists

- Rows run full-bleed inside a white section with `divide-y divide-slate-200`. A white section on canvas is `rounded-2xl` on md+ and edge-to-edge on mobile.
- Row anatomy: an optional meta line (13px muted: room number, date), a title (17/600), and a status line. The status line holds one chip plus, when relevant, the next step in accent text.
- The whole row is tappable when it opens something. An extra button on a row exists only when that row needs action now.
- Do not use zebra striping, nest cards inside cards, or put a grey square tile behind an icon. Use an ink-tinted initials tile for a room (e.g. "K12") where an avatar would go.
- Group headers ("Wacht op jou", "In orde") are 13/600 ink-muted on canvas, with 16px gutter and 8px above the section.

### Forms

- Each field has a label above it (14/500 ink-700), an input 48px tall (`rounded-xl`, 1px `line`, 16px text) and helper or error text below it (13px).
- Focus shows a 2px accent outline plus an `accent-soft` ring. Errors use a red-700 border and say the problem and the fix: "Dit rekeningnummer klopt niet. Een Belgisch IBAN begint met BE en heeft 16 tekens."
- Long forms are split into steps of about 4 fields, each with a title-q heading.
- Save lives in a `StickyFooter`, which shows only when the form is dirty on edit screens and always in wizards. Its height is 52px button + 16px padding + `env(safe-area-inset-bottom)`, and the page gets equal bottom padding so no field ever sits behind it.
- Validation runs on blur and on submit, never per keystroke.

### Sheets

- Use `<Sheet>` (bottom sheet on mobile, centred dialog of max 480px on md+). It has a drag handle, a 17/600 title, content, and actions at the bottom. Background is scrim, and Escape or a tap on the scrim closes it.
- `<ConfirmSheet>` replaces every `window.confirm`. It has one sentence of consequence, a destructive or primary button and "Annuleren".
- `SignatureModal` uses the same sheet chrome.

### Navigation

- **Mobile tab bar.** It has 3 tabs: **Overzicht** `/`, **Panden** `/properties` and **Profiel** `/account`. Each tab has a 24px icon over an 11px label. The bar is 52px plus the safe area, has a 1px top hairline and a white background. The active tab is in accent; inactive tabs are ink at 55%. The tab bar shows only on the three tab roots.
- **Desktop.** The sidebar is always present, including on detail and wizard pages, and carries the same 3 items.
- **Detail pages** (contract, inspection, renew, settings). On mobile they have a sticky 52px header with a back control on the left (44px), the title in 17/600, and an optional overflow on the right. There is no tab bar. The primary action sits in the `StickyFooter`.
- **Wizards** (new contract, plaatsbeschrijving, onboarding). The header has a close or back control on the left. A segmented progress bar sits directly above the sticky footer. The footer holds "Terug" as ghost on the left and the named primary on the right.
- **Large-title header** on tab roots. On Overzicht the title is the property name, and tapping it opens the property switcher sheet. The school year sits under it as a small chip.
- **Create action.** It is a full-width primary in the `ActionBar` directly above the tab bar: "Nieuw contract" on Overzicht and "Nieuw pand" on Panden. It has no shadow, just a hairline on top. On desktop it moves to the top right of the page header.
- **Scroll.** The document scrolls. The header is `sticky top-0` and the tab bar is `fixed`. There are no nested `overflow-y-auto` containers for page content.
- `theme-color` and the manifest colours are `#edece8`, the same as the sticky header background, so there is no seam under the status bar.

### Badges and chips

- A status chip is `rounded-full`, 24px tall, 13/500 text, with a tinted background in the status colour. Use one chip per row at most.
- A neutral state, such as "Nog geen plaatsbeschrijving" when the row already shows its action, gets no chip at all.
- An "Actie nodig" chip gets an 6px amber dot on a neutral (`slate-50` + `line`) pill.
- The "Laatst gebruikt" badge is a small ink-on-white pill with a hairline, sitting on the top right corner of the last-used sign-in button.
- Never put a pill above a headline, and never use a pulsing dot.

### Empty, loading and error states

- **Empty:** the door mark (from `Logo`) at 56px in ink-faint, one title-sec line saying what is missing, one body-sm line saying what to do, and the primary action that fixes it, e.g. "Voeg je eerste pand toe". Do not use illustrations from stock.
- **Loading:** `.skeleton` blocks with the shape of the real content (row height, title width). Show them after 150ms, never before, to avoid a flash. The route fallback in `App.tsx` uses a skeleton page.
- **Error:** inline under the thing that failed, in red-700 13px text, with what happened and what to do, plus a "Opnieuw proberen" ghost button when retrying makes sense. Never show the raw `error.message` or vendor names (Supabase).

---

## 4. Key screen patterns

### Sign-in (`/login`)

- The upper ~45% on mobile (left half on desktop) is the ink artwork panel with the door mark/facade. The door leaf is accent lightened, the rest uses ink tints, and the logo sits top left.
- The lower part sits on canvas, with no card around it.
- **"Doorgaan met Google"** is solid ink, 56px, `rounded-full`, with a white Google "G". It is the only filled control. Ink is used here instead of accent because Google's button guidelines ask for a neutral or dark button, and ink ties the threshold to the landing page.
- **"Doorgaan met e-mail"** is an outline button of the same size. Tapping it expands in place into the e-mail field, the password field, "Inloggen" in accent, and a "Wachtwoord vergeten?" link under the form. A small text toggle reads "Nog geen account? Account aanmaken".
- A "Laatst gebruikt" badge comes from `localStorage['kotstart_last_auth_method']`, which is set on a successful sign-in.
- At the bottom: 13px plain `<a>` links to `/privacy` and `/voorwaarden` on the landing domain.
- Login has no tabs, no intro sentence and no duplicate heading.

### Onboarding (`/welkom`)

- There are 3 steps, one per screen: **Over jou**, **Adres** and **Uitbetaling**. Each opens with a title-q question.
- A progress bar sits above the sticky footer. The badge counts down remaining fields and ticks as they fill.
- The last step ends on a preview, "Zo sta je op het contract". Then the badge expands into a check and the peak screen plays once (≤900ms). It has one primary: "Voeg je eerste pand toe" when there are 0 properties, otherwise "Maak je eerste contract".

### Overview (`/`)

- At the top, one summary line in ink states what needs action, e.g. "3 kamers wachten op een plaatsbeschrijving". When nothing waits, it reads "Alles is in orde voor 2025-2026".
- Rows are grouped "Wacht op jou" first. Only rows that need action have a button.
- Only the most urgent kind gets an accent fill (an inspection submitted by a student, ready for review). The rest use secondary buttons with short labels: "Plaatsbeschrijving", "Verlengen".
- Sorting defaults to room number. It lives in a 44px icon menu in the header, or is dropped.

### Contract detail

- A vertical timeline shows Opgesteld → Ondertekend → Verstuurd → Startplaatsbeschrijving → Eindplaatsbeschrijving. Done steps have a filled ink check circle (22px), the pending step has a hollow circle, and they are joined by a 2px `line` connector.
- The single primary lives inside the timeline, under the pending step.
- When signing completes, the step's circle fills with a pulse and the step expands into a one-line confirmation. The next step's button becomes the primary.
- When sending completes, an end state shows "Contract verstuurd naar emma@…" with the PDF thumbnail and "Terug naar overzicht".

### Plaatsbeschrijving

- Each item is a full-width row with a 4-option `SegmentedControl` on one line: Goed / Gebruikssporen / Beschadigd / n.v.t. Each segment is at least 48px tall. Selection moves a filled ink-on-white indicator with `layoutId` in 160ms.
- "Rest op goed zetten" sits in the sticky footer next to "Volgende".
- When a photo is required and missing, the row shows "Foto toevoegen" in accent text.
- Photos are 8px-radius thumbnails with an "Opnieuw" pill on the photo.

---

## 5. UX law mapping

| Law | What it means in this app |
|---|---|
| Hick | 3 tabs. One primary per screen. About 4 fields per form step. No sort bar. Single-choice wizard steps advance on tap. Overflow menus hold only actions that are not already on screen. |
| Fitts | Primary buttons are 52–56px, full width, in the bottom third. Every target is 44px or more. Whole rows are tappable. Create actions sit just above the tab bar. Inspection segments are 48px. |
| 60-30-10 | Canvas and white take about 60%, ink about 30%, accent about 10% (one primary, the active tab, the next-step text). Status colours appear only as small chips. |
| Von Restorff | On each screen exactly one thing is filled: the Google button on login, the submitted-inspection action on the overview, the pending timeline step on detail. Neutral states get no chip. |
| Aesthetic-usability | One typeface (Archivo), one neutral ramp, hairlines instead of boxes, consistent radii. The brand shows in the door mark and ink, not in ornament. |
| Peak-end | Onboarding finishes with a profile preview and a single check celebration. Signing and sending finish with timeline pulses and a sent end state. Each flow ends on a screen that names the next step. |
| Doherty | Optimistic saves, skeletons that match the real content, press feedback within 140ms, no blocking spinners for saves. |

---

## 6. Copy rules

- Write in Flemish Dutch and address the user as "je".
- Use the product's own words: kot, kamer, pand, kotbaas, plaatsbeschrijving, huurcontract, indexatie, schooljaar. Avoid jargon such as "Inspectiepaspoort".
- Controls name their action as a verb phrase: "Laten ondertekenen", "Versturen naar student", "Rest op goed zetten". Avoid "OK", "Bevestigen", "Verder" on their own.
- Errors say the problem and the fix. Never show raw English, vendor names or stack text. The generic fallback is "Er ging iets mis. Probeer het opnieuw." (add a contact route only once a real support address exists).
- Don't use marketing fluff, intro sentences that repeat the heading, or two-word sentences used as slogans.
- Show numbers and money in the nl-BE format through `src/lib/format.ts` (`€ 471,49`), including inside formulas.
- Don't use a `·` or `•` separator between phrases; use a comma or a new line. Write school years with a plain hyphen: "2025-2026".

---

## 7. Do and don't

**Do**

- Use hairline lists on white sections over canvas.
- Put one accent-filled action per screen.
- Expand the element the user touched.
- Give each success a pulse.
- Use skeletons shaped like the content.
- Use document scroll with a sticky header.
- Include the safe area in every bottom-fixed element.
- Use full-row tap targets.
- Use initials tiles for rooms.
- Gate hover behind `hoverable:`.
- Write a test for UI text you change.

**Don't** (AI tells and old habits)

- An arrow or chevron in every button.
- `·` or `•` between words.
- Eyebrows or kickers above headings.
- A pill above a headline.
- Cream or warm-stone backgrounds.
- One italic or coloured word in a headline.
- Gradient text.
- Sparkle icons.
- Everything in a card, or cards inside cards.
- Coloured left borders on boxes.
- 3 icon cards in a row.
- Icon-in-grey-square tiles.
- The words "quiet" or "real" in copy.
- Numbered sections in UI.
- Pulsing green dots.
- Blurry glows or glass as decoration.
- Instrument Serif.
- Made-up stats.
- Two-word sentences.
- Every block fading in on scroll.
- `window.confirm`.
- Text-only "Opgeslagen".
- `translateY(1px)` press.
- `ease-in`.
- Entrances from `scale(0)`.
- Nested scroll containers.
- Zebra rows.
- 40px icon buttons.
- Brass in the app.
