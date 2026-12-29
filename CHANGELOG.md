# Changelog

## [Unreleased]

### Added
- New logo and favicon, a first-visit welcome screen, and interface sounds (Web Audio) with a mute toggle.
- SVG icons in place of emoji.

### Changed
- License changed from MIT to AGPL-3.0-or-later.
- UI files grouped into `app/components/`, `app/data/` and `app/hooks/`; project reports moved to `docs/`.

### Removed
- Unused `app/arduino.ts` shim and default Next.js SVG assets.

## [2.0.0] — 2026-12-28

### Added
- Circuit Engine 2.0: Modified Nodal Analysis (KCL/KVL), node voltages, branch currents, power, equivalent resistance, multiple and current sources, ground per island, unsolvable detection.
- Dynamic simulation: backward-Euler capacitors and inductors, RC/RL/RLC, PWM and signal generators, timeline with speed, pause and restart, time graphs.
- Circuit Debugger 2.0: 11 fault codes with severity, canvas location, measurements, suggestions and a log.
- Virtual instruments: multimeter, voltmeter, ammeter, ohmmeter, continuity, oscilloscope, logic analyzer, frequency counter, probes and measurement log.
- Electrical pin system: domains, directions, voltage ranges, current limits, compatibility rules.
- 14 new components (capacitor, inductor, diode, zener, NPN, op-amp, 7805, LCD 16x2, OLED, seven segment, PIR, MPU6050, NeoPixel, fan) with models and ratings.
- Breadboard geometry for 400 and 830 point boards.
- Canvas: multi-select, clipboard, duplicate, align, distribute, shortcuts.
- Arduino IDE 2.0 with Monaco, tabs, validation, serial monitor and plotter.
- Code generator 2.0 with six board profiles and pin validation.
- Code simulation runtime (sandboxed interpreter) and board bridge.
- Learn 2.0 (courses, quizzes, certificates), Challenges 2.0 (auto evaluation), Gamification (XP, badges, streaks).
- Export centre (SVG, BOM, reports, docs, print, ZIP) and import validation.
- PWA with manifest, service worker, install prompt and offline panel.

### Changed
- `app/data/simulation.ts` is now a shim over `app/engine`.
- `app/arduino.ts` is now a shim over `app/engine/codegen`.

### Fixed
- GPIO branches no longer make the nodal matrix singular (pins carry a pull-down).
- Passive pins wired to ground are no longer reported as overvoltage errors.
