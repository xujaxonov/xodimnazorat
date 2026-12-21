---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: ["public/app.js","public/style.css"]
---

# Rahbar paneli (public/index.html)

Scope: whole panel (all sections). Mode: Operate. Desktop-first, must work on phone.
Audience/job: company manager, mostly on a desktop PC: see where each installer is now, open one installer's day in one click, notice long stays / GPS off / lost signal. User complaints about the old look: dated and harsh, too much information, hard to find one installer quickly, awkward on phone. Home must be the live map.
Chosen direction: "Taksi ilovasi uslubi" (Yandex Go / Yandex Maps world), chosen by the user from round 1's pick after a bolder re-roll was declined in favour of it.

## Direction contract

THESIS: The panel is a map you look at, not a page you read. Everything floats over one full-bleed live map on white rounded sheets; it refuses the old black-ruled editorial page and the grey KPI-card dashboard.

OWN-WORLD: Light colour map ground; white sheets radius 20 with soft offset shadow; ink #21201F, muted #7A7874, field #F2F1EE; taxi yellow #FCE000 for the primary action, selected installer, active nav and "now"; orange #F08A24 = 15+ min, red #E5372F = 60+ min / GPS off / no signal; place blue #3D7BF7. Onest, tabular numerals. Pill controls, 44px targets.

STORY: The manager opens the panel and instantly sees every installer as a pin with a time bubble; the left sheet lists them problems-first; one click shows that installer's day as a trip.

FIRST VIEWPORT: Map fills the screen. Top-left: floating pill nav (Xarita, Ustalar, Joylar, Hisobot, Sozlamalar). Left sheet (380px): date switcher, one-line summary, search, installer rows (avatar in status colour, name, status "Turibdi 25 daq · Registon", thin day bar). Selecting opens a right sheet (400px): name, phone, 3 stats, the day as a trip route (waypoints joined by a line, duration chips), Excel. Phone: bottom tab bar, list as bottom sheet.

FORM: Signature move = taxi ETA bubbles: every installer pin carries a time bubble with how long he has stood there, coloured by state; the selected day is a ride route with numbered waypoints that the map flies to. Position 1 of my grounded list (pick). seed:1cf83b40d6c1a311

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
