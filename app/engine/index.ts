// ==========================================
// Circuit Engine 2.0 — public entry point.
// The React layer only ever talks to this module.
// ==========================================
import type { ComponentKind, PlacedComponent, SimResult, Wire } from "../data/catalog";
import { COMPONENT_CATALOG } from "../data/catalog";
import { buildNetlist, type BoardWiring } from "./netlist";
import { solveDc } from "./dc";
import { COMPONENT_MODELS } from "./models";
import type { DcAnalysis, Netlist } from "./types";

export * from "./types";
export { buildNetlist, terminalKey } from "./netlist";
export { solveDc, equivalentResistance } from "./dc";
export { COMPONENT_MODELS, getModel } from "./models";

export interface CircuitAnalysis {
  netlist: Netlist;
  dc: DcAnalysis;
  ok: boolean;
  reason?: string;
  /** node voltage keyed by pin, for instruments and probes */
  pinVoltage: Record<string, number>;
  results: Record<string, SimResult>;
}

const pinNode = (netlist: Netlist, compId: string, pinId: string): number | null => {
  for (const n of netlist.nodes) {
    if (n.terminals.some((t) => t.compId === compId && t.pinId === pinId)) return n.id;
  }
  return null;
};

/** Voltage at a pin, referenced to the ground of its island. */
export function voltageAtPin(netlist: Netlist, dc: DcAnalysis, compId: string, pinId: string): number | null {
  const node = pinNode(netlist, compId, pinId);
  if (node === null) return null;
  return dc.nodeVoltages[node] ?? null;
}

function statusFor(
  c: PlacedComponent,
  voltage: number,
  currentA: number,
  burned: boolean,
  powered: boolean
): { statusText: string; extraValue?: string } {
  const kind = c.kind;
  if (burned) return { statusText: "اتحرق! تجاوز حدود التشغيل" };
  if (!powered) return { statusText: "دائرة مفتوحة (تأكد من توصيل VCC و GND)" };

  const ma = Math.round(currentA * 1000 * 10) / 10;
  if (kind.startsWith("led_")) return { statusText: `مضيء بأمان (${Math.round(ma)} mA)` };
  if (kind === "rgb_led") return { statusText: `مضيء (${Math.round(ma)} mA)` };
  if (kind === "dc_motor") return { statusText: `يدور (${Math.round(ma)} mA)` };
  if (kind === "servo_motor") {
    const deg = Math.round(c.sliderValue * 1.8);
    return { statusText: `الزاوية: ${deg}°`, extraValue: `${deg}°` };
  }
  if (kind === "ultrasonic") {
    const cm = Math.round(c.sliderValue * 3.8 + 3);
    return { statusText: `المسافة: ${cm} cm`, extraValue: `${cm} cm` };
  }
  if (kind === "lcd_i2c") return { statusText: "الشاشة مضيئة", extraValue: "ZATOUNA OK" };
  if (kind === "dht11") {
    const temp = Math.round(15 + c.sliderValue * 0.35);
    const hum = Math.round(30 + c.sliderValue * 0.6);
    return { statusText: `الحرارة: ${temp}°C | الرطوبة: ${hum}%` };
  }
  if (kind === "buzzer") return { statusText: "صفارة نشطة" };
  if (kind === "relay_5v") return { statusText: "الريلاي نشط" };
  if (kind === "hc05") return { statusText: "متصل وجاهز للأوامر (UART)" };
  if (kind === "esp32_cam") return { statusText: "بث فيديو حي نشط (OV2640 Live)" };
  if (kind === "tft_face") return { statusText: "شاشة الوجه التفاعلية نشطة" };
  if (kind === "l298n") return { statusText: `نشط (${Math.round(voltage * 10) / 10}V) — جاهز لتشغيل المحركات` };
  if (kind.startsWith("battery_")) return { statusText: "مصدر طاقة نشط" };
  if (kind === "breadboard") return { statusText: "لوحة تجارب نشطة" };
  return { statusText: `جزء من دائرة مقفولة (${ma} mA)` };
}

export function analyzeCircuit(
  components: PlacedComponent[],
  wires: Wire[],
  boards: BoardWiring[] = []
): CircuitAnalysis {
  const netlist = buildNetlist(components, wires, boards);
  const dc = solveDc(netlist);
  const pinVoltage: Record<string, number> = {};
  for (const n of netlist.nodes) {
    for (const t of n.terminals) pinVoltage[`${t.compId}:${t.pinId}`] = dc.nodeVoltages[n.id] ?? 0;
  }

  const results: Record<string, SimResult> = {};

  for (const c of components) {
    const model = COMPONENT_MODELS[c.kind];
    const spec = COMPONENT_CATALOG[c.kind];
    if (!model || !spec) {
      results[c.id] = { powered: false, voltage: 0, currentMa: 0, burned: false, statusText: "مكون غير معروف" };
      continue;
    }

    const els = netlist.elements.filter((e) => e.compId === c.id);
    const currents = els.map((e) => Math.abs(dc.componentCurrent[`${c.id}:${e.id}`] ?? 0));
    const maxCurrent = currents.length ? Math.max(...currents) : 0;
    const totalPower = dc.componentPower[c.id] ?? 0;

    let voltage = 0;
    let powered = false;

    if (model.supply) {
      const vcc = voltageAtPin(netlist, dc, c.id, model.supply.vcc);
      const gnd = voltageAtPin(netlist, dc, c.id, model.supply.gnd);
      voltage = (vcc ?? 0) - (gnd ?? 0);
      powered = dc.ok && voltage >= (model.vMin ?? 0.5) && maxCurrent > 1e-6;
    } else if (c.kind.startsWith("battery_") || c.kind === "arduino_uno" || c.kind === "arduino_mega" || c.kind === "esp32") {
      const src = els.find((e) => e.kind === "vsource");
      voltage = src?.value ?? 0;
      const supplied = dc.componentSupplied[c.id] ?? 0;
      powered = dc.ok;
      if (c.kind === "esp32") voltage = 3.3;
      if (supplied > 0) powered = true;
    } else if (els.length > 0) {
      const main = els[0];
      voltage = Math.abs(dc.nodeVoltages[main.a] - dc.nodeVoltages[main.b]);
      powered = dc.ok && maxCurrent > 1e-6;
    }

    const burned =
      (model.vMax !== undefined && voltage > model.vMax + 1e-9) ||
      (model.iMax !== undefined && maxCurrent > model.iMax) ||
      (model.pMax !== undefined && totalPower > model.pMax);

    const currentMa = Math.round(maxCurrent * 1000 * 10) / 10;
    const status = statusFor(c, voltage, maxCurrent, burned, powered);
    results[c.id] = {
      powered: powered && !burned,
      voltage: Math.round(voltage * 100) / 100,
      currentMa,
      burned,
      statusText: status.statusText,
      extraValue: status.extraValue,
    };
  }

  return {
    netlist,
    dc,
    ok: dc.ok,
    reason: dc.reason,
    pinVoltage,
    results,
  };
}

/** Drop-in replacement for the original simulation entry point. */
export function runCircuitSimulation(
  components: PlacedComponent[],
  wires: Wire[],
  isRunning: boolean
): Record<string, SimResult> {
  const analysis = analyzeCircuit(components, wires);
  if (isRunning) return analysis.results;

  const idle: Record<string, SimResult> = {};
  for (const c of components) {
    idle[c.id] = { powered: false, voltage: 0, currentMa: 0, burned: false, statusText: "المحاكاة متوقفة" };
  }
  return idle;
}

export type { ComponentKind };
