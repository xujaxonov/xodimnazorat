# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Rahbar (primary):** owner/manager of Camera Samarkand (CCTV installation company, Samarkand). Opens the panel mostly on a desktop computer during the working day to see where field installers are, how long they stayed at each place and where they went. Several managers may use it (shared panel password); they also receive Telegram alerts.
- **Montajchi (field installer):** never uses this panel. He only installs the Android app once and does nothing afterwards.

## Product Purpose
Show, without any action from the workers, where each installer is now, where he stood and for how long, and the route between stops during work hours (Mon–Sat 09:00–18:00). Success: the manager understands any installer's day in seconds and spots long stays, GPS switched off, or lost signal without digging.

## Positioning
Zero-effort for workers: no tasks, check-ins, selfies or buttons. All structure (stops, roads, addresses, named places) is derived on the server from raw GPS.

## Operating Context
- Daily: glance at who is where now; open one installer's day; check long stays (15+ min amber, 60+ min red) and their address; name recurring places (Ofis, Ombor, regular clients); export a day or a week to Excel/CSV.
- A long stay can be legitimate work at a client (installs take hours) or idling; the manager judges by address/place name. The panel must not label every long stay as wrongdoing.
- Telegram bot sends alerts (60+ min stay, GPS off, lost signal, no signal) and an 18:30 summary.
- Interface language: Uzbek (Latin). Addresses from OpenStreetMap may be Russian/Uzbek mix.

## Capabilities and Constraints
- Sections: live map (who is where now), day view (timeline per installer, route map with numbered stops, itinerary), installers (add, login/password, phone approval, phone readiness), places (named spots; "tinch joy" = long stays not flagged), report (week/month, CSV), settings (work hours/days, thresholds, Telegram admins).
- Stack: plain HTML/CSS/JS (no build step), Leaflet maps with tiles proxied through own server (/tiles), Node 24 zero-dependency backend. Fonts may come from Google Fonts.
- Data per day: segments s (stop) / r (road, km) / g (GPS off) / n (no data); flags; stats (km, road, stop, idle, red, gps, lost).

## Evidence on Hand
- Demo dataset: `npm run demo` (6 fictional installers, 14 days, real Samarkand coordinates). No real installers are registered yet.

## Product Principles
1. Location first: the map and "where is he now" answer most visits.
2. One installer's whole day reachable in one click from anywhere.
3. Flag only what needs attention; neutral wording for long stays, firm wording only for GPS off / lost signal.
4. Nothing for workers to do; nothing for the manager to configure beyond names of places.

## Accessibility & Inclusion
Older, non-technical manager: large readable text, clear contrast, plain Uzbek labels, no jargon.
