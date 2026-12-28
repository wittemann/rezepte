# 01 – Requirements

v1 scope decided from the design handoff (2026-09-26). Screen details: `design/README.md` and `design/screenshots/`.

## Functional – v1

**Access**

- Log in with the shared password and stay logged in on the device for about a year ([04-auth](04-auth.md)). Login screen as designed (`design/README.md`, „0. Login“; `design/screenshots/00-login.png`).

**Start**

- Greeting by Maulti depending on the time of day
- Meal choice (Frühstück / Abend / Backen) and time choice (Wenig Zeit ≤ 30 min, Backen ≤ 90 min / Viel Zeit), with defaults by time of day and weekday
- Suggestion carousel: up to 6 matching recipes, shuffled per day, "Nochmal würfeln"
- Favorites preview and "Stöbern" by category

**Recipes**

- One list with search (name **and** ingredients) and grouping by category
- Meal filter and a filter sheet: category, "Bis 30 Min.", "Mit Anleitung"
- Favorites tab (favorites are **shared by everyone**, stored in Airtable)
- Rating: one 1–5 star rating per recipe, **shared by everyone** like the favorites. Set in the recipe header and at the end of cooking mode, shown in the recipe rows; filter by rating and sort „Beste zuerst“

**Recipe detail**

- Header with category color, optional photo, source link, time and calorie stickers
- Without a photo, the header has a button „Foto hinzufügen“ (after v1): pick or take one, it uploads right away ([ADR 0005](../decisions/0005-image-handling.md))
- Serving scaler: amounts in the ingredient text are recalculated (rules in [03-data-model](03-data-model.md))
- Steps with sections and hints; notes expandable
- Recipes without instructions are shown as ideas with "Rezept ergänzen"

**Weekly menu** (after v1, [ADR 0013](../decisions/0013-weekly-menu-calendar.md))

- On the recipe page, buttons Mo–So add the recipe as an all-day event on that day of the coming week to the phone's calendar
- No menu suggestions and no planner in the app; the week is planned in the calendar

**Shopping list** (after v1, [ADR 0014](../decisions/0014-bring-shopping-list.md))

- On the recipe page, „Auf die Einkaufsliste“ opens a sheet with the ingredients (all checked, amounts for the chosen servings); the unchecked ones stay home, the rest go to the family's Bring! list
- No shopping list in the app; collecting from several recipes happens in Bring!

**Share** (after v1, [ADR 0015](../decisions/0015-share-recipe-as-text.md))

- On the recipe page, „Rezept teilen“ (label from the design) opens the iOS share sheet with the recipe as plain text, for people without the password
- The text: title, servings and times, ingredients as written (original servings), steps with hint (not for ideas), notes, source and link. No photo, calories, link to the app or footer
- Without a share sheet, the button copies the text and shows a toast. No public pages or links

**Cooking mode**

- One step at a time, swipe or buttons, progress dots, ingredients sheet
- Below each step, the ingredients it uses with their amounts for the chosen servings, found by name in the step's text. Shown at the first step that uses them; when it isn't clear which line is meant, left out (the sheet has them all)
- Tapping an ingredient below a step ticks it off
- Closed or reloaded midway, it continues at the same step with the same ticks: remembered on the device for 12 hours, until „Wie war’s?“
- Screen stays on (Screen Wake Lock API)
- No timers: set them with Siri, Alexa or the Clock app ([ADR 0012](../decisions/0012-pwa-and-timers.md))
- Last step „Wie war’s?“: rate the recipe. If it has no photo, the same screen asks for one: take a photo, resize in the browser, upload to Airtable ([ADR 0005](../decisions/0005-image-handling.md))

**Edit / new**

- One form for both: name, category, meals, servings, times, ingredients, instructions, source, link, notes. Changes are written to Airtable
- „Rezept löschen“ below the form (after v1): asks in a sheet, then deletes the record in Airtable for everyone; there is no undo

**App**

- Installable on the home screen (web app manifest and icons, [ADR 0012](../decisions/0012-pwa-and-timers.md))
- Light and dark mode following the system setting
- Plain error pages for "not found" and "something went wrong" (no design needed for v1)

## Later (not v1)

- Logout button (not needed in v1: sessions last about a year; to log everyone out, rotate `SESSION_SECRET`)
- Offline use
- Maulti in dark mode: his dark brown outline and arms are hard to see on the dark background (same in the design). Ask Claude Design for a lighter outline in dark mode

## Non-functional

- **Mobile-first**, focus iPhone, usable with one hand in the kitchen; desktop works too
- **Phone held sideways:** cooking mode, the recipe page and the start page use two columns; the other pages keep one
- **Fast enough on mobile:** a page shows within about 1 s on 4G. Airtable latency is the main factor
- **Free tier only:** Vercel Hobby and Airtable's free plan
- **Security:** everything behind login; no secrets in the repo (see [04-auth](04-auth.md), [06-deployment](06-deployment.md))
- **Accessibility:** semantic HTML, sufficient contrast, usable by keyboard, touch targets ≥ 44 px, font sizes in `rem` so they follow the system text size (design README, "Barrierefreiheit")
- **Privacy:** no third-party requests from the browser; fonts are self-hosted ([ADR 0007](../decisions/0007-styling-approach.md))

## Settled product decisions

- **Users:** family and friends, one shared password ([00-vision](00-vision.md), [ADR 0004](../decisions/0004-shared-password-auth.md))
- **UI language: German only.** No i18n framework; German strings live directly in the components. Code, identifiers and docs are in English
- **Ingredients and steps stay free text** in Airtable and are parsed by the app ([03-data-model](03-data-model.md))
- **Concurrent edits:** not a concern. Last write wins, no locking or conflict detection
