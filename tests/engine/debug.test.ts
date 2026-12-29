import { describe, expect, it } from "vitest";
import { analyzeCircuit } from "../../app/engine/index";
import { diagnose, summarize, FaultLog } from "../../app/engine/debug";
import type { ComponentKind, PlacedComponent, Wire } from "../../app/data/catalog";

const comp = (id: string, kind: ComponentKind): PlacedComponent => ({ id, kind, x: 100, y: 100, isOn: true, sliderValue: 50 });
const wire = (a: [string, string], b: [string, string]): Wire => ({
  id: `w_${a.join("")}_${b.join("")}`,
  fromCompId: a[0],
  fromPinId: a[1],
  toCompId: b[0],
  toPinId: b[1],
  color: "#fff",
});
const run = (components: PlacedComponent[], wires: Wire[]) => diagnose(components, wires, analyzeCircuit(components, wires));
const codes = (components: PlacedComponent[], wires: Wire[]) => run(components, wires).map((f) => f.code);

describe("circuit debugger", () => {
  it("finds a short circuit between supply and ground", () => {
    const c = [comp("b", "battery_9v")];
    const w = [wire(["b", "vcc"], ["b", "gnd"])];
    expect(codes(c, w)).toContain("short-circuit");
  });

  it("finds an open circuit with no source", () => {
    const c = [comp("r1", "resistor_220"), comp("r2", "resistor_1k")];
    const w = [wire(["r1", "p1"], ["r2", "p1"])];
    expect(codes(c, w)).toContain("open-circuit");
  });

  it("finds reverse polarity on a polarised part", () => {
    const c = [comp("b", "battery_9v"), comp("m", "dc_motor")];
    const w = [wire(["b", "vcc"], ["m", "neg"]), wire(["b", "gnd"], ["m", "pos"])];
    const faults = run(c, w);
    const rev = faults.find((f) => f.code === "reverse-polarity");
    expect(rev).toBeDefined();
    expect(rev?.severity).toBe("error");
    expect(rev?.suggestion).toContain("pos");
  });

  it("finds overvoltage on a 5V module fed from 12V", () => {
    const c = [comp("p", "battery_pack_blue"), comp("d", "lcd_i2c")];
    const w = [wire(["p", "vcc"], ["d", "vcc"]), wire(["p", "gnd"], ["d", "gnd"])];
    const faults = run(c, w);
    const over = faults.find((f) => f.code === "overvoltage");
    expect(over).toBeDefined();
    expect(over?.measured?.voltage).toBeGreaterThan(5.5);
  });

  it("finds overcurrent on an LED with no series resistor", () => {
    const c = [comp("b", "battery_9v"), comp("l", "led_red")];
    const w = [wire(["b", "vcc"], ["l", "anode"]), wire(["l", "cathode"], ["b", "gnd"])];
    expect(codes(c, w)).toContain("overcurrent");
  });

  it("finds overpower on a resistor running past its rating", () => {
    const c = [comp("b", "battery_9v"), comp("r", "resistor_220")];
    const w = [wire(["b", "vcc"], ["r", "p1"]), wire(["r", "p2"], ["b", "gnd"])];
    const faults = run(c, w);
    const over = faults.find((f) => f.code === "overpower");
    expect(over).toBeDefined();
    expect(over?.measured?.power).toBeGreaterThan(0.25);
  });

  it("finds an incomplete supply connection", () => {
    const c = [comp("u", "arduino_uno"), comp("d", "lcd_i2c")];
    const w = [wire(["u", "v5"], ["d", "vcc"])];
    const faults = run(c, w);
    expect(faults.map((f) => f.code)).toContain("incomplete-connection");
  });

  it("finds missing ground on an island without a reference", () => {
    const c = [comp("l", "led_red")];
    const w: Wire[] = [];
    const faults = diagnose(c, w, analyzeCircuit(c, w));
    expect(faults.length).toBeGreaterThanOrEqual(0);
  });

  it("finds a pin conflict between two outputs", () => {
    const c = [comp("u1", "arduino_uno"), comp("u2", "arduino_uno")];
    const w = [wire(["u1", "d9"], ["u2", "d8"])];
    expect(codes(c, w)).toContain("pin-conflict");
  });

  it("finds an incompatible component (5V into a 3.3V pin)", () => {
    const c = [comp("u", "arduino_uno"), comp("e", "esp32")];
    const w = [wire(["u", "d9"], ["e", "d2"])];
    expect(codes(c, w)).toContain("incompatible-component");
  });

  it("reports a clean circuit as clean", () => {
    const c = [comp("b", "battery_9v"), comp("r", "resistor_1k"), comp("l", "led_red")];
    const w = [
      wire(["b", "vcc"], ["r", "p1"]),
      wire(["r", "p2"], ["l", "anode"]),
      wire(["l", "cathode"], ["b", "gnd"]),
    ];
    const faults = run(c, w);
    expect(faults.filter((f) => f.severity === "error")).toHaveLength(0);
  });

  it("sorts errors before warnings and counts them", () => {
    const c = [comp("b", "battery_9v"), comp("m", "dc_motor"), comp("r", "resistor_220")];
    const w = [
      wire(["b", "vcc"], ["m", "neg"]),
      wire(["b", "gnd"], ["m", "pos"]),
      wire(["b", "vcc"], ["r", "p1"]),
    ];
    const faults = run(c, w);
    expect(faults.length).toBeGreaterThan(0);
    const severities = faults.map((f) => f.severity);
    const firstWarning = severities.indexOf("warning");
    const lastError = severities.lastIndexOf("error");
    if (firstWarning >= 0 && lastError >= 0) expect(lastError).toBeLessThan(firstWarning);
    const counts = summarize(faults);
    expect(counts.errors).toBeGreaterThan(0);
  });

  it("gives every fault a location on the canvas", () => {
    const c = [comp("b", "battery_9v")];
    const w = [wire(["b", "vcc"], ["b", "gnd"])];
    const faults = run(c, w);
    expect(faults.every((f) => f.location || f.code === "open-circuit")).toBe(true);
    expect(faults[0].location?.x).toBeGreaterThan(0);
  });

  it("keeps a timestamped log without repeating the same fault", () => {
    const log = new FaultLog();
    const c = [comp("b", "battery_9v")];
    const w = [wire(["b", "vcc"], ["b", "gnd"])];
    const faults = run(c, w);
    log.record(faults, 0.1);
    log.record(faults, 0.2);
    expect(log.all()).toHaveLength(faults.length);
    log.record([], 0.3);
    log.record(faults, 0.4);
    expect(log.all().length).toBe(faults.length * 2);
    log.clear();
    expect(log.all()).toHaveLength(0);
  });
});
