import { describe, expect, it } from "vitest";
import { analyzeCircuit } from "../../app/engine/index";
import {
  continuity,
  formatMeasurement,
  frequencyCounter,
  logicAnalyzer,
  measureCurrent,
  measureResistance,
  measureVoltage,
  MeasurementLog,
  multimeter,
  oscilloscope,
  readInstrument,
  type InstrumentContext,
} from "../../app/engine/instruments";
import { simulateTransient } from "../../app/engine/transient";
import { defaultWaveform, waveformValue } from "../../app/engine/signals";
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

function context(components: PlacedComponent[], wires: Wire[]): InstrumentContext {
  const analysis = analyzeCircuit(components, wires);
  return { netlist: analysis.netlist, dc: analysis.dc };
}

describe("voltmeter and ammeter", () => {
  const components = [comp("b", "battery_9v"), comp("r1", "resistor_1k"), comp("r2", "resistor_1k")];
  const wires = [
    wire(["b", "vcc"], ["r1", "p1"]),
    wire(["r1", "p2"], ["r2", "p1"]),
    wire(["r2", "p2"], ["b", "gnd"]),
  ];

  it("measures the supply and the divider midpoint", () => {
    const ctx = context(components, wires);
    const supply = measureVoltage(ctx, { compId: "b", pinId: "vcc" });
    expect(supply.value).toBeCloseTo(9, 1);
    const mid = measureVoltage(ctx, { compId: "r1", pinId: "p2" }, { compId: "b", pinId: "gnd" });
    expect(mid.value).toBeGreaterThan(4.3);
    expect(mid.value).toBeLessThan(4.6);
  });

  it("measures current through a branch", () => {
    const ctx = context(components, wires);
    const current = measureCurrent(ctx, "r1");
    expect(current.value).toBeGreaterThan(0.004);
    expect(current.value).toBeLessThan(0.005);
  });

  it("reports volts with units", () => {
    const ctx = context(components, wires);
    const m = measureVoltage(ctx, { compId: "r1", pinId: "p2" });
    const formatted = formatMeasurement(m);
    expect(formatted.unit).toBe("V");
    expect(Number(formatted.text)).toBeGreaterThan(4);
  });
});

describe("ohmmeter and continuity", () => {
  const components = [comp("r1", "resistor_1k"), comp("r2", "resistor_1k")];

  it("measures series resistance between two probes", () => {
    const wires = [wire(["r1", "p2"], ["r2", "p1"])];
    const ctx = context(components, wires);
    const m = measureResistance(ctx, { compId: "r1", pinId: "p1" }, { compId: "r2", pinId: "p2" });
    expect(m.ok).toBe(true);
    expect(m.value).toBeCloseTo(2000, 0);
  });

  it("beeps on a connected path and stays quiet on an open one", () => {
    const wires = [wire(["r1", "p2"], ["r2", "p1"])];
    const ctx = context(components, wires);
    expect(continuity(ctx, { compId: "r1", pinId: "p1" }, { compId: "r2", pinId: "p2" }).value).toBe(0);
    expect(continuity(ctx, { compId: "r1", pinId: "p1" }, { compId: "r2", pinId: "p2" }, 5000).value).toBe(1);
    const isolated = context([comp("r3", "resistor_1k")], []);
    const result = continuity(isolated, { compId: "r3", pinId: "p1" }, { compId: "r3", pinId: "p2" });
    expect(result.value).toBe(0);
  });
});

describe("oscilloscope, logic analyzer and frequency counter", () => {
  const components = [comp("b", "battery_9v"), comp("r", "resistor_1k"), comp("c", "resistor_220")];
  const wires = [
    wire(["b", "vcc"], ["r", "p1"]),
    wire(["r", "p2"], ["c", "p1"]),
    wire(["c", "p2"], ["b", "gnd"]),
  ];

  it("records a trace with a timebase", () => {
    const base = context(components, wires);
    const transient = simulateTransient(base.netlist, { duration: 0.01, dt: 1e-5, sampleEvery: 5 });
    const ctx = { ...base, transient };
    const scope = oscilloscope(ctx, { compId: "r", pinId: "p2" });
    expect(scope.samples.length).toBeGreaterThan(50);
    expect(scope.timebase).toBeCloseTo(5e-5, 9);
    expect(scope.max).toBeGreaterThanOrEqual(scope.min);
  });

  it("reads logic levels from a square wave and counts its frequency", () => {
    const base = context(components, wires);
    const w = defaultWaveform({ type: "square", amplitude: 5, frequency: 1000, duty: 0.5 });
    const transient = simulateTransient(base.netlist, {
      duration: 0.01,
      dt: 1e-5,
      sampleEvery: 2,
      sourceValue: (e, t) => (e.kind === "vsource" ? waveformValue(w, t) : undefined),
    });
    const ctx = { ...base, transient };
    const probe = { compId: "r", pinId: "p1" };
    const logic = logicAnalyzer(ctx, probe);
    expect(logic.transitions).toBeGreaterThan(4);
    expect(logic.duty).toBeGreaterThan(0.3);
    expect(logic.duty).toBeLessThan(0.7);
    const freq = frequencyCounter(ctx, probe);
    expect(freq.value).toBeGreaterThan(800);
    expect(freq.value).toBeLessThan(1200);
  });

  it("returns a readable note when there is no signal", () => {
    const base = context(components, wires);
    const freq = frequencyCounter(base, { compId: "r", pinId: "p2" });
    expect(freq.ok).toBe(false);
    expect(freq.note).toBeTruthy();
  });
});

describe("multimeter auto mode and the measurement log", () => {
  it("picks voltage, then resistance, from the probes", () => {
    const components = [comp("b", "battery_9v"), comp("r", "resistor_1k")];
    const wires = [wire(["b", "vcc"], ["r", "p1"]), wire(["r", "p2"], ["b", "gnd"])];
    const ctx = context(components, wires);
    const acrossSupply = multimeter(ctx, { compId: "b", pinId: "vcc" }, { compId: "b", pinId: "gnd" });
    expect(acrossSupply.unit).toBe("V");
    expect(acrossSupply.value).toBeGreaterThan(8);
    const samePart = multimeter(ctx, { compId: "r", pinId: "p1" });
    expect(samePart.unit).toBe("A");
  });

  it("records measurements with timestamps", () => {
    const components = [comp("b", "battery_9v")];
    const ctx = context(components, []);
    const log = new MeasurementLog();
    log.record(measureVoltage(ctx, { compId: "b", pinId: "vcc" }), [{ compId: "b", pinId: "vcc" }], 0.1);
    log.record(measureVoltage(ctx, { compId: "b", pinId: "vcc" }), [{ compId: "b", pinId: "vcc" }], 0.2);
    expect(log.all()).toHaveLength(2);
    expect(log.all()[1].t).toBe(0.2);
    log.clear();
    expect(log.all()).toHaveLength(0);
  });

  it("routes every instrument kind through one entry point", () => {
    const components = [comp("b", "battery_9v"), comp("r", "resistor_1k")];
    const wires = [wire(["b", "vcc"], ["r", "p1"]), wire(["r", "p2"], ["b", "gnd"])];
    const ctx = context(components, wires);
    const kinds = ["multimeter", "voltmeter", "ammeter", "ohmmeter", "continuity", "oscilloscope", "logic-analyzer", "frequency-counter"] as const;
    for (const kind of kinds) {
      const m = readInstrument(kind, ctx, { compId: "r", pinId: "p1" }, { compId: "b", pinId: "gnd" });
      expect(m.instrument).toBe(kind);
      expect(typeof m.value).toBe("number");
    }
  });
});
