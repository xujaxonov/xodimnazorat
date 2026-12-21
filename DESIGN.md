---
name: Montajchi nazorat
description: Live installer-tracking panel for a manager; a taxi-app map you look at, not a page you read.
colors:
  ink: "#21201f"
  ink-2: "#3a3936"
  mute: "#6b6964"
  faint: "#a9a6a0"
  ground: "#f2f1ee"
  line: "#e7e5e0"
  sheet: "#ffffff"
  map-ground: "#e9e7e2"
  road: "#cfccc6"
  taxi-yellow: "#fce000"
  yellow-soft: "#fff6b8"
  orange: "#f08a24"
  orange-soft: "#fff1e3"
  orange-ink: "#9a5008"
  red: "#d92d20"
  red-soft: "#fdecea"
  green: "#1f9d55"
  place-blue: "#3d7bf7"
typography:
  headline:
    fontFamily: "Onest, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "28px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Onest, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Onest, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  label:
    fontFamily: "Onest, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.35
    fontFeature: "tnum"
rounded:
  pill: "999px"
  sheet: "20px"
  tile: "14px"
  row: "16px"
  field: "12px"
  dialog: "24px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.taxi-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "#f2d700"
  button-neutral:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "44px"
  button-neutral-hover:
    backgroundColor: "#e8e6e1"
  button-dark:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "44px"
  button-danger:
    backgroundColor: "{colors.red-soft}"
    textColor: "{colors.red}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "44px"
  input:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "10px 14px"
    height: "46px"
  input-search:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 14px 0 42px"
    height: "44px"
  nav-item-active:
    backgroundColor: "{colors.taxi-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 15px"
  chip:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 10px"
    height: "26px"
  chip-red:
    backgroundColor: "{colors.red-soft}"
    textColor: "{colors.red}"
    rounded: "{rounded.pill}"
  chip-orange:
    backgroundColor: "{colors.orange-soft}"
    textColor: "{colors.orange-ink}"
    rounded: "{rounded.pill}"
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.sheet}"
  stat-tile:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.tile}"
    padding: "10px 10px 8px"
  installer-row-selected:
    backgroundColor: "{colors.yellow-soft}"
    rounded: "{rounded.row}"
    padding: "10px"
  eta-bubble:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.pill}"
    padding: "0 9px"
    height: "24px"
---

# Design System: Montajchi nazorat

## Overview

**Creative North Star: "The Dispatcher's Map"**

The panel is a taxi-dispatch map, not a report. On the home view one live map fills the whole screen, and everything else floats over it on white rounded sheets with a soft shadow: a pill nav top-left, the installer list in a left sheet, and the selected installer's day in a right sheet. The manager scans pins and their time bubbles first and reads text second. The world is Yandex Go / Yandex Maps: warm off-white, near-black ink, and one taxi yellow that marks what is active, selected, or "now".

The density is calm on purpose. Each installer is one row (avatar in status colour, name, one status line, a thin day bar), and state is carried by colour on a few small marks: orange for 15+ minutes standing, red for 60+ minutes, GPS off, or lost signal. Everything else stays ink and grey, so the colour that does appear is always a signal. The world replaces the old black-ruled editorial page and the grey KPI-card dashboard.

The sub-pages (Ustalar, Joylar, Hisobot, Sozlamalar) deliberately leave the map. They are ordinary pages on the warm ground (#f2f1ee) with white cards, because admin tables and forms read better on a calm surface. Only the home (Xarita) floats over the map. This difference is intentional, not drift.

**Key Characteristics:**
- Full-bleed live map on the home view. Every control floats over it on white sheets (20px radius, soft two-layer shadow).
- Pill-shaped everything: buttons, nav, chips, search, segmented controls, ETA bubbles. Interactive targets are at least 44px tall.
- One yellow for active, selected, primary, and "now". Orange and red are reserved for time-based alarm states.
- Onest throughout, tabular numerals everywhere, weights 400 to 800 and no second family.
- The selected day is drawn as a taxi trip: numbered waypoints on an ink rail, with dashed road segments between stops.

## Colors

A warm off-white and ink base with one taxi-yellow action colour and a two-step alarm scale (orange, red). Blue appears only for places.

### Primary
- **Taxi Yellow** (taxi-yellow): the primary action button, active nav pill, selected-pin halo, the "now" tick on day bars, text selection, and the toast action text on ink. Its soft tint (yellow-soft) fills the selected installer row, the mobile active tab, and info panels.

### Secondary
- **Overstay Orange** (orange): 15+ minutes in one spot. Fills pins, ETA bubbles, waypoint markers, avatars, and day-bar segments. Text on an orange fill is always ink. Orange words on light grounds use Burnt Orange Ink (orange-ink), never orange itself, for contrast. The soft tint (orange-soft) backs orange chips and stat tiles.
- **Alarm Red** (red): 60+ minutes, GPS off, or no signal. Fills pins, bubbles, and avatars with white text. It also colours alarm status lines, gap rails, and the red nav dot. The soft tint (red-soft) backs red chips, red stat tiles, and the danger button.

### Tertiary
- **Place Blue** (place-blue): saved places (Joylar) and "quiet" waypoints on the trip. It is never used for installer state.
- **Live Green** (green): only the small live-signal dot on avatars and the "signal" OK chip.

### Neutral
- **Ink** (ink): text, default pins and ETA bubbles, the trip rail, focus rings, the dark button, toasts, and tooltips.
- **Ink 2** (ink-2): secondary labels and inactive nav text.
- **Mute** (mute): status lines, captions, and placeholders. **Faint** (faint): search icon and offline pins.
- **Warm Ground** (ground): page ground on sub-pages, and the fill of fields, neutral buttons, chips, and stat tiles.
- **Hairline** (line): sheet header dividers and table row rules.
- **Sheet White** (sheet): every floating sheet, card, and dialog.
- **Map Ground** (map-ground) and **Road Grey** (road): the map backdrop before tiles load, and travel segments on day bars.

### Named Rules
**The Colour Is a Signal Rule.** Orange means 15+ minutes and red means 60+ minutes, GPS off, or no signal. They are never used for decoration, branding, or emphasis. If something is not in an alarm state, it is ink or grey.

**The One Yellow Rule.** Yellow marks one thing per context: the active nav item, the selected installer, the primary button, or "now". It never fills large areas. Only the soft tint does that, on a selected row or an info panel.

**The Ink-on-Orange Rule.** Orange fills always carry ink text, never white. Orange text on light grounds uses Burnt Orange Ink.

## Typography

**Display Font:** none (no separate display face)
**Body Font:** Onest (with system-ui, -apple-system, Segoe UI, Roboto, sans-serif)

**Character:** A single friendly, geometric-humanist sans in the taxi-app register. Hierarchy comes from weight (400 to 800) and small size steps rather than from contrast between families. Every number is tabular, so times and distances line up in lists and on bubbles.

### Hierarchy
- **Headline** (800, 28px, 1.15, -0.01em): sub-page titles and the login heading (26px there).
- **Title** (700, 19 to 22px, 1.15): sheet and dialog titles. The installer name in the day sheet is 20px and the drawer title is 22px. H3 is 700 at 16px.
- **Body** (400, 15px, 1.45): rows, forms, and trip stop names (700 at 15px for names). Page intros are capped at 62ch.
- **Label** (600, 13px): status lines, chips, field labels, table headers, and the duration under each trip stop. Stat-tile captions are 12px.
- **Numeric emphasis** (800, 13 to 16px): ETA bubbles (13px), pin initials (13px), and stat values (16px).

### Named Rules
**The Tabular Rule.** `font-variant-numeric: tabular-nums` is set on the body and is never turned off. Times, kilometres, and durations must line up.

**The Weight-Not-Case Rule.** Hierarchy comes from weight and size. The system has no uppercase labels, no tracked-out small caps, and no kicker lines above headings.

## Layout

**Home (Xarita).** The map is fixed and fills the viewport. The top bar is fixed at 16px from the top, left, and right: a brand pill and a nav pill on the left, an ink banner pill on the right. Below it sit floating sheets with their top edge at 84px and a 16px inset from the bottom. The left sheet is 380px wide and the right sheet is 410px; they narrow to 340px and 370px below 1100px. The right sheet slides in from the right edge (0.35s, ease-out-expo curve) when an installer is selected. Each sheet has a fixed header (16px padding, hairline below) and a scrolling body.

**Sub-pages.** Content is centred with a 1240px maximum width, 96px of top padding to clear the floating bar, and 24px side padding. Two-column layouts use a 1.6fr / 1fr split, collapsing to one column below 960px, with a sticky side column at 96px.

**Phone (≤820px).** The nav becomes a bottom tab bar with 20px top corners and safe-area padding; tabs stack an icon over an 11px label. The left sheet becomes a bottom sheet (46vh) with a 40×4px grab handle. The right sheet becomes a near-full bottom sheet that slides up. Dialogs become 92vh bottom sheets. Tables reflow into label/value rows.

**Rhythm.** Spacing runs in steps of 6, 8, 12, 16, and 24px. Rows have 10px padding, sheet headers 16px, and cards 20px. Gaps inside chips and buttons are 6 to 8px.

## Elevation & Depth

A layered system. Depth means "floats over the map". White sheets carry a soft, diffuse two-layer shadow tinted with ink. Smaller elements on sub-page grounds carry a lighter single shadow. Nothing uses a hard offset shadow, and on-map markers use a short dark drop shadow so they read against the busy tiles.

### Shadow Vocabulary
- **Sheet float** (`box-shadow: 0 6px 24px rgba(33,32,31,.12), 0 1px 3px rgba(33,32,31,.08)`): floating sheets, nav pill, brand pill, banner, zoom control, dialogs, toasts, the login card, and map tooltips and popups.
- **Small lift** (`box-shadow: 0 2px 8px rgba(33,32,31,.10)`): cards, the active segment, and pills or inputs sitting on the sub-page ground.
- **Marker drop** (`box-shadow: 0 3px 10px rgba(0,0,0,.3)` on pins; `0 2px 6px rgba(0,0,0,.25)` on bubbles and waypoints): map markers only.
- **Selection halo** (`box-shadow: 0 0 0 5px #fce000, …`): the selected pin and the active waypoint, which also scale up (1.18 and 1.25).

### Named Rules
**The Float Rule.** Anything over the map is a white sheet with the sheet-float shadow. Nothing sits on the map without one.

## Shapes

Soft and round throughout. Controls are full pills (999px). Floating sheets and cards use 20px corners, and dialogs and the login card are rounder (24 to 28px). Inner surfaces step down: installer rows 16px, trip stops and stat tiles 14px, fields 12px, code 6px. Avatars, pins, waypoints, and status dots are circles. Bottom sheets on phone round only their top corners (20 to 22px). Lines are rare: hairlines divide sheet headers and table rows, and the only heavy line is the 3px ink trip rail.

## Components

### Buttons
Rounded, quiet, and big enough for a thumb.
- **Shape:** full pill (999px), 44px tall (36px for the small size), 600 weight at 15px.
- **Primary:** taxi yellow with ink text. On hover it darkens to #f2d700, and on press it scales to 0.97.
- **Neutral (default):** warm-ground fill with ink text. Hover is #e8e6e1. On the sub-page ground, header buttons turn white with the small-lift shadow.
- **Dark:** ink fill with white text, for decisive secondary actions. **Danger:** red-soft fill with red text. **Ghost:** transparent until hover. **Icon:** a 44px (or 36px) circle.
- **Focus:** 3px ink outline with a 2px offset. **Disabled:** 40% opacity.

### Chips
- **Style:** 26px pill, 13px/600 text, warm-ground fill, with an optional 8px dot in the text colour.
- **Variants:** red (red-soft fill, red text), orange (orange-soft fill, Burnt Orange Ink text), OK (pale green fill, green text), yellow, dark. On sub-pages, neutral and red chips turn white with the small-lift shadow. In the left sheet they make up the one-line summary ("6/6 signal beryapti · 83 km · 3 diqqat"). Hisobot uses the same inline chip line instead of metric cards.

### Cards / Containers
- **Corner Style:** 20px.
- **Background:** white on the warm ground.
- **Shadow Strategy:** small lift (see Elevation). Floating sheets use the sheet-float shadow instead.
- **Border:** none. Pending-approval cards are the one exception and carry a 2px yellow border.
- **Internal Padding:** 20px.

### Inputs / Fields
- **Style:** warm-ground fill, 2px transparent border, 12px radius, 46px tall, 15px text. Search is a 44px pill with a leading icon. Labels are 13px/600 in ink 2, placed above the field.
- **Hover / Focus:** hover darkens the fill slightly (#ebe9e5). Focus turns the field white with a 2px ink border.
- **Segmented control:** a ground-coloured pill track. The active segment is white with the small-lift shadow; on sub-pages it is yellow instead.

### Navigation
- **Desktop:** a white floating pill (52px) with 6px inner padding. Items are 14px/600 in ink 2, each with a 20px stroke icon. Hover fills with the warm ground and the active item fills taxi yellow. An 8px red dot with a white ring flags items that need attention.
- **Phone:** a bottom tab bar (icon over an 11px label). The active tab uses the soft yellow fill.

### Installer Row (signature)
A three-column grid with a 16px radius: a 44px avatar circle (initials, filled with the state colour, plus a green live dot), the name at 15px/700 and the kilometres right-aligned at 13px/700, then one 13px status line ("Turibdi 25 daq · Registon"), which is red or Burnt Orange Ink at 600 when alarmed. Under it runs a 6px day bar with segments: road grey for travel, dark grey for stops, orange for overstay, red for alarm, blue for places, red hatching for GPS gaps, dotted for no data, and a 3px yellow "now" tick ringed in ink. Rows show a hover fill, and the selected row turns yellow-soft. The list is ordered problems first.

### ETA Bubble and Pin (signature)
Every installer pin is a 40px circle with a 3px white ring showing his initials, and it carries a 24px pill bubble showing how long he has stood there. Pin and bubble are ink by default, orange from 15 minutes, red from 60 minutes or when GPS is off or the signal is lost, and yellow when selected. Bubbles are placed worst-first. Red and orange bubbles are never hidden: if the right side is taken they flip to the left. Neutral bubbles may be suppressed when they would collide. Dimmed pins drop to 35% opacity.

### Trip Route (signature)
The right sheet shows the selected day as a taxi ride. Each line is a 52px time column, then a 28px rail, then the stop text. The rail is a 3px ink line that becomes dashed between stops (road legs) and dashed red across GPS gaps. Waypoints are 26px numbered circles: a white fill with an ink ring, a solid red fill for alarms, solid orange with ink text for overstays, or solid blue for quiet places. Clicking a stop flies the map to it, and the matching map waypoint scales up with a yellow halo (a short pop animation, skipped under reduced motion). Above the trip, the stats sit in a 2×2 grid of 14px-radius tiles (km, yo'lda, to'xtash, 15+ daq). The grid is two columns so full Uzbek durations fit, and alarmed tiles take the soft red or orange fill.

### Map Surface
The basemap is OpenStreetMap, proxied through /tiles and calmed with a CSS filter (saturate .55, brightness 1.04, contrast .96) so the coloured pins carry the signal. Styled tile providers were not adopted because they refuse foreign referers or require a key. The zoom control is a 40px white stack with 14px corners and the sheet-float shadow.

## Do's and Don'ts

### Do:
- **Do** float every home-view control over the map on a white sheet with the sheet-float shadow and a 20px radius.
- **Do** use taxi yellow for exactly one active, selected, primary, or "now" mark per context, and yellow-soft for larger selected fills.
- **Do** reserve orange for 15+ minutes and red (#d92d20) for 60+ minutes, GPS off, or lost signal. Put ink text on orange fills.
- **Do** keep every interactive target at least 44px tall (36px only for the compact size inside dense sheets) and shape it as a pill.
- **Do** keep tabular numerals on, and set times and durations at 700 to 800 weight.
- **Do** keep sub-pages on the warm ground with white cards. Only the Xarita home floats over the map.
- **Do** draw icons as inline 20px stroke SVG (2px stroke, round caps) in the current text colour.

### Don't:
- **Don't** build grey KPI-card dashboards or hero-metric tiles. Summarise with an inline chip line, as the left sheet and Hisobot do.
- **Don't** separate page sections with heavy black horizontal rules in the old editorial style. Dividers are hairlines; the 3px ink line belongs only to the trip rail and waypoint rings.
- **Don't** hide a red or orange ETA bubble to resolve a collision. Flip it, or suppress a neutral one instead.
- **Don't** use orange, red, or blue for decoration, branding, or emphasis that is not a state.
- **Don't** add uppercase eyebrow or kicker labels above headings, hard offset shadows, or a second typeface.
- **Don't** put white text on orange fills.
