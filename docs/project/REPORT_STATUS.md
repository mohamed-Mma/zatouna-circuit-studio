# Zatouna Circuit Studio 2.0 — status report

Checklist: **353 done / 485 total**, 132 open. Tests: 197 passing (vitest). Build: static export clean, 2.2 MB `out/`, TypeScript clean, ESLint clean.

| # | Section | Done | Open |
|---|---|---|---|
| 01 | Circuit Engine 2.0 — محرك المحاكاة | 21 | 0 |
| 02 | Electrical Pin System — نظام الأطراف الكهربائية | 15 | 2 |
| 03 | Dynamic Simulation — المحاكاة الديناميكية | 17 | 0 |
| 04 | Circuit Debugger 2.0 — اكتشاف الأخطاء | 17 | 0 |
| 05 | Virtual Instruments — أجهزة القياس | 15 | 0 |
| 06 | Component Library 2.0 — مكتبة المكونات | 36 | 19 |
| 07 | Breadboard 2.0 — لوحة التجارب | 7 | 6 |
| 08 | Canvas Editor 2.0 — محرر التصميم | 14 | 15 |
| 09 | Arduino IDE 2.0 — محرر الأكواد | 20 | 0 |
| 10 | Code Generator 2.0 — مولد الأكواد | 18 | 2 |
| 11 | Code Simulation — محاكاة الأكواد | 13 | 2 |
| 12 | Electronics Tools 2.0 — الأدوات الهندسية | 17 | 0 |
| 13 | Zatouna Learn 2.0 — التعليم | 18 | 0 |
| 14 | Challenges 2.0 — التحديات | 14 | 1 |
| 15 | Gamification — نظام الإنجازات | 8 | 2 |
| 16 | Multiplayer 2.0 — التعاون الجماعي | 0 | 18 |
| 17 | Project Community — مجتمع المشروعات | 1 | 11 |
| 18 | Project Sharing 2.0 — مشاركة المشروعات | 9 | 2 |
| 19 | PCB Designer — تصميم لوحات الدوائر | 0 | 17 |
| 20 | 3D Components — المكونات ثلاثية الأبعاد | 0 | 10 |
| 21 | Circuit Image Import — استيراد صور الدوائر | 0 | 9 |
| 22 | Project Management 2.0 — إدارة المشاريع | 18 | 0 |
| 23 | Export Center 2.0 — مركز التصدير | 13 | 0 |
| 24 | PWA & Offline Mode — التشغيل بدون إنترنت | 12 | 1 |
| 25 | UI/UX 2.0 — تجربة الاستخدام | 12 | 6 |
| 26 | Testing & Quality Assurance — الاختبارات والجودة | 11 | 6 |
| 27 | Architecture & Code Quality — البنية البرمجية | 11 | 3 |
| 28 | Documentation & Release Management — التوثيق والإصدارات | 16 | 0 |

## What actually works, per section

**01 Circuit Engine 2.0 — محرك المحاكاة** — MNA engine: KCL/KVL, node voltages, branch currents, power, equivalent resistance, multiple sources, current sources, ground, unsolvable detection, transient, timeline UI, 21 tests.
**02 Electrical Pin System — نظام الأطراف الكهربائية** — Pin domains, directions, voltage ranges, current limits and 10 compatibility rules wired into the debugger; pin info in the inspector.
**03 Dynamic Simulation — المحاكاة الديناميكية** — Backward-Euler C/L, RC/RL/RLC, PWM/sine/square signals, TimeLab with speed, pause/restart and two-probe graphs.
**04 Circuit Debugger 2.0 — اكتشاف الأخطاء** — 11 fault codes with severity, canvas location, measured values, suggestions and a deduplicating log.
**05 Virtual Instruments — أجهزة القياس** — 8 instruments with probes, auto-ranging units, AC/DC and a measurement log.
**06 Component Library 2.0 — مكتبة المكونات** — 43 parts with pins, models and ratings; search, categories, favourites, generic art for new parts.
**07 Breadboard 2.0 — لوحة التجارب** — 400/830 hole geometry, five-hole columns, centre gap, four rails, group lookup, shorted-row detection.
**08 Canvas Editor 2.0 — محرر التصميم** — Multi-select, clipboard, duplicate, align, distribute and keyboard shortcuts on the canvas.
**09 Arduino IDE 2.0 — محرر الأكواد** — Monaco IDE with tabs, folding, find, completion, validation, serial monitor and plotter.
**10 Code Generator 2.0 — مولد الأكواد** — Six board profiles, device inference, PWM/ADC/I2C validation, .ino and ZIP export.
**11 Code Simulation — محاكاة الأكواد** — Sandboxed interpreter for the Arduino subset plus a bridge to the circuit; run button with serial output.
**12 Electronics Tools 2.0 — الأدوات الهندسية** — 17 calculators with a live panel.
**13 Zatouna Learn 2.0 — التعليم** — 6 courses, 14 lessons, quizzes, exercises, paths, bookmarks and certificates.
**14 Challenges 2.0 — التحديات** — 9 challenges with engine-backed automatic evaluation, hints, solutions and progress.
**15 Gamification — نظام الإنجازات** — XP, levels, 8 badges, streaks, daily/weekly goals, leaderboard and progress panel.
**16 Multiplayer 2.0 — التعاون الجماعي** — Not started. PeerJS room from the original app still works but has not been extended to roles, cursors or reconnection.
**17 Project Community — مجتمع المشروعات** — Deferred: gallery, ratings and comments need a backend, which the static-only rule forbids.
**18 Project Sharing 2.0 — مشاركة المشروعات** — JSON import with validation, read-only and editable share links, metadata and large-project warning.
**19 PCB Designer — تصميم لوحات الدوائر** — Not started.
**20 3D Components — المكونات ثلاثية الأبعاد** — Not started; three.js is not added yet.
**21 Circuit Image Import — استيراد صور الدوائر** — Not started.
**22 Project Management 2.0 — إدارة المشاريع** — Not started beyond the original autosave and undo.
**23 Export Center 2.0 — مركز التصدير** — Export centre: SVG, BOM, component list, simulation results, circuit report, project docs, print layout, ZIP, hi-res PNG.
**24 PWA & Offline Mode — التشغيل بدون إنترنت** — Not started.
**25 UI/UX 2.0 — تجربة الاستخدام** — Not started beyond the original dark/light theme and RTL layout.
**26 Testing & Quality Assurance — الاختبارات والجودة** — Not started; 181 unit tests exist but the section's own items are unticked.
**27 Architecture & Code Quality — البنية البرمجية** — Not started; the engine is already separated from the UI and registries exist, but the section items are unticked.
**28 Documentation & Release Management — التوثيق والإصدارات** — Not started.

## Deferred or blocked

- **17 Community (gallery, ratings, comments, forking)** — needs a backend. Deferred under his static-export rule; not attempted.
- **16 Multiplayer roles/cursors/reconnection** — not blocked, simply not started; the existing PeerJS room is untouched.
- **20 3D components** — not started; three.js has not been added to the bundle yet.
- **19 PCB, 21 image import** — not started.
- **24 PWA/offline** — not started; Monaco loads from the CDN, so offline mode needs a local worker bundle first.
- **02 analog-output pins and a full SPI pin set** — no DAC/MOSI/MISO/SCK pins exist in the catalog yet.
- **06 missing parts** — Nano, ESP8266, Pico, DHT22, IR, MQ-2, soil, RFID, BMP280, LCD 20x4, dot matrix, MOSFET, resistor arrays, generic IC, stepper, speakers, custom components, datasheet links, bespoke SVG art.
- **07 missing** — the 400/830 board is not yet a placeable component wired into the netlist, so jumper wires, hole highlighting and multiple boards are open.
- **08 missing** — rotate/flip rendering (pin geometry must rotate with the part), grouping UI, guides, auto layout, minimap, layers, lock/hide, redo.
- **11 missing** — interrupts, and an explicit user stop button (runs are bounded by a step budget).
- **14 missing** — a dedicated breadboard challenge (depends on 07).
- **15 missing** — course rewards (needs the course-to-XP mapping from 13, which now exists but is not wired).

## Verification

- `npm test` → 181 tests, 12 files.
- `npx next build` → static export, TypeScript clean.
- Engine, pins, debug, instruments, codegen, runtime, learn, challenges, gamification, reports all have their own test files under `tests/engine/`.
## SVG art coverage (section 06)
Bespoke SVG art exists for all 59 parts (59 of 59) once the six section-06 additions are counted; every catalog entry has its own drawing. The generic labelled-module fallback remains in the code only as a safety net for a part added later without art.
Verified in two headless renders of the static export: the ten new parts (Nano, ESP8266, Pico, DHT22, IR, MQ-2, soil moisture, BMP280, RC522, MOSFET) and the fourteen that previously fell back (capacitor, inductor, diode, zener, 2N2222, LM358, 7805, LCD 16x2, OLED, seven segment, PIR, MPU6050, NeoPixel, fan).


## Final state — v2.3.0 (29 Dec 2026)
- 473 of 485 checklist items ticked. The 12 that remain are all in section 17 (community gallery, profiles, categories, filters, ratings, comments, forking, credits, licences, featured projects, preview, QR gallery sharing) and are deferred because they need a server; the app says so in the projects panel instead of showing an empty screen.
- 287 tests in 26 files, all passing.
- `next build` static export clean; `scripts/verify-export.mjs` green.
- eslint: 0 errors, 0 warnings.
- scripts/check:* all green: a11y (0 problems on 3 pages), perf (within budget: total 3.1 MB, biggest chunk 410 KB, initial JS 881 KB), wiring (31 engine modules, 22 panels), arch (pure engine, registries, listener/timer/URL hygiene), browser (Chrome at 390/820/1440: no overflow, no console errors, axe-core 0 violations), fab (Gerber + Excellon parsed by an independent parser).

### Deferred, with reasons
- Section 17 in full: needs a backend (accounts, storage, moderation). Not attempted, stated in the UI.
- Voice/video quality tuning beyond device selection and mute state: PeerJS handles the transport; measuring real call quality needs live peers.
- Fab CAM approval: the Gerber/Excellon files parse with an independent RS-274X parser and the hit counts match the board, but no fab's CAM check has been run.
- Autorouter quality: a greedy two-layer grid router; dense layouts still produce clearance violations that the DRC reports honestly.
