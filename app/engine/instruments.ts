// ==========================================
// Virtual Instruments — أجهزة القياس
// Probes measure the solved circuit: voltage between two points,
// current through a part, resistance with the sources off,
// continuity, waveforms, logic levels and frequency.
// ==========================================
import type { Netlist } from "./types";
import type { DcAnalysis } from "./types";
import type { TransientResult } from "./transient";
import { equivalentResistance } from "./dc";
import { acStats, measureFrequency, measuredDuty, toLogicLevels } from "./signals";

export type InstrumentKind =
  | "multimeter"
  | "voltmeter"
  | "ammeter"
  | "ohmmeter"
  | "continuity"
  | "oscilloscope"
  | "logic-analyzer"
  | "frequency-counter";

export interface Probe {
  compId: string;
  pinId: string;
}

export interface Measurement {
  instrument: InstrumentKind;
  mode: string;
  label: string;
  value: number;
  unit: string;
  ac: boolean;
  ok: boolean;
  note?: string;
}

export interface InstrumentContext {
  netlist: Netlist;
  dc: DcAnalysis;
  transient?: TransientResult;
}

export function nodeOfPin(netlist: Netlist, probe: Probe): number | null {
  const node = netlist.nodes.find((n) =>
    n.terminals.some((t) => t.compId === probe.compId && t.pinId === probe.pinId)
  );
  return node ? node.id : null;
}

/** Volts between two probes. */
export function measureVoltage(ctx: InstrumentContext, red: Probe, black?: Probe): Measurement {
  const a = nodeOfPin(ctx.netlist, red);
  const b = black ? nodeOfPin(ctx.netlist, black) : null;
  if (a === null) {
    return { instrument: "voltmeter", mode: "DC", label: "جهد", value: 0, unit: "V", ac: false, ok: false, note: "الطرف مش موجود" };
  }
  const va = ctx.dc.nodeVoltages[a] ?? 0;
  const vb = b === null ? 0 : ctx.dc.nodeVoltages[b] ?? 0;
  return {
    instrument: "voltmeter",
    mode: "DC",
    label: "جهد",
    value: va - vb,
    unit: "V",
    ac: false,
    ok: ctx.dc.ok,
  };
}

/** Current through a component, in amps. */
export function measureCurrent(ctx: InstrumentContext, compId: string): Measurement {
  const elements = ctx.netlist.elements.filter((e) => e.compId === compId);
  if (elements.length === 0) {
    return { instrument: "ammeter", mode: "DC", label: "تيار", value: 0, unit: "A", ac: false, ok: false, note: "مفيش عنصر" };
  }
  const total = elements.reduce((sum, e) => sum + Math.abs(ctx.dc.componentCurrent[`${compId}:${e.id}`] ?? 0), 0);
  return { instrument: "ammeter", mode: "DC", label: "تيار", value: total, unit: "A", ac: false, ok: ctx.dc.ok };
}

/** Resistance between two probes with the sources turned off. */
export function measureResistance(ctx: InstrumentContext, a: Probe, b: Probe): Measurement {
  const na = nodeOfPin(ctx.netlist, a);
  const nb = nodeOfPin(ctx.netlist, b);
  if (na === null || nb === null) {
    return { instrument: "ohmmeter", mode: "R", label: "مقاومة", value: 0, unit: "Ω", ac: false, ok: false, note: "طرف غير موجود" };
  }
  const r = equivalentResistance(ctx.netlist, na, nb);
  return {
    instrument: "ohmmeter",
    mode: "R",
    label: "مقاومة",
    value: r.ohms ?? Infinity,
    unit: "Ω",
    ac: false,
    ok: r.ok,
    note: r.reason,
  };
}

/** Continuity: is there a low-resistance path (default < 5Ω)? */
export function continuity(ctx: InstrumentContext, a: Probe, b: Probe, threshold = 5): Measurement {
  const r = measureResistance(ctx, a, b);
  const connected = r.ok && r.value <= threshold;
  return {
    instrument: "continuity",
    mode: "CONT",
    label: "استمرارية",
    value: connected ? 1 : 0,
    unit: connected ? "موصول" : "مفتوح",
    ac: false,
    ok: r.ok,
    note: r.ok ? `${r.value.toFixed(2)}Ω` : r.note,
  };
}

/** Sample a probe voltage over the recorded transient. */
export function traceOf(ctx: InstrumentContext, probe: Probe): number[] {
  if (!ctx.transient) return [];
  const node = nodeOfPin(ctx.netlist, probe);
  if (node === null) return [];
  return ctx.transient.samples.map((s) => s.voltages[node] ?? 0);
}

export interface OscilloscopeReading {
  samples: number[];
  vpp: number;
  vrms: number;
  vdc: number;
  min: number;
  max: number;
  timebase: number;
}

export function oscilloscope(ctx: InstrumentContext, probe: Probe): OscilloscopeReading {
  const samples = traceOf(ctx, probe);
  const stats = acStats(samples);
  return {
    samples,
    vpp: stats.vpp,
    vrms: stats.vrms,
    vdc: stats.vdc,
    min: Math.min(...(samples.length ? samples : [0])),
    max: Math.max(...(samples.length ? samples : [0])),
    timebase: ctx.transient?.sampleDt ?? ctx.transient?.dt ?? 0,
  };
}

export interface LogicReading {
  levels: number[];
  transitions: number;
  duty: number;
  threshold: number;
}

export function logicAnalyzer(ctx: InstrumentContext, probe: Probe, threshold = 2.5): LogicReading {
  const samples = traceOf(ctx, probe);
  const levels = toLogicLevels(samples, threshold);
  let transitions = 0;
  for (let i = 1; i < levels.length; i++) if (levels[i] !== levels[i - 1]) transitions++;
  return { levels, transitions, duty: measuredDuty(samples, threshold), threshold };
}

export function frequencyCounter(ctx: InstrumentContext, probe: Probe, threshold = 2.5): Measurement {
  const samples = traceOf(ctx, probe);
  const dt = ctx.transient?.sampleDt ?? ctx.transient?.dt ?? 0;
  const hz = measureFrequency(samples, dt, threshold);
  return {
    instrument: "frequency-counter",
    mode: "FREQ",
    label: "تردد",
    value: hz,
    unit: "Hz",
    ac: false,
    ok: hz > 0,
    note: hz > 0 ? undefined : "محتاج إشارة متغيرة في المختبر الزمني",
  };
}

/** Auto-ranging display value and unit for a measurement. */
export function formatMeasurement(m: Measurement): { text: string; unit: string } {
  if (m.unit === "Ω") {
    if (!Number.isFinite(m.value)) return { text: "∞", unit: "Ω" };
    if (m.value >= 1e6) return { text: (m.value / 1e6).toFixed(2), unit: "MΩ" };
    if (m.value >= 1e3) return { text: (m.value / 1e3).toFixed(2), unit: "kΩ" };
    return { text: m.value.toFixed(2), unit: "Ω" };
  }
  if (m.unit === "A") {
    if (Math.abs(m.value) < 1e-3) return { text: (m.value * 1e6).toFixed(1), unit: "µA" };
    if (Math.abs(m.value) < 1) return { text: (m.value * 1000).toFixed(2), unit: "mA" };
    return { text: m.value.toFixed(3), unit: "A" };
  }
  if (m.unit === "Hz") {
    if (m.value >= 1e3) return { text: (m.value / 1e3).toFixed(2), unit: "kHz" };
    return { text: m.value.toFixed(1), unit: "Hz" };
  }
  if (m.unit === "V") {
    if (Math.abs(m.value) < 1) return { text: (m.value * 1000).toFixed(1), unit: "mV" };
    return { text: m.value.toFixed(3), unit: "V" };
  }
  return { text: m.value.toFixed(2), unit: m.unit };
}

/** The multimeter picks the mode itself from the two probes. */
export function multimeter(ctx: InstrumentContext, red: Probe, black?: Probe): Measurement {
  // one probe: current through that part; two probes: volts between them, then ohms
  if (!black) return { ...measureCurrent(ctx, red.compId), instrument: "multimeter" };
  const v = measureVoltage(ctx, red, black);
  if (Math.abs(v.value) > 0.01) return { ...v, instrument: "multimeter" };
  const r = measureResistance(ctx, red, black);
  return { ...r, instrument: "multimeter", mode: "AUTO" };
}

export interface LoggedMeasurement extends Measurement {
  t: number;
  probes: Probe[];
}

/** Timestamped measurement history. */
export class MeasurementLog {
  private entries: LoggedMeasurement[] = [];

  record(measurement: Measurement, probes: Probe[], t: number, max = 100): void {
    this.entries.push({ ...measurement, probes, t });
    if (this.entries.length > max) this.entries = this.entries.slice(-max);
  }

  all(): LoggedMeasurement[] {
    return [...this.entries];
  }

  clear(): void {
    this.entries = [];
  }
}

/** Run one instrument. */
export function readInstrument(
  kind: InstrumentKind,
  ctx: InstrumentContext,
  red: Probe,
  black?: Probe
): Measurement {
  switch (kind) {
    case "voltmeter":
      return { ...measureVoltage(ctx, red, black), instrument: "voltmeter" };
    case "ammeter":
      return { ...measureCurrent(ctx, red.compId), instrument: "ammeter" };
    case "ohmmeter":
      return black ? { ...measureResistance(ctx, red, black), instrument: "ohmmeter" } : { ...measureResistance(ctx, red, red), ok: false };
    case "continuity":
      return black ? { ...continuity(ctx, red, black), instrument: "continuity" } : { ...continuity(ctx, red, red) };
    case "frequency-counter":
      return frequencyCounter(ctx, red);
    case "oscilloscope": {
      const reading = oscilloscope(ctx, red);
      return {
        instrument: "oscilloscope",
        mode: "TIME",
        label: "مدى الإشارة",
        value: reading.vpp,
        unit: "V",
        ac: true,
        ok: reading.samples.length > 0,
      };
    }
    case "logic-analyzer": {
      const reading = logicAnalyzer(ctx, red);
      return {
        instrument: "logic-analyzer",
        mode: "LOGIC",
        label: "نسبة الوقت العالي",
        value: reading.duty * 100,
        unit: "%",
        ac: false,
        ok: reading.levels.length > 0,
      };
    }
    case "multimeter":
    default:
      return multimeter(ctx, red, black);
  }
}
