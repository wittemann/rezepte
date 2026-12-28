# 05 – Design integration

The visual design is created in **Claude Design**. This spec describes how it becomes code.

## The handoff (2026-09-26)

- **Location:** `design/`. Start with `design/README.md` (German): screens, rules, tokens, assets. Screenshots in `design/screenshots/`
- **Relevant variant:** `playful` only (template branch `isPlay` in `Kochbuch App.dc.html`). The other variants were explorations and are not built
- **Fidelity:** high. Colors, type, spacing, radii, shadows and interactions are final. The mascot Maulti is final as SVG (`Maskottchen.dc.html`, 9 poses incl. `lock` for the login and `taste` for the rating; `maulti-login.svg`)
- **Prototype:** open `design/Kochbuch App.dc.html?variant=playful` in a browser. It needs `support.js` and `data/rezepte.json` next to it
- **Not in git:** `design/Rezepte-Grid view.csv`, `design/data/` and `design/Mahlzeit-Zuordnung.csv` contain our recipe data (the full Airtable export with texts partly copied from other sites and signed image URLs; the list of all recipes with their meals). They're in `.gitignore` because the repo is public. The prototype only runs where these files exist locally
- **Addition (2026-10-26): recipe rating.** Section 8 in `design/README.md`, screens in `design/rating/`, screenshots in `design/screenshots/rating/`, brief in `docs/design-briefs/rating.md`. Adds the token `star` and the Maulti pose `taste`
- **Addition (2026-10-31): send ingredients to Bring!** Section 9 in `design/README.md`, screens in `design/bring/` (no screenshots), brief in `docs/design-briefs/bring.md`. No new tokens or poses
- **Addition (2026-11-03): share a recipe.** Section 10 in `design/README.md`, screen in `design/share/` (no screenshots), brief in `docs/design-briefs/share.md`. Made as a Design canvas in Claude (two variants, the project owner chose A: round button next to „Auf die Einkaufsliste“). No new tokens or poses
- **Addition (2026-12-22): add a photo on the recipe page.** Section 11 in `design/README.md`, screens in `design/photo/` (no screenshots). Made as a Design canvas in Claude (two variants, the project owner chose A: dashed button where the photo goes). Adds the token `sunk-on-pastel`, no new poses
- **Addition (2026-12-28): ingredients per cooking step.** Section 12 in `design/README.md`, screens in `design/step-ingredients/` (no screenshots). Made as a Design canvas in Claude (two variants, the project owner chose A: rows like in the ingredients list), then with checkboxes to tick off (again two variants, chosen: boxes like in the Bring! sheet). No new tokens or poses
- **Addition (2026-12-28): phone held sideways.** Section 13 in `design/README.md`, screens in `design/landscape/` (no screenshots). Made as a Design canvas in Claude. No new tokens (four get other values) or poses
- `design/` is excluded from Prettier, ESLint and type checking; it's reference material, not app code

## Process

1. ✅ Import the design into the repo under `design/` for reference
2. ✅ Update the specs that depend on the design:
   - [01-requirements](01-requirements.md): v1 scope
   - [03-data-model](03-data-model.md): ingredient and step format, Airtable mapping
   - [ADR 0006](../decisions/0006-forms-and-interactivity.md): Preact for islands
   - [ADR 0007](../decisions/0007-styling-approach.md): CSS custom properties, dark mode, self-hosted fonts
   - [ADR 0012](../decisions/0012-pwa-and-timers.md): installable, no timers
3. Turn the tokens into CSS custom properties in `src/styles/tokens.css`
4. Build components in `src/components/`, one per design component, using tokens only (no hard-coded colors or sizes)
5. Build the screens as pages, using real data from Airtable

## Rules

- The design is the reference. Deviations, for example for technical reasons, are noted below.
- German UI text comes from the design where it's provided. It lives in a `<Component>.texts.ts` file next to the component (`export const TEXT = { … }`), not inline in the markup, so all texts are easy to find. Pages use `_<page>.texts.ts` next to the page; the leading `_` keeps Astro from turning it into a route.
- The prototype code isn't fully up to date. Known case: its `playful` tab bar still has a raised accent button for „Neu“. `design/README.md` and the screenshots are correct: four equal tabs, „Neu“ is a normal tab with the plus icon, the active tab is `ink` with an accent dot (confirmed by the project owner, 2026-09-26). Where code and README/screenshots disagree, check with the project owner.

## Deviations from the design

| Design says                                               | We do                                              | Why                                                                                           |
| --------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Next.js recommended ("if there's no project yet")         | Astro                                              | Project already set up ([ADR 0001](../decisions/0001-astro-on-vercel.md))                     |
| Fonts from Google Fonts                                   | Self-hosted, same fonts                            | GDPR ([ADR 0007](../decisions/0007-styling-approach.md))                                      |
| Sizes in `px`                                             | `rem`                                              | System text size; the design README asks for it too                                           |
| Timers in cooking mode, ringing on a locked iPhone        | No timers (Siri, Alexa or the Clock app)           | [ADR 0012](../decisions/0012-pwa-and-timers.md); removed 2026-10-03                           |
| Login: env var "e.g. `FAMILY_PASSWORD`"                   | `APP_PASSWORD_HASH` (scrypt hash)                  | Naming example only; ours is set up ([04-auth](04-auth.md))                                   |
| Login: optional rate limit, 5 attempts/min per IP         | ~500 ms delay per failed attempt                   | Per-IP counting on serverless needs a shared store; revisit on abuse ([04-auth](04-auth.md))  |
| All routes behind login, incl. images                     | Image proxy cached by the CDN without login check  | Deliberate ([ADR 0005](../decisions/0005-image-handling.md))                                  |
| No error pages                                            | Plain error pages (404, 500), no design for v1     | Rarely seen; not worth a design yet                                                           |
| No logout                                                 | No logout in v1                                    | Sessions last about a year; see [04-auth](04-auth.md)                                         |
| Filter sheet: one category at a time (prototype)          | Several categories can be selected                 | Project owner's decision (2026-09-30); the button count still counts categories as one        |
| Stored in `localStorage` in the prototype (edits, photos) | Written to Airtable                                | As the design README asks                                                                     |
| Favorites per device (`localStorage`)                     | Favorites shared by everyone, field `Favorit seit` | Project owner's decision (2026-10-01): one shared password, rarely changed, no personal state |
| Edit form: „Quelle“ as a text field                       | A list of the known sources                        | Quelle only takes known values ([03-data-model](03-data-model.md), Data conventions)          |
| No weekly menu                                            | Header button → sheet with Mo–So and dates         | Owner's choice (2026-10-18); [ADR 0013](../decisions/0013-weekly-menu-calendar.md)            |
| No delete                                                 | „Rezept löschen“ on the edit page, then a sheet    | Owner's choice (2026-10-27); outline button in the accent color, sheet from `BottomSheet`     |
| Scaled amounts below 20 rounded to ¼, any unit            | kg and l switch to g and ml where ¼ would round    | 1 kg for 30 instead of 25 servings read „1¼ kg“, 50 g too much; now „1200 g“                  |
