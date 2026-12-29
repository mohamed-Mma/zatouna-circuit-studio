import { describe, expect, it } from "vitest";
import { CHALLENGES_2, CHALLENGE_CATEGORIES, challengeProgressPercent, challengesByCategory, customChallenge, emptyChallengeProgress, evaluateChallenge, recordAttempt } from "../../app/engine/challenges2";
import { analyzeCircuit } from "../../app/engine/index";
import type { ComponentKind, PlacedComponent, Wire } from "../../app/data/catalog";

const comp = (id: string, kind: ComponentKind): PlacedComponent => ({ id, kind, x: 0, y: 0, isOn: true, sliderValue: 50 });
const wire = (a: [string, string], b: [string, string]): Wire => ({
  id: `w_${a.join("")}_${b.join("")}`,
  fromCompId: a[0],
  fromPinId: a[1],
  toCompId: b[0],
  toPinId: b[1],
  color: "#fff",
});

describe("challenge definitions", () => {
  it("covers every category with hints and a solution", () => {
    for (const category of CHALLENGE_CATEGORIES) {
      const list = challengesByCategory(category);
      if (category === "breadboard") continue; // covered by the breadboard section
      expect(list.length, category).toBeGreaterThan(0);
    }
    for (const challenge of CHALLENGES_2) {
      expect(challenge.requirements.length).toBeGreaterThan(0);
      expect(challenge.solutionText.length).toBeGreaterThan(0);
      expect(challenge.xp).toBeGreaterThan(0);
    }
  });

  it("has at least one timed challenge", () => {
    expect(CHALLENGES_2.some((c) => (c.timeLimitSec ?? 0) > 0)).toBe(true);
  });
});

describe("evaluation", () => {
  const led = CHALLENGES_2.find((c) => c.id === "ch-led-basic")!;

  it("passes a correct LED circuit", () => {
    const components = [comp("b", "battery_9v"), comp("r", "resistor_220"), comp("l", "led_red")];
    const wires = [
      wire(["b", "vcc"], ["r", "p1"]),
      wire(["r", "p2"], ["l", "anode"]),
      wire(["l", "cathode"], ["b", "gnd"]),
    ];
    const result = evaluateChallenge(led, components, wires, analyzeCircuit(components, wires));
    expect(result.passed).toBe(true);
    expect(result.checks.every((c) => c.ok)).toBe(true);
  });

  it("fails when the resistor is missing", () => {
    const components = [comp("b", "battery_9v"), comp("l", "led_red")];
    const wires = [wire(["b", "vcc"], ["l", "anode"]), wire(["l", "cathode"], ["b", "gnd"])];
    const result = evaluateChallenge(led, components, wires, analyzeCircuit(components, wires));
    expect(result.passed).toBe(false);
    expect(result.checks.find((c) => !c.ok)).toBeDefined();
  });

  it("fails the ESP32 challenge when a 5V part is used", () => {
    const esp = CHALLENGES_2.find((c) => c.id === "ch-esp32-sensor")!;
    const components = [comp("e", "esp32"), comp("o", "oled_096")];
    const wires = [
      wire(["e", "vin"], ["o", "vcc"]),
      wire(["e", "gnd_t"], ["o", "gnd"]),
      wire(["e", "d21"], ["o", "sda"]),
      wire(["e", "d22"], ["o", "scl"]),
    ];
    const result = evaluateChallenge(esp, components, wires, analyzeCircuit(components, wires));
    expect(result.checks.map((c) => c.label)).toContain("الشاشة متغذية");
  });

  it("checks code requirements when code is given", () => {
    const arduino = CHALLENGES_2.find((c) => c.id === "ch-arduino-led")!;
    const components = [comp("u", "arduino_uno"), comp("r", "resistor_220"), comp("l", "led_red")];
    const wires = [
      wire(["u", "d9"], ["r", "p1"]),
      wire(["r", "p2"], ["l", "anode"]),
      wire(["l", "cathode"], ["u", "gnd1"]),
    ];
    const withoutCode = evaluateChallenge(arduino, components, wires);
    expect(withoutCode.passed).toBe(false);
    const withCode = evaluateChallenge(arduino, components, wires, analyzeCircuit(components, wires), "digitalWrite(9, HIGH);");
    expect(withCode.passed).toBe(true);
  });

  it("supports custom challenges", () => {
    const custom = customChallenge("دائرة من عندي", ["battery_9v", "resistor_1k"]);
    const components = [comp("b", "battery_9v"), comp("r", "resistor_1k")];
    const wires = [wire(["b", "vcc"], ["r", "p1"]), wire(["r", "p2"], ["b", "gnd"])];
    const result = evaluateChallenge(custom, components, wires, analyzeCircuit(components, wires));
    expect(result.passed).toBe(true);
  });
});

describe("challenge progress", () => {
  it("counts attempts and only records a solve once", () => {
    let progress = emptyChallengeProgress();
    progress = recordAttempt(progress, "ch-led-basic", false);
    progress = recordAttempt(progress, "ch-led-basic", true);
    progress = recordAttempt(progress, "ch-led-basic", true);
    expect(progress.attempts["ch-led-basic"]).toBe(3);
    expect(progress.solved).toEqual(["ch-led-basic"]);
    expect(challengeProgressPercent(progress)).toBeGreaterThan(0);
  });
});

describe("breadboard challenges", () => {
  const comp = (id: string, kind: PlacedComponent["kind"], x: number, y: number): PlacedComponent => ({
    id, kind, x, y, isOn: true, sliderValue: 50,
  });

  it("ships breadboard challenges in the breadboard category", () => {
    const list = challengesByCategory("breadboard");
    expect(list.length).toBeGreaterThanOrEqual(3);
    expect(list.map((c) => c.id)).toContain("ch-bb-link");
  });

  it("fails the plug challenge until the LED is actually in a hole", () => {
    const challenge = CHALLENGES_2.find((c) => c.id === "ch-bb-plug")!;
    const components = [comp("bb", "breadboard", 0, 0), comp("led", "led_red", 100, 0), comp("bat", "battery_9v", 200, 0)];
    const withoutBoard = evaluateChallenge(challenge, components, []);
    expect(withoutBoard.checks.find((c) => c.label.includes("فتحات"))?.ok).toBe(false);

    const boards = [{ boardCompId: "bb", kind: "breadboard_400" as const, placements: [{ compId: "led", pinId: "anode", holeId: "h5a" }] }];
    const withBoard = evaluateChallenge(challenge, components, [], undefined, undefined, boards);
    expect(withBoard.checks.find((c) => c.label.includes("فتحات"))?.ok).toBe(true);
  });

  it("passes the link challenge only when the board joins the two parts", () => {
    const challenge = CHALLENGES_2.find((c) => c.id === "ch-bb-link")!;
    const components = [comp("bb", "breadboard", 0, 0), comp("led", "led_red", 100, 0), comp("r1", "resistor_1k", 200, 0)];
    const boards = [
      {
        boardCompId: "bb",
        kind: "breadboard_400" as const,
        placements: [
          { compId: "led", pinId: "cathode", holeId: "h7a" },
          { compId: "r1", pinId: "p1", holeId: "h7d" },
        ],
      },
    ];
    const result = evaluateChallenge(challenge, components, [], undefined, undefined, boards);
    expect(result.checks.find((c) => c.label.includes("متوصلين"))?.ok).toBe(true);
  });
});
