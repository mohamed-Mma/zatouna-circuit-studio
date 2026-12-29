// ==========================================
// Electronics Tools 2.0 — الأدوات الهندسية
// Pure calculators: every function is total, clamped and testable.
// ==========================================

export const seriesResistance = (values: number[]): number => values.reduce((sum, r) => sum + r, 0);

export function parallelResistance(values: number[]): number {
  const valid = values.filter((r) => r > 0);
  if (valid.length === 0) return 0;
  return 1 / valid.reduce((sum, r) => sum + 1 / r, 0);
}

export const ohmsLaw = (v: number, i: number, r: number) => ({
  voltage: v || i * r,
  current: i || (r ? v / r : 0),
  resistance: r || (i ? v / i : 0),
  power: v * i,
});

export const powerOf = (v: number, i: number): number => v * i;

export function ledResistor(supply: number, forward: number, currentMa: number): { ohms: number; nearest: number; powerW: number } {
  const current = Math.max(currentMa, 0.1) / 1000;
  const ohms = Math.max(0, (supply - forward) / current);
  const nearest = E12.find((r) => r >= ohms) ?? ohms;
  return { ohms, nearest, powerW: (supply - forward) * current };
}

export const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82].flatMap((base) =>
  [1, 10, 100, 1000, 10000].map((mult) => base * mult)
);

export function voltageDivider(vin: number, r1: number, r2: number): { vout: number; current: number } {
  const total = r1 + r2;
  if (total <= 0) return { vout: 0, current: 0 };
  return { vout: (vin * r2) / total, current: vin / total };
}

/** Capacitive reactance at a frequency. */
export function capacitorReactance(farads: number, hertz: number): number {
  if (farads <= 0 || hertz <= 0) return Infinity;
  return 1 / (2 * Math.PI * hertz * farads);
}

/** Inductive reactance at a frequency. */
export function inductorReactance(henries: number, hertz: number): number {
  if (henries <= 0 || hertz <= 0) return 0;
  return 2 * Math.PI * hertz * henries;
}

/** Energy stored in a capacitor. */
export function capacitorEnergy(farads: number, volts: number): number {
  return 0.5 * farads * volts * volts;
}

/** Energy stored in an inductor. */
export function inductorEnergy(henries: number, amps: number): number {
  return 0.5 * henries * amps * amps;
}

/** RC time constant in seconds. */
export function rcTimeConstant(ohms: number, farads: number): number {
  return ohms * farads;
}

/** RL time constant in seconds. */
export function rlTimeConstant(henries: number, ohms: number): number {
  return ohms > 0 ? henries / ohms : 0;
}

/** Time to reach a fraction of the final value (default 99%). */
export function settleTime(tau: number, fraction = 0.99): number {
  if (fraction <= 0 || fraction >= 1) return 0;
  return -tau * Math.log(1 - fraction);
}

/** Battery runtime in hours. */
export function batteryRuntime(capacityMah: number, drawMa: number, efficiency = 0.85): number {
  if (drawMa <= 0) return Infinity;
  return (capacityMah * efficiency) / drawMa;
}

/** Frequency from period in seconds. */
export const frequencyFromPeriod = (seconds: number): number => (seconds > 0 ? 1 / seconds : 0);

/** Period from frequency in hertz. */
export const periodFromFrequency = (hertz: number): number => (hertz > 0 ? 1 / hertz : 0);

/** PWM average voltage and duty for a target. */
export function pwmValues(highVolts: number, duty: number) {
  const d = Math.min(1, Math.max(0, duty));
  return { average: highVolts * d, dutyPercent: d * 100, code255: Math.round(d * 255) };
}

/** Frequency of an RC oscillator (555 astable, 50% duty approximation). */
export function rcOscillatorFrequency(ohms: number, farads: number): number {
  const t = rcTimeConstant(ohms, farads);
  return t > 0 ? 1 / (1.4 * t) : 0;
}

export interface ColorBand {
  color: string;
  digit?: number;
  multiplier?: number;
  tolerance?: number;
  hex: string;
}

export const RESISTOR_COLORS: ColorBand[] = [
  { color: "أسود", digit: 0, multiplier: 1, hex: "#111827" },
  { color: "بني", digit: 1, multiplier: 10, tolerance: 1, hex: "#7c2d12" },
  { color: "أحمر", digit: 2, multiplier: 100, tolerance: 2, hex: "#dc2626" },
  { color: "برتقالي", digit: 3, multiplier: 1000, hex: "#ea580c" },
  { color: "أصفر", digit: 4, multiplier: 10000, hex: "#facc15" },
  { color: "أخضر", digit: 5, multiplier: 100000, tolerance: 0.5, hex: "#16a34a" },
  { color: "أزرق", digit: 6, multiplier: 1000000, tolerance: 0.25, hex: "#2563eb" },
  { color: "بنفسجي", digit: 7, multiplier: 10000000, tolerance: 0.1, hex: "#7c3aed" },
  { color: "رمادي", digit: 8, multiplier: 100000000, hex: "#6b7280" },
  { color: "أبيض", digit: 9, multiplier: 1000000000, hex: "#f8fafc" },
  { color: "ذهبي", multiplier: 0.1, tolerance: 5, hex: "#d4af37" },
  { color: "فضي", multiplier: 0.01, tolerance: 10, hex: "#cbd5e1" },
];

/** Resistor value from four colour bands. */
export function resistorFromColors(bands: number[]): { ohms: number; tolerance: number } | null {
  if (bands.length < 3) return null;
  const [b1, b2, mult, tol] = bands;
  const d1 = RESISTOR_COLORS[b1]?.digit;
  const d2 = RESISTOR_COLORS[b2]?.digit;
  const m = RESISTOR_COLORS[mult]?.multiplier;
  if (d1 === undefined || d2 === undefined || m === undefined) return null;
  return { ohms: (d1 * 10 + d2) * m, tolerance: RESISTOR_COLORS[tol ?? -1]?.tolerance ?? 20 };
}

/** Four colour bands for a resistor value. */
export function colorsFromResistor(ohms: number): number[] | null {
  if (!Number.isFinite(ohms) || ohms <= 0) return null;
  let value = ohms;
  let multIndex = 0;
  while (value >= 100 && multIndex < 9) {
    value /= 10;
    multIndex++;
  }
  const d1 = Math.floor(value / 10) % 10;
  const d2 = Math.floor(value) % 10;
  const findDigit = (d: number) => RESISTOR_COLORS.findIndex((c) => c.digit === d);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const findMult = (m: number) => {
    const target = 10 ** multIndex;
    return RESISTOR_COLORS.findIndex((c) => c.multiplier === target);
  };
  const a = findDigit(d1);
  const b = findDigit(d2);
  const c = findMult(multIndex);
  if (a < 0 || b < 0 || c < 0) return null;
  return [a, b, c, 10];
}

export type LogicGate = "AND" | "OR" | "NOT" | "NAND" | "NOR" | "XOR" | "XNOR";

export function logicGate(gate: LogicGate, a: boolean, b = false): boolean {
  switch (gate) {
    case "AND":
      return a && b;
    case "OR":
      return a || b;
    case "NOT":
      return !a;
    case "NAND":
      return !(a && b);
    case "NOR":
      return !(a || b);
    case "XOR":
      return a !== b;
    case "XNOR":
      return a === b;
    default:
      return false;
  }
}

export function truthTable(gate: LogicGate): { a: boolean; b: boolean; out: boolean }[] {
  if (gate === "NOT") return [true, false].map((a) => ({ a, b: false, out: logicGate(gate, a) }));
  const rows: { a: boolean; b: boolean; out: boolean }[] = [];
  for (const a of [false, true]) for (const b of [false, true]) rows.push({ a, b, out: logicGate(gate, a, b) });
  return rows;
}

/** Linear regulator dissipation and efficiency. */
export function regulatorLoss(vin: number, vout: number, currentA: number): { watts: number; efficiency: number } {
  const drop = Math.max(0, vin - vout);
  const watts = drop * currentA;
  const efficiency = vin > 0 ? (vout * currentA) / (vin * currentA) : 0;
  return { watts, efficiency };
}

/** Buck converter estimate. */
export function buckEstimate(vin: number, vout: number, currentA: number, efficiency = 0.9): { inputCurrent: number } {
  if (vin <= 0) return { inputCurrent: 0 };
  return { inputCurrent: (vout * currentA) / (vin * efficiency) };
}

export const PREFIXES: { prefix: string; factor: number; name: string }[] = [
  { prefix: "p", factor: 1e-12, name: "pico" },
  { prefix: "n", factor: 1e-9, name: "nano" },
  { prefix: "µ", factor: 1e-6, name: "micro" },
  { prefix: "m", factor: 1e-3, name: "milli" },
  { prefix: "", factor: 1, name: "unit" },
  { prefix: "k", factor: 1e3, name: "kilo" },
  { prefix: "M", factor: 1e6, name: "mega" },
  { prefix: "G", factor: 1e9, name: "giga" },
];

/** Convert a value with a unit prefix into its base value. */
export function fromPrefix(value: number, prefix: string): number {
  const entry = PREFIXES.find((p) => p.prefix === prefix);
  return entry ? value * entry.factor : value;
}

/** Express a base value with the most suitable prefix. */
export function toPrefix(value: number): { value: number; prefix: string; text: string } {
  const abs = Math.abs(value);
  if (abs === 0) return { value: 0, prefix: "", text: "0" };
  const ordered = [...PREFIXES].sort((a, b) => b.factor - a.factor);
  const chosen = ordered.find((p) => abs >= p.factor) ?? PREFIXES[0];
  const scaled = value / chosen.factor;
  return { value: scaled, prefix: chosen.prefix, text: `${Number(scaled.toFixed(3))} ${chosen.prefix}` };
}

const UNIT_GROUPS: Record<string, Record<string, number>> = {
  resistance: { "Ω": 1, ohm: 1, "kΩ": 1e3, "MΩ": 1e6 },
  voltage: { V: 1, mV: 1e-3, kV: 1e3 },
  current: { A: 1, mA: 1e-3, "µA": 1e-6 },
  capacitance: { F: 1, mF: 1e-3, "µF": 1e-6, nF: 1e-9, pF: 1e-12 },
  inductance: { H: 1, mH: 1e-3, "µH": 1e-6 },
  power: { W: 1, mW: 1e-3 },
  frequency: { Hz: 1, kHz: 1e3, MHz: 1e6 },
};

/** Convert between units of the same quantity. */
export function convertUnit(value: number, from: string, to: string): number | null {
  for (const units of Object.values(UNIT_GROUPS)) {
    const f = units[from];
    const t = units[to];
    if (f !== undefined && t !== undefined) return (value * f) / t;
  }
  return null;
}

/** Units grouped by quantity, for the converter dropdowns. */
export function unitGroups(): Record<string, string[]> {
  return Object.fromEntries(Object.entries(UNIT_GROUPS).map(([k, v]) => [k, Object.keys(v)]));
}

/** Voltage seen by an ADC pin for a given reading. */
export function adcToVolts(reading: number, bits = 10, reference = 5): number {
  const max = 2 ** bits - 1;
  return (Math.min(max, Math.max(0, reading)) / max) * reference;
}
