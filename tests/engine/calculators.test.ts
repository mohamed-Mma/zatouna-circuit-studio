import { describe, expect, it } from "vitest";
import {
  adcToVolts,
  batteryRuntime,
  buckEstimate,
  capacitorEnergy,
  capacitorReactance,
  colorsFromResistor,
  convertUnit,
  frequencyFromPeriod,
  fromPrefix,
  inductorEnergy,
  inductorReactance,
  ledResistor,
  logicGate,
  ohmsLaw,
  parallelResistance,
  powerOf,
  pwmValues,
  rcTimeConstant,
  regulatorLoss,
  resistorFromColors,
  rlTimeConstant,
  seriesResistance,
  settleTime,
  toPrefix,
  truthTable,
  voltageDivider,
} from "../../app/engine/calculators";

describe("resistive calculators", () => {
  it("adds series and combines parallel resistances", () => {
    expect(seriesResistance([220, 330, 1000])).toBe(1550);
    expect(parallelResistance([1000, 1000])).toBeCloseTo(500, 6);
    expect(parallelResistance([100, 200, 300])).toBeCloseTo(1 / (1 / 100 + 1 / 200 + 1 / 300), 6);
    expect(parallelResistance([])).toBe(0);
  });

  it("solves Ohm's law and power", () => {
    expect(ohmsLaw(9, 0, 1000).current).toBeCloseTo(0.009, 6);
    expect(ohmsLaw(0, 0.02, 470).voltage).toBeCloseTo(9.4, 6);
    expect(powerOf(5, 0.02)).toBeCloseTo(0.1, 6);
  });

  it("sizes an LED resistor and picks an E12 value", () => {
    const r = ledResistor(9, 2, 20);
    expect(r.ohms).toBeCloseTo(350, 6);
    expect(r.nearest).toBeGreaterThanOrEqual(350);
    expect(r.powerW).toBeCloseTo(0.14, 6);
  });

  it("splits voltage and reports current", () => {
    const d = voltageDivider(9, 1000, 1000);
    expect(d.vout).toBeCloseTo(4.5, 6);
    expect(d.current).toBeCloseTo(0.0045, 6);
    expect(voltageDivider(9, 0, 0)).toEqual({ vout: 0, current: 0 });
  });
});

describe("reactive calculators", () => {
  it("computes reactance, energy and time constants", () => {
    expect(capacitorReactance(100e-6, 50)).toBeCloseTo(31.83, 1);
    expect(inductorReactance(10e-3, 50)).toBeCloseTo(3.14, 2);
    expect(capacitorEnergy(100e-6, 10)).toBeCloseTo(0.005, 6);
    expect(inductorEnergy(0.01, 2)).toBeCloseTo(0.02, 6);
    expect(rcTimeConstant(1000, 100e-6)).toBeCloseTo(0.1, 9);
    expect(rlTimeConstant(1, 10)).toBeCloseTo(0.1, 9);
    expect(settleTime(0.1, 0.99)).toBeCloseTo(0.4605, 3);
  });

  it("estimates battery runtime and PWM values", () => {
    expect(batteryRuntime(2000, 200)).toBeCloseTo(8.5, 6);
    expect(batteryRuntime(1000, 0)).toBe(Infinity);
    expect(frequencyFromPeriod(0.002)).toBeCloseTo(500, 6);
    const pwm = pwmValues(5, 0.4);
    expect(pwm.average).toBeCloseTo(2, 6);
    expect(pwm.code255).toBe(102);
  });
});

describe("resistor colour code", () => {
  it("reads a four band resistor", () => {
    // brown, black, red, gold = 1k 5%
    const r = resistorFromColors([1, 0, 2, 10]);
    expect(r?.ohms).toBe(1000);
    expect(r?.tolerance).toBe(5);
  });

  it("writes the bands for a value", () => {
    const bands = colorsFromResistor(4700);
    expect(bands).not.toBeNull();
    const back = resistorFromColors(bands!);
    expect(back?.ohms).toBe(4700);
    expect(colorsFromResistor(0)).toBeNull();
  });
});

describe("logic gates", () => {
  it("evaluates every gate and its truth table", () => {
    expect(logicGate("AND", true, true)).toBe(true);
    expect(logicGate("NAND", true, true)).toBe(false);
    expect(logicGate("XOR", true, false)).toBe(true);
    expect(logicGate("NOT", false)).toBe(true);
    expect(truthTable("AND")).toHaveLength(4);
    expect(truthTable("NOT")).toHaveLength(2);
    expect(truthTable("OR").filter((r) => r.out)).toHaveLength(3);
  });
});

describe("regulators, units and ADC", () => {
  it("computes linear regulator loss and buck input current", () => {
    const loss = regulatorLoss(12, 5, 0.5);
    expect(loss.watts).toBeCloseTo(3.5, 6);
    expect(loss.efficiency).toBeCloseTo(5 / 12, 6);
    expect(buckEstimate(12, 5, 0.5).inputCurrent).toBeCloseTo(0.2315, 3);
  });

  it("converts units and prefixes", () => {
    expect(convertUnit(1000, "mA", "A")).toBeCloseTo(1, 9);
    expect(convertUnit(0.1, "µF", "nF")).toBeCloseTo(100, 6);
    expect(convertUnit(1, "V", "W")).toBeNull();
    expect(fromPrefix(4.7, "k")).toBeCloseTo(4700, 6);
    expect(toPrefix(0.0047).prefix).toBe("m");
    expect(toPrefix(4700).text).toBe("4.7 k");
  });

  it("converts an ADC reading to volts", () => {
    expect(adcToVolts(512, 10, 5)).toBeCloseTo(2.502, 3);
    expect(adcToVolts(9999, 10, 5)).toBeCloseTo(5, 6);
  });
});
