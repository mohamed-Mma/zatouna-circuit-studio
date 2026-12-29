# Zatouna Circuit Studio 2.0 — build progress

Working repo for the 2.0 rebuild against `CHECKLIST.md` (28 sections, 477 open items).

## Done and tested

### Section 01 — Circuit Engine 2.0 (21 / 21 items)
New module `app/engine/`, no React inside it:

| file | role |
|---|---|
| `types.ts` | netlist, branch and analysis types |
| `linalg.ts` | dense Gaussian elimination with partial pivoting, singular detection |
| `models.ts` | component registry: electrical model + ratings per part |
| `netlist.ts` | wires/internal shorts → nets, islands, ground selection |
| `dc.ts` | Modified Nodal Analysis (KCL/KVL), branch currents, power, equivalent resistance |
| `index.ts` | public API used by the UI |

The old `app/data/simulation.ts` is now a shim that re-exports the engine, so `challenges.ts` keeps working.

### Section 13 — Zatouna Learn 2.0 (18 / 18 items)
`app/engine/learn.ts`: 6 courses across every track (electricity, electronics, arduino, esp32, sensors,
robotics, iot), 14 lessons with steps, quizzes and exercises, three learning paths, quiz grading at 70%,
bookmarks, course completion and certificates. `app/components/panels/LearnPanel.tsx` renders courses, lesson reader, quiz and
certificate shelf.

### Section 14 — Challenges 2.0 (14 / 15 items)
`app/engine/challenges2.ts`: 9 challenges across beginner/intermediate/advanced/arduino/esp32/debug categories,
requirement-based automatic evaluation through the real engine and debugger, hints, solution preview, timed
challenge, attempts/solved progress and custom challenges built from the current circuit.
Not done: a dedicated breadboard challenge (the breadboard is not yet a placeable component).

### Section 09 — Arduino IDE 2.0 (20 / 20 items)
`app/components/features/ArduinoIDE.tsx`: Monaco editor (cpp, line numbers, folding, find/replace, dark/light), Arduino completion
provider, multi-file tabs, format button, run button that validates through the runtime and marks the failing
line, serial monitor, serial plotter, library list with add-include, .ino and ZIP download, and localStorage
code storage.

### Section 11 — Code Simulation (13 / 15 items)
`app/engine/arduinoRuntime.ts`: tokenizer, recursive-descent parser and interpreter for the Arduino C++ subset
(variables, if/else, for, while, functions with return values, the GPIO/Serial/time API), with a step budget,
virtual time and clear runtime errors carrying line numbers. No eval, no DOM.
`app/engine/boardBridge.ts`: binds the runtime to the solved circuit so digitalRead/analogRead see real node
voltages and outputs are tracked. Learn.tsx has a "شغّل الكود" button that runs the sketch and shows serial output.
Not done: interrupts, and an explicit user stop button (runs are bounded by the step budget instead).

### Section 15 — Gamification (9 / 10 items)
`app/engine/gamification.ts`: XP events, 100·n level curve, 8 badges with unlock rules, daily and weekly goals
(deterministic per date), streaks that survive gaps, today/week XP, local leaderboard, achievement notices,
localStorage persistence. `app/components/panels/ProgressPanel.tsx` shows level, streak, goals, badges and leaderboard; solving a
challenge in Learn awards XP and shows the notice. Not done: course rewards (needs courses from section 13).

### Section 12 — Electronics Tools 2.0 (17 / 17 items)
`app/engine/calculators.ts`: series/parallel resistance, power, capacitor and inductor reactance and energy,
RC and RL time constants, settle time, battery runtime, frequency/period, PWM, resistor colour code both ways,
seven logic gates with truth tables, linear regulator loss and buck input current, unit conversion grouped by
quantity, engineering prefixes, ADC to volts. `app/components/panels/CalcPanel.tsx` renders 14 live cards inside Tools.

### Section 10 — Code Generator 2.0 (20 / 20 items)
`app/engine/codegen.ts`: six board profiles (Uno, Mega, Nano, ESP32, ESP8266, Pico) with digital/PWM/analog
pin maps and I2C/UART pins; device inference from the wiring (LED, buzzer, relay, fan, button, pot, LDR,
HC-SR04, servo, LCD, OLED, MPU6050, DHT11, NeoPixel, L298N); generated constants, setup, loop and helper
functions; warnings for non-PWM, non-ADC and non-I2C pins; library list per board.
`app/engine/zip.ts`: dependency-free ZIP writer (store + CRC32) for .ino and project archives.
`app/arduino.ts` is now a shim over the generator.

### Section 07 — Breadboard 2.0 (8 / 15 items)
`app/engine/breadboard.ts`: 400 and 830 hole geometry, columns of five split by the centre gap, four power
rails, group lookup, `boardShorts()` for the netlist, pin-in-hole connectivity, and shorted-row detection.

### Section 08 — Canvas Editor 2.0 (13 / 29 items)
`app/engine/canvasOps.ts`: rotate, flip, align (6 modes), distribute, copy/paste with fresh ids, grouping,
smart guides, auto layout. Wired in the editor: shift-click multi-select, Ctrl+A/C/V/D, Delete, align and
distribute toolbar.
Not wired yet: rotate/flip rendering (pin geometry must rotate with the part), grouping, guides, auto layout,
mini map, layers, lock/hide, redo.

### Section 06 — Component Library 2.0 (partial, see checklist)
14 new parts added with pins, models and ratings: capacitor, inductor, diode, zener, NPN transistor,
op-amp, 7805 regulator, LCD 16x2, OLED 0.96, seven segment, PIR, MPU6050, NeoPixel, fan.
A generic SVG body renders any part that has no bespoke art yet, so nothing is invisible on the canvas.
Library: search, categories, favourites (persisted), category + favourites filters.
Still missing: Arduino Nano, ESP8266, Pico, DHT22, IR, MQ-2, soil, RFID, BMP280, LCD 20x4, dot matrix,
MOSFET, resistor arrays, generic IC, stepper, speakers, custom components, datasheet links, bespoke SVG art.

### Section 04 — Circuit Debugger (17 / 17 items)
`app/engine/debug.ts`: 11 fault codes (short, open, reverse polarity, overvoltage, overcurrent, overpower,
floating pin, missing ground, pin conflict, incompatible component, incomplete connection), severity,
canvas location, measured values, suggestion, and a deduplicating `FaultLog` with timestamps.
`app/components/panels/DiagPanel.tsx`: fault list with severity colours, click-to-highlight on the canvas.

### Section 05 — Virtual Instruments (15 / 15 items)
`app/engine/instruments.ts`: multimeter (auto mode), voltmeter, ammeter, ohmmeter (sources off),
continuity, oscilloscope (trace, Vpp, RMS, DC), logic analyzer (levels, transitions, duty), frequency counter,
auto-ranging units, AC/DC flag, and `MeasurementLog`.
`app/components/panels/DiagPanel.tsx` instruments tab: instrument picker, two probe pickers, live readout, log.

### Section 03 — Dynamic Simulation (17 / 17 items)
`app/engine/transient.ts`: backward-Euler companion models for C and L, timeline stepping, recorded
voltage/current/power samples, `energyFromPower`, `seriesStats`.
`app/engine/signals.ts`: dc/sine/square/pulse/triangle/step waveforms with amplitude, frequency, duty and
phase; `pwmAverage`, `dutyForAverage`, `measuredDuty`, `measureFrequency`, `toLogicLevels`, `acStats`,
`analogRead`, `pwmFromDuty`.
`app/components/panels/TimeLab.tsx`: timeline scrubber, 0.25×–10× speed, play/pause/restart, two-probe SVG voltage graph.

Tests: RC charge and discharge, RL ramp, RLC ringing, PWM duty and frequency measurement, analog conversion.

### Section 02 — Electrical Pin System (14 / 17 items)
`app/engine/pins.ts`: pin domains (power, ground, digital, analog, pwm, i2c, spi, uart, passive), direction,
per-pin voltage range, current limit and logic level, `checkConnection()` with 10 rules (short, power conflict,
overvoltage, power-to-signal, output conflict, UART swap, I2C swap, level mismatch, ground-to-signal, PWM→analog),
`analyzeConnections()` over a whole project, and `describePin()` for the info panel.

Tests: `npm test` → 168 passing (`tests/engine/*.test.ts`).
Build: `npx next build` → static export, 4 static pages, clean TypeScript.

## Still open in the current phase
Section 02: analog output pins, full SPI pin set.
Sections 16-28: not started.
