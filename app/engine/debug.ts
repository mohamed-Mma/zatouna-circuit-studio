// ==========================================
// Circuit Debugger 2.0 — اكتشاف الأخطاء
// Turns an analysis into a list of faults with severity,
// canvas location, measured values, a suggestion and a log.
// ==========================================
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "../data/catalog";
import type { CircuitAnalysis } from "./index";
import { COMPONENT_MODELS } from "./models";
import { analyzeConnections, type PinIssue } from "./pins";

export type FaultCode =
  | "short-circuit"
  | "open-circuit"
  | "reverse-polarity"
  | "overvoltage"
  | "overcurrent"
  | "overpower"
  | "floating-pin"
  | "missing-ground"
  | "pin-conflict"
  | "incompatible-component"
  | "incomplete-connection";

export type Severity = "error" | "warning" | "info";

export interface Fault {
  id: string;
  code: FaultCode;
  severity: Severity;
  title: string;
  detail: string;
  suggestion: string;
  compIds: string[];
  pins: { compId: string; pinId: string }[];
  /** canvas position of the fault, for highlighting */
  location?: { x: number; y: number };
  measured?: { voltage?: number; current?: number; power?: number };
}

const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warning: 1, info: 2 };

function pinLocation(comp: PlacedComponent | undefined, pinId?: string): { x: number; y: number } | undefined {
  if (!comp) return undefined;
  const spec = COMPONENT_CATALOG[comp.kind];
  const pin = pinId ? spec?.pins.find((p) => p.id === pinId) : undefined;
  if (pin) return { x: comp.x + pin.x, y: comp.y + pin.y };
  return { x: comp.x + (spec?.width ?? 0) / 2, y: comp.y + (spec?.height ?? 0) / 2 };
}

function faultFromPinIssue(issue: PinIssue, components: PlacedComponent[]): Fault {
  const a = components.find((c) => c.id === issue.a.compId);
  const code: FaultCode =
    issue.code === "short-power-ground"
      ? "short-circuit"
      : issue.code === "output-conflict"
      ? "pin-conflict"
      : issue.code === "power-conflict" || issue.code === "overvoltage-pin" || issue.code === "power-to-signal"
      ? "incompatible-component"
      : "incompatible-component";

  return {
    id: `${issue.code}:${issue.a.compId}:${issue.a.pin.id}:${issue.b.compId}:${issue.b.pin.id}`,
    code,
    severity: issue.severity,
    title: issue.code === "short-power-ground" ? "قصر كهربائي" : issue.message,
    detail: `${issue.a.pin.label} (${COMPONENT_CATALOG[issue.a.kind].nameAr}) ↔ ${issue.b.pin.label} (${COMPONENT_CATALOG[issue.b.kind].nameAr}): ${issue.message}`,
    suggestion: issue.suggestion,
    compIds: [issue.a.compId, issue.b.compId],
    pins: [
      { compId: issue.a.compId, pinId: issue.a.pin.id },
      { compId: issue.b.compId, pinId: issue.b.pin.id },
    ],
    location: pinLocation(a, issue.a.pin.id),
  };
}

/** Run every diagnostic check against a solved circuit. */
export function diagnose(components: PlacedComponent[], wires: Wire[], analysis: CircuitAnalysis): Fault[] {
  const faults: Fault[] = [];
  const byId = new Map(components.map((c) => [c.id, c]));
  const netlist = analysis.netlist;
  const dc = analysis.dc;

  // 1. pin-level rules (short, conflicts, incompatibility)
  for (const issue of analyzeConnections(components, wires)) {
    faults.push(faultFromPinIssue(issue, components));
  }

  // 2. missing ground / floating islands
  for (const island of netlist.floatingIslands) {
    const nodes = netlist.islands[island] ?? [];
    const comps = new Set<string>();
    for (const id of nodes) for (const t of netlist.nodes[id].terminals) comps.add(t.compId);
    faults.push({
      id: `missing-ground:${island}`,
      code: "missing-ground",
      severity: "error",
      title: "أرضي ناقص",
      detail: `مجموعة توصيلات (${comps.size} مكون) ملهاش أي نقطة أرضي، فالجهد فيها غير محدد.`,
      suggestion: "وصّل طرف GND من المصدر بأرضي المشروع المشترك.",
      compIds: [...comps],
      pins: [],
      location: pinLocation(byId.get([...comps][0])),
    });
  }

  // 3. open circuit: an island that carries parts but no source
  netlist.islands.forEach((island, index) => {
    const elements = netlist.elements.filter((e) => island.includes(e.a) || island.includes(e.b));
    if (elements.length === 0) return;
    const hasSource = elements.some((e) => e.kind === "vsource" || e.kind === "isource");
    if (hasSource) return;
    const comps = new Set(elements.map((e) => e.compId));
    faults.push({
      id: `open-circuit:${index}`,
      code: "open-circuit",
      severity: "warning",
      title: "دائرة مفتوحة (مفيش مصدر)",
      detail: `فيه ${comps.size} مكون متوصلين ببعض من غير أي مصدر طاقة، فالتيار صفر.`,
      suggestion: "وصّل بطارية أو مصدر جهد على نفس المسار.",
      compIds: [...comps],
      pins: [],
      location: pinLocation(byId.get([...comps][0])),
    });
  });

  // 4. per-component checks: overvoltage, overcurrent, overpower, reverse polarity
  for (const c of components) {
    const model = COMPONENT_MODELS[c.kind];
    if (!model) continue;
    const result = analysis.results[c.id];
    const elements = netlist.elements.filter((e) => e.compId === c.id);
    if (elements.length === 0) continue;

    const currents = elements.map((e) => Math.abs(dc.componentCurrent[`${c.id}:${e.id}`] ?? 0));
    const peakCurrent = currents.length ? Math.max(...currents) : 0;
    const power = dc.componentPower[c.id] ?? 0;

    let supplyVoltage = 0;
    if (model.supply) {
      const vcc = netlist.nodes.find((n) => n.terminals.some((t) => t.compId === c.id && t.pinId === model.supply!.vcc));
      const gnd = netlist.nodes.find((n) => n.terminals.some((t) => t.compId === c.id && t.pinId === model.supply!.gnd));
      supplyVoltage = (vcc ? dc.nodeVoltages[vcc.id] ?? 0 : 0) - (gnd ? dc.nodeVoltages[gnd.id] ?? 0 : 0);
    }

    if (model.vMax !== undefined && supplyVoltage > model.vMax + 1e-6 && supplyVoltage > 0.1) {
      faults.push({
        id: `overvoltage:${c.id}`,
        code: "overvoltage",
        severity: "error",
        title: "جهد زيادة",
        detail: `${COMPONENT_CATALOG[c.kind].nameAr} واصل له ${supplyVoltage.toFixed(2)}V وأقصى جهد ${model.vMax}V.`,
        suggestion: "استخدم منظم جهد أو مقسم جهد، أو غيّر مصدر التغذية.",
        compIds: [c.id],
        pins: model.supply ? [{ compId: c.id, pinId: model.supply.vcc }] : [],
        location: pinLocation(c, model.supply?.vcc),
        measured: { voltage: supplyVoltage },
      });
    }

    if (model.iMax !== undefined && peakCurrent > model.iMax + 1e-9) {
      faults.push({
        id: `overcurrent:${c.id}`,
        code: "overcurrent",
        severity: "error",
        title: "تيار زيادة",
        detail: `${COMPONENT_CATALOG[c.kind].nameAr} بيسحب ${(peakCurrent * 1000).toFixed(1)}mA وأقصى تيار ${(model.iMax * 1000).toFixed(0)}mA.`,
        suggestion: "زوّد مقاومة على التوالي أو قلل جهد التغذية.",
        compIds: [c.id],
        pins: [],
        location: pinLocation(c),
        measured: { current: peakCurrent },
      });
    }

    if (model.pMax !== undefined && power > model.pMax + 1e-9) {
      faults.push({
        id: `overpower:${c.id}`,
        code: "overpower",
        severity: "warning",
        title: "قدرة زيادة",
        detail: `${COMPONENT_CATALOG[c.kind].nameAr} بيبدد ${power.toFixed(2)}W وأقصى قدرة ${model.pMax}W.`,
        suggestion: "استخدم مقاومة بقدرة أعلى (1/2W أو 1W).",
        compIds: [c.id],
        pins: [],
        location: pinLocation(c),
        measured: { power },
      });
    }

    // reverse polarity: the negative terminal sits above the positive one
    if (model.polarity) {
      const [pos, neg] = model.polarity;
      const posNode = netlist.nodes.find((n) => n.terminals.some((t) => t.compId === c.id && t.pinId === pos));
      const negNode = netlist.nodes.find((n) => n.terminals.some((t) => t.compId === c.id && t.pinId === neg));
      if (posNode && negNode && posNode.id !== negNode.id) {
        const v = (dc.nodeVoltages[posNode.id] ?? 0) - (dc.nodeVoltages[negNode.id] ?? 0);
        if (v < -0.3) {
          faults.push({
            id: `reverse-polarity:${c.id}`,
            code: "reverse-polarity",
            severity: "error",
            title: "قطبية معكوسة",
            detail: `${COMPONENT_CATALOG[c.kind].nameAr}: الطرف السالب أعلى من الموجب بـ ${Math.abs(v).toFixed(2)}V.`,
            suggestion: `بدّل السلكين: ${pos} يروح للطرف الموجب و${neg} للأرضي.`,
            compIds: [c.id],
            pins: [
              { compId: c.id, pinId: pos },
              { compId: c.id, pinId: neg },
            ],
            location: pinLocation(c, pos),
            measured: { voltage: v },
          });
        }
      }
    }

    // incomplete connections: supply wired on one side only
    if (model.supply) {
      const wired = (pinId: string) => wires.some((w) => (w.fromCompId === c.id && w.fromPinId === pinId) || (w.toCompId === c.id && w.toPinId === pinId));
      const hasVcc = wired(model.supply.vcc);
      const hasGnd = wired(model.supply.gnd);
      if (hasVcc !== hasGnd) {
        faults.push({
          id: `incomplete:${c.id}`,
          code: "incomplete-connection",
          severity: "error",
          title: "توصيل غير مكتمل",
          detail: `${COMPONENT_CATALOG[c.kind].nameAr}: ${hasVcc ? "VCC متوصل" : "GND متوصل"} والتاني ناقص.`,
          suggestion: `وصّل ${hasVcc ? model.supply.gnd : model.supply.vcc} كمان عشان الدائرة تقفل.`,
          compIds: [c.id],
          pins: [{ compId: c.id, pinId: hasVcc ? model.supply.gnd : model.supply.vcc }],
          location: pinLocation(c, hasVcc ? model.supply.gnd : model.supply.vcc),
        });
      }
    }

    // floating pins on a part that is otherwise wired
    const spec = COMPONENT_CATALOG[c.kind];
    const anyWire = wires.some((w) => w.fromCompId === c.id || w.toCompId === c.id);
    if (anyWire && spec) {
      const floating = spec.pins.filter(
        (pin) => !wires.some((w) => (w.fromCompId === c.id && w.fromPinId === pin.id) || (w.toCompId === c.id && w.toPinId === pin.id))
      );
      if (floating.length > 0 && result && !result.powered && model.supply) {
        faults.push({
          id: `floating:${c.id}`,
          code: "floating-pin",
          severity: "warning",
          title: "أطراف غير موصولة",
          detail: `${COMPONENT_CATALOG[c.kind].nameAr}: ${floating.map((p) => p.label).join(", ")} مش موصولة.`,
          suggestion: "وصّل الأطراف المستخدمة، أو سيبها لو مش محتاجها.",
          compIds: [c.id],
          pins: floating.map((p) => ({ compId: c.id, pinId: p.id })),
          location: pinLocation(c, floating[0]?.id),
        });
      }
    }
  }

  // 5. shorted source: huge current through a voltage source
  for (const c of components) {
    const model = COMPONENT_MODELS[c.kind];
    if (!model) continue;
    const elements = netlist.elements.filter((e) => e.compId === c.id && e.kind === "vsource");
    for (const e of elements) {
      const current = Math.abs(dc.componentCurrent[`${c.id}:${e.id}`] ?? 0);
      const limit = model.iMax ?? 5;
      if (current > limit) {
        faults.push({
          id: `short:${c.id}:${e.id}`,
          code: "short-circuit",
          severity: "error",
          title: "قصر على المصدر",
          detail: `${COMPONENT_CATALOG[c.kind].nameAr} بيدفع ${current.toFixed(2)}A، أعلى من حده ${limit}A.`,
          suggestion: "افصل المسار المباشر بين الموجب والأرضي، وضيف حمل أو مقاومة.",
          compIds: [c.id],
          pins: e.pinA ? [{ compId: c.id, pinId: e.pinA }] : [],
          location: pinLocation(byId.get(c.id), e.pinA),
          measured: { current },
        });
      }
    }
  }

  // 6. solver failure is itself a fault
  if (!dc.ok) {
    faults.push({
      id: `solver:${dc.failure ?? "unknown"}`,
      code: "open-circuit",
      severity: "error",
      title: "الدائرة غير قابلة للحل",
      detail: dc.reason ?? "المعادلات ملهاش حل وحيد.",
      suggestion: "شيل مصدر جهد موازي لمصدر تاني، وتأكد إن كل نقطة ليها مسار أرضي.",
      compIds: [],
      pins: [],
    });
  }

  return faults.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}

export function summarize(faults: Fault[]): { errors: number; warnings: number; infos: number } {
  return {
    errors: faults.filter((f) => f.severity === "error").length,
    warnings: faults.filter((f) => f.severity === "warning").length,
    infos: faults.filter((f) => f.severity === "info").length,
  };
}

export interface LoggedFault extends Fault {
  t: number;
}

/** Keeps a timestamped fault log while the simulation runs. */
export class FaultLog {
  private entries: LoggedFault[] = [];
  private lastSignature = "";

  record(faults: Fault[], t: number, max = 200): void {
    const signature = faults.map((f) => f.id).sort().join("|");
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;
    for (const f of faults) this.entries.push({ ...f, t });
    if (this.entries.length > max) this.entries = this.entries.slice(-max);
  }

  all(): LoggedFault[] {
    return [...this.entries];
  }

  clear(): void {
    this.entries = [];
    this.lastSignature = "";
  }
}
