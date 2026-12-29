import { describe, expect, it } from "vitest";
import { simulateTransient, seriesStats, energyFromPower } from "../../app/engine/transient";
import { analogRead, acStats, defaultWaveform, dutyForAverage, measureFrequency, measuredDuty, pwmAverage, pwmFromDuty, toLogicLevels, waveformValue } from "../../app/engine/signals";
import type { Netlist, NetlistElement } from "../../app/engine/types";

function net(nodeCount: number, ground: number, elements: Partial<NetlistElement>[]): Netlist {
  return {
    nodes: Array.from({ length: nodeCount }, (_, id) => ({ id, island: 0, isGround: id === ground, name: `n${id}`, terminals: [] })),
    elements: elements.map((e, i) => ({ id: `e${i}`, kind: "resistor", a: 0, b: 0, value: 1, compId: `c${i}`, role: "passive", ...e })) as NetlistElement[],
    islands: [Array.from({ length: nodeCount }, (_, i) => i)],
    floatingIslands: [],
    orphans: [],
  };
}

describe("RC circuits", () => {
  it("charges a capacitor towards the supply (one time constant ≈ 63%)", () => {
    const n = net(3, 2, [
      { kind: "vsource", a: 0, b: 2, value: 5 },
      { kind: "resistor", a: 0, b: 1, value: 1000 },
      { kind: "capacitor", a: 1, b: 2, value: 100e-6 },
    ]);
    const r = simulateTransient(n, { duration: 0.5, dt: 5e-5, sampleEvery: 20, initialCapVoltage: { e2: 0 } });
    expect(r.ok).toBe(true);
    const series = r.capacitorVoltages["e2"];
    expect(series.length).toBeGreaterThan(10);
    // tau = R*C = 0.1s → 5 * (1 - e^-1) = 3.16V
    const atTau = r.samples.findIndex((s) => s.t >= 0.1);
    expect(series[atTau]).toBeGreaterThan(3.0);
    expect(series[atTau]).toBeLessThan(3.35);
    // fully charged by 5 tau
    expect(series[series.length - 1]).toBeGreaterThan(4.9);
  });

  it("discharges a capacitor through the resistor when the source drops", () => {
    const n = net(3, 2, [
      { kind: "vsource", a: 0, b: 2, value: 5 },
      { kind: "resistor", a: 0, b: 1, value: 1000 },
      { kind: "capacitor", a: 1, b: 2, value: 100e-6 },
    ]);
    const r = simulateTransient(n, {
      duration: 0.7,
      dt: 5e-5,
      sampleEvery: 20,
      sourceValue: (e, t) => (e.kind === "vsource" ? (t < 0.5 ? 5 : 0) : undefined),
      initialCapVoltage: { e2: 0 },
    });
    const series = r.capacitorVoltages["e2"];
    const peak = Math.max(...series);
    expect(peak).toBeGreaterThan(4.8);
    const end = series[series.length - 1];
    // 0.2s of discharge = 2 tau → 5 * e^-2 ≈ 0.68V
    expect(end).toBeGreaterThan(0.4);
    expect(end).toBeLessThan(1.1);
  });
});

describe("RL circuits", () => {
  it("ramps the inductor current with L/R", () => {
    const n = net(3, 2, [
      { kind: "vsource", a: 0, b: 2, value: 5 },
      { kind: "resistor", a: 0, b: 1, value: 10 },
      { kind: "inductor", a: 1, b: 2, value: 1 },
    ]);
    const r = simulateTransient(n, { duration: 0.5, dt: 5e-5, sampleEvery: 20, initialIndCurrent: { e2: 0 } });
    const series = r.inductorCurrents["e2"];
    const atTau = r.samples.findIndex((s) => s.t >= 0.1);
    // tau = L/R = 0.1s → 0.5A * (1 - e^-1) = 0.316A
    expect(series[atTau]).toBeGreaterThan(0.29);
    expect(series[atTau]).toBeLessThan(0.34);
    expect(series[series.length - 1]).toBeGreaterThan(0.49);
  });
});

describe("RLC circuits", () => {
  it("rings on an underdamped series RLC", () => {
    const n = net(3, 2, [
      { kind: "vsource", a: 0, b: 2, value: 5 },
      { kind: "resistor", a: 0, b: 1, value: 10 },
      { kind: "inductor", a: 1, b: 2, value: 10e-3 },
      { kind: "capacitor", a: 2, b: 2, value: 1e-6 },
    ]);
    // build a proper series RLC: source -> R -> L -> C -> ground
    const n2 = net(4, 3, [
      { kind: "vsource", a: 0, b: 3, value: 5 },
      { kind: "resistor", a: 0, b: 1, value: 10 },
      { kind: "inductor", a: 1, b: 2, value: 10e-3 },
      { kind: "capacitor", a: 2, b: 3, value: 1e-6 },
    ]);
    const r = simulateTransient(n2, { duration: 0.02, dt: 2e-6, sampleEvery: 2, initialCapVoltage: { e3: 0 }, initialIndCurrent: { e2: 0 } });
    expect(r.ok).toBe(true);
    const v = r.capacitorVoltages["e3"];
    expect(v.length).toBeGreaterThan(50);
    // an underdamped response overshoots the 5V source before settling
    expect(Math.max(...v)).toBeGreaterThan(5.2);
    const stats = seriesStats(v);
    expect(stats.rms).toBeGreaterThan(0);
    expect(n.elements.length).toBe(4);
  });
});

describe("PWM and digital signals", () => {
  it("produces a 25% duty square wave and measures it back", () => {
    const w = defaultWaveform({ type: "pulse", amplitude: 5, offset: 0, frequency: 1000, duty: 0.25 });
    const dt = 1e-5;
    const samples: number[] = [];
    for (let t = 0; t < 0.01; t += dt) samples.push(waveformValue(w, t));
    expect(measuredDuty(samples)).toBeCloseTo(0.25, 1);
    expect(measureFrequency(samples, dt)).toBeCloseTo(1000, -1);
    expect(pwmAverage(5, 0.25)).toBeCloseTo(1.25, 6);
  });

  it("computes the duty cycle for a target average voltage", () => {
    expect(dutyForAverage(5, 3)).toBeCloseTo(0.6, 6);
    expect(pwmFromDuty(0.6)).toBe(153);
  });

  it("evaluates a sine wave at its quarter period", () => {
    const w = defaultWaveform({ type: "sine", amplitude: 2, offset: 2.5, frequency: 50 });
    expect(waveformValue(w, 0.005)).toBeCloseTo(4.5, 3);
    expect(waveformValue(w, 0.015)).toBeCloseTo(0.5, 3);
  });

  it("converts analog samples to logic levels and statistics", () => {
    const levels = toLogicLevels([0, 1, 2.4, 2.6, 5]);
    expect(levels).toEqual([0, 0, 0, 1, 1]);
    const stats = acStats([0, 5, 0, 5]);
    expect(stats.vpp).toBe(5);
    expect(stats.vdc).toBe(2.5);
    expect(analogRead(2.5, 5, 10)).toBe(512);
    expect(analogRead(9, 5, 10)).toBe(1023);
  });
});

describe("energy accounting", () => {
  it("integrates power over time", () => {
    expect(energyFromPower([1, 1, 1, 1], 0.5)).toBeCloseTo(2, 6);
  });
});
