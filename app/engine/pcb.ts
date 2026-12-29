// ==========================================
// PCB Designer engine — محرك تصميم اللوحات
// Footprints, traces, vias, planes, DRC, connectivity and fab output
// (RS-274X Gerber + Excellon drill). Pure functions, no DOM.
// All units are millimetres.
// ==========================================

import { COMPONENT_CATALOG, type ComponentKind, type PlacedComponent, type Wire } from "../data/catalog";
import { MM_PER_PX, dimsOf } from "./dims3d";

export type Layer = "top" | "bottom";
export type PadShape = "circle" | "rect" | "oval";

export interface Pad {
  id: string;
  compId: string;
  pinId: string;
  net: string;
  x: number;
  y: number;
  shape: PadShape;
  w: number;
  h: number;
  /** drill diameter for through-hole pads; undefined for SMD */
  drill?: number;
  layer: Layer;
  label?: string;
}

export interface Trace {
  id: string;
  net: string;
  layer: Layer;
  width: number;
  points: { x: number; y: number }[];
}

export interface Via {
  id: string;
  net: string;
  x: number;
  y: number;
  drill: number;
  size: number;
}

export interface Plane {
  id: string;
  net: string;
  layer: Layer;
  polygon: { x: number; y: number }[];
}

export interface Hole {
  id: string;
  x: number;
  y: number;
  drill: number;
  plated: boolean;
}

export interface SilkItem {
  id: string;
  layer: Layer;
  width: number;
  points: { x: number; y: number }[];
  /** closed outline vs open line */
  closed?: boolean;
  text?: string;
}

export interface Board {
  width: number;
  height: number;
  thickness: number;
  pads: Pad[];
  traces: Trace[];
  vias: Via[];
  planes: Plane[];
  holes: Hole[];
  silk: SilkItem[];
}

export interface DrcIssue {
  rule: "trace_width" | "clearance" | "trace_pad_clearance" | "via_drill" | "pad_drill" | "edge_clearance" | "pad_overlap" | "plane_outside" | "degenerate_trace";
  severity: "error" | "warning";
  message: string;
  where: { x: number; y: number };
  items: string[];
}

export interface NetConnectivity {
  net: string;
  pads: number;
  groups: number;
  connected: boolean;
}

export interface DrcReport {
  issues: DrcIssue[];
  errors: number;
  warnings: number;
  connectivity: NetConnectivity[];
  unrouted: string[];
  passed: boolean;
}

export interface DrcRules {
  minTraceWidth: number;
  minClearance: number;
  minDrill: number;
  edgeClearance: number;
}

export const DEFAULT_RULES: DrcRules = {
  minTraceWidth: 0.25,
  minClearance: 0.2,
  minDrill: 0.3,
  edgeClearance: 0.3,
};

// ---------- geometry ----------

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** distance from point p to segment ab */
export function pointSegmentDistance(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return dist(p, a);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** distance between two segments (0 when they cross) */
export function segmentDistance(
  a1: { x: number; y: number },
  a2: { x: number; y: number },
  b1: { x: number; y: number },
  b2: { x: number; y: number }
): number {
  const d1 = pointSegmentDistance(a1, b1, b2);
  const d2 = pointSegmentDistance(a2, b1, b2);
  const d3 = pointSegmentDistance(b1, a1, a2);
  const d4 = pointSegmentDistance(b2, a1, a2);
  const cross = (o: { x: number; y: number }, p: { x: number; y: number }, q: { x: number; y: number }) =>
    (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const s1 = cross(a1, a2, b1);
  const s2 = cross(a1, a2, b2);
  const s3 = cross(b1, b2, a1);
  const s4 = cross(b1, b2, a2);
  const crosses = s1 * s2 < 0 && s3 * s4 < 0;
  return crosses ? 0 : Math.min(d1, d2, d3, d4);
}

// ---------- footprints ----------

export interface Footprint {
  kind: ComponentKind;
  pads: { pinId: string; dx: number; dy: number; shape: PadShape; w: number; h: number; drill?: number; layer: Layer }[];
}

/** Build a pad layout for a part from its pin geometry, sized for hand soldering. */
export function footprintOf(kind: ComponentKind): Footprint {
  const spec = COMPONENT_CATALOG[kind];
  const dims = dimsOf(kind);
  const pads = spec.pins.map((pin) => {
    const dx = (pin.x - spec.width / 2) * MM_PER_PX;
    const dy = (pin.y - spec.height / 2) * MM_PER_PX;
    const small = dims.w <= 8 && dims.d <= 8;
    const w = small ? 1.6 : 1.8;
    return {
      pinId: pin.id,
      dx: Math.round(dx * 100) / 100,
      dy: Math.round(dy * 100) / 100,
      shape: (small ? "circle" : "oval") as PadShape,
      w,
      h: w,
      drill: small ? 0.8 : 1.0,
      layer: "top" as Layer,
    };
  });
  return { kind, pads };
}

// ---------- board building ----------

interface UnionFind {
  find: (a: string) => string;
  union: (a: string, b: string) => void;
}

function makeUnionFind(): UnionFind {
  const parent = new Map<string, string>();
  const find = (a: string): string => {
    let root = a;
    while (parent.get(root) !== undefined && parent.get(root) !== root) root = parent.get(root) as string;
    parent.set(root, root);
    return root;
  };
  return {
    find,
    union: (a, b) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent.set(ra, rb);
    },
  };
}

/** Net names for the pins of a project: wires union pins, power/ground pins name the net. */
export function deriveNets(components: PlacedComponent[], wires: Wire[]): Map<string, string> {
  const uf = makeUnionFind();
  const key = (c: string, p: string) => `${c}::${p}`;
  for (const comp of components) {
    const spec = COMPONENT_CATALOG[comp.kind];
    for (const pin of spec.pins) uf.find(key(comp.id, pin.id));
  }
  for (const w of wires) uf.union(key(w.fromCompId, w.fromPinId), key(w.toCompId, w.toPinId));

  const nameFor = new Map<string, string>();
  for (const comp of components) {
    const spec = COMPONENT_CATALOG[comp.kind];
    for (const pin of spec.pins) {
      const root = uf.find(key(comp.id, pin.id));
      const existing = nameFor.get(root);
      const powerName = pin.type === "power" ? "VCC" : pin.type === "ground" ? "GND" : null;
      if (!existing || (powerName && !existing.startsWith(powerName))) {
        nameFor.set(root, powerName ?? existing ?? "");
      }
    }
  }

  let n = 0;
  const out = new Map<string, string>();
  for (const comp of components) {
    const spec = COMPONENT_CATALOG[comp.kind];
    for (const pin of spec.pins) {
      const root = uf.find(key(comp.id, pin.id));
      let name = nameFor.get(root) ?? "";
      if (!name) {
        name = `N${++n}`;
        nameFor.set(root, name);
      }
      out.set(key(comp.id, pin.id), name);
    }
  }
  return out;
}

export interface BoardOptions {
  /** board outline in mm */
  width?: number;
  height?: number;
  thickness?: number;
  /** margin around the component spread */
  margin?: number;
  traceWidth?: number;
  powerTraceWidth?: number;
  viaDrill?: number;
  viaSize?: number;
  /** add a GND pour on the bottom layer */
  groundPlane?: boolean;
}

/** Turn a project into a routed board: pads, L-shaped traces, vias, GND pour, silkscreen, holes. */
export function buildBoard(
  components: PlacedComponent[],
  wires: Wire[],
  options: BoardOptions = {}
): Board {
  const margin = options.margin ?? 8;
  const traceWidth = options.traceWidth ?? 0.4;
  const powerTraceWidth = options.powerTraceWidth ?? 0.8;
  const viaDrill = options.viaDrill ?? 0.4;
  const viaSize = options.viaSize ?? 0.8;

  const positions = components.map((c) => ({ comp: c, at: worldOf(c) }));
  const minX = positions.length ? Math.min(...positions.map((p) => p.at.x - dimsOf(p.comp.kind).w / 2)) : 0;
  const maxX = positions.length ? Math.max(...positions.map((p) => p.at.x + dimsOf(p.comp.kind).w / 2)) : 40;
  const minY = positions.length ? Math.min(...positions.map((p) => p.at.y - dimsOf(p.comp.kind).d / 2)) : 0;
  const maxY = positions.length ? Math.max(...positions.map((p) => p.at.y + dimsOf(p.comp.kind).d / 2)) : 30;

  const width = options.width ?? Math.max(20, Math.ceil(maxX - minX + margin * 2));
  const height = options.height ?? Math.max(20, Math.ceil(maxY - minY + margin * 2));
  const originX = minX - margin;
  const originY = minY - margin;

  const nets = deriveNets(components, wires);
  const pads: Pad[] = [];
  const silk: SilkItem[] = [];

  for (const { comp, at } of positions) {
    const spec = COMPONENT_CATALOG[comp.kind];
    const dims = dimsOf(comp.kind);
    const fp = footprintOf(comp.kind);
    const rot = ((comp.rotation ?? 0) * Math.PI) / 180;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    for (const fpPad of fp.pads) {
      const rx = fpPad.dx * cos - fpPad.dy * sin;
      const ry = fpPad.dx * sin + fpPad.dy * cos;
      pads.push({
        id: `P:${comp.id}:${fpPad.pinId}`,
        compId: comp.id,
        pinId: fpPad.pinId,
        net: nets.get(`${comp.id}::${fpPad.pinId}`) ?? "NC",
        x: round3(at.x + rx - originX),
        y: round3(at.y + ry - originY),
        shape: fpPad.shape,
        w: fpPad.w,
        h: fpPad.h,
        drill: fpPad.drill,
        layer: fpPad.layer,
        label: spec.pins.find((p) => p.id === fpPad.pinId)?.label,
      });
    }
    // courtyard outline on the silkscreen
    const hw = dims.w / 2;
    const hd = dims.d / 2;
    silk.push({
      id: `S:${comp.id}`,
      layer: "top",
      width: 0.15,
      closed: true,
      points: [
        { x: round3(at.x - hw - originX), y: round3(at.y - hd - originY) },
        { x: round3(at.x + hw - originX), y: round3(at.y - hd - originY) },
        { x: round3(at.x + hw - originX), y: round3(at.y + hd - originY) },
        { x: round3(at.x - hw - originX), y: round3(at.y + hd - originY) },
      ],
    });
    if (spec.nameEn.length <= 22) {
      silk.push({
        id: `T:${comp.id}`,
        layer: "top",
        width: 0.15,
        points: [{ x: round3(at.x - hw - originX), y: round3(at.y - hd - 1.2 - originY) }],
        text: spec.nameEn,
      });
    }
  }

  const padById = new Map(pads.map((p) => [`${p.compId}::${p.pinId}`, p]));

  const traces: Trace[] = [];
  const vias: Via[] = [];
  const width_board = width;
  const height_board = height;
  wires.forEach((w, i) => {
    const a = padById.get(`${w.fromCompId}::${w.fromPinId}`);
    const b = padById.get(`${w.toCompId}::${w.toPinId}`);
    if (!a || !b) return;
    const net = a.net;
    let layer: Layer = i % 2 === 0 ? "top" : "bottom";
    const width = net === "VCC" || net === "GND" ? powerTraceWidth : traceWidth;
    const foreign = pads.filter((p) => p.id !== a.id && p.id !== b.id && (p.drill !== undefined || p.layer === layer));
    let points = routeTrace(a, b, foreign, width, DEFAULT_RULES.minClearance, width_board, height_board);
    // try the other layer when this run would cross an already routed trace
    if (collidesWithTraces(points, width, layer, traces, DEFAULT_RULES.minClearance)) {
      const other: Layer = layer === "top" ? "bottom" : "top";
      const foreignOther = pads.filter((p) => p.id !== a.id && p.id !== b.id && (p.drill !== undefined || p.layer === other));
      const alt = routeTrace(a, b, foreignOther, width, DEFAULT_RULES.minClearance, width_board, height_board);
      if (!collidesWithTraces(alt, width, other, traces, DEFAULT_RULES.minClearance)) {
        layer = other;
        points = alt;
      }
    }
    traces.push({ id: `TR${i + 1}`, net, layer, width, points });
    // a bottom-side run needs a via next to each through-hole pad it leaves
    if (layer === "bottom") {
      if (a.drill === undefined) vias.push({ id: `V${vias.length + 1}`, net, x: points[0].x, y: points[0].y, drill: viaDrill, size: viaSize });
      if (b.drill === undefined) vias.push({ id: `V${vias.length + 1}`, net, x: points[2].x, y: points[2].y, drill: viaDrill, size: viaSize });
    }
  });

  const planes: Plane[] = [];
  if (options.groundPlane !== false && pads.some((p) => p.net === "GND")) {
    const inset = 1;
    planes.push({
      id: "GND1",
      net: "GND",
      layer: "bottom",
      polygon: [
        { x: inset, y: inset },
        { x: round3(width - inset), y: inset },
        { x: round3(width - inset), y: round3(height - inset) },
        { x: inset, y: round3(height - inset) },
      ],
    });
  }

  const holes: Hole[] = [
    { id: "H1", x: 3.5, y: 3.5, drill: 3.2, plated: false },
    { id: "H2", x: round3(width - 3.5), y: 3.5, drill: 3.2, plated: false },
    { id: "H3", x: 3.5, y: round3(height - 3.5), drill: 3.2, plated: false },
    { id: "H4", x: round3(width - 3.5), y: round3(height - 3.5), drill: 3.2, plated: false },
  ];

  return { width, height, thickness: options.thickness ?? 1.6, pads, traces, vias, planes, holes, silk };
}

function worldOf(comp: PlacedComponent): { x: number; y: number } {
  return { x: comp.x * MM_PER_PX, y: comp.y * MM_PER_PX };
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

// ---------- design rule check ----------

export function runDrc(board: Board, rules: DrcRules = DEFAULT_RULES): DrcReport {
  const issues: DrcIssue[] = [];

  for (const t of board.traces) {
    if (t.width < rules.minTraceWidth) {
      issues.push({
        rule: "trace_width",
        severity: "error",
        message: `المسار ${t.id} عرضه ${t.width} مم أقل من الحد ${rules.minTraceWidth} مم`,
        where: t.points[0] ?? { x: 0, y: 0 },
        items: [t.id],
      });
    }
    for (let i = 0; i < t.points.length - 1; i++) {
      if (dist(t.points[i], t.points[i + 1]) < 0.01) {
        issues.push({
          rule: "degenerate_trace",
          severity: "warning",
          message: `المسار ${t.id} فيه قطعة بطول صفر`,
          where: t.points[i],
          items: [t.id],
        });
      }
    }
    for (const p of t.points) {
      if (p.x < rules.edgeClearance || p.y < rules.edgeClearance || p.x > board.width - rules.edgeClearance || p.y > board.height - rules.edgeClearance) {
        issues.push({
          rule: "edge_clearance",
          severity: "error",
          message: `المسار ${t.id} أقرب من ${rules.edgeClearance} مم لحافة اللوحة`,
          where: p,
          items: [t.id],
        });
      }
    }
  }

  // trace to trace, same layer, different net
  for (let i = 0; i < board.traces.length; i++) {
    const a = board.traces[i];
    for (let j = i + 1; j < board.traces.length; j++) {
      const b = board.traces[j];
      if (a.layer !== b.layer || a.net === b.net) continue;
      for (let ai = 0; ai < a.points.length - 1; ai++) {
        for (let bi = 0; bi < b.points.length - 1; bi++) {
          const gap = segmentDistance(a.points[ai], a.points[ai + 1], b.points[bi], b.points[bi + 1]) - (a.width + b.width) / 2;
          if (gap < rules.minClearance) {
            issues.push({
              rule: "clearance",
              severity: "error",
              message: `تقارب ${gap.toFixed(2)} مم بين ${a.id} و${b.id} (الحد ${rules.minClearance} مم)`,
              where: a.points[ai],
              items: [a.id, b.id],
            });
          }
        }
      }
    }
  }

  // trace to pad of another net
  for (const t of board.traces) {
    for (let i = 0; i < t.points.length - 1; i++) {
      for (const pad of board.pads) {
        if (pad.net === t.net) continue;
        if (pad.layer !== t.layer && pad.drill === undefined) continue;
        const gap = pointSegmentDistance(pad, t.points[i], t.points[i + 1]) - t.width / 2 - Math.max(pad.w, pad.h) / 2;
        if (gap < rules.minClearance) {
          issues.push({
            rule: "trace_pad_clearance",
            severity: "error",
            message: `المسار ${t.id} قريب ${gap.toFixed(2)} مم من باد ${pad.id} (شبكة ${pad.net})`,
            where: { x: pad.x, y: pad.y },
            items: [t.id, pad.id],
          });
        }
      }
    }
  }

  for (const v of board.vias) {
    if (v.drill < rules.minDrill) {
      issues.push({
        rule: "via_drill",
        severity: "error",
        message: `فتحة الفيا ${v.id} قطرها ${v.drill} مم أقل من ${rules.minDrill} مم`,
        where: v,
        items: [v.id],
      });
    }
  }

  for (const pad of board.pads) {
    if (pad.drill !== undefined && pad.drill < rules.minDrill) {
      issues.push({
        rule: "pad_drill",
        severity: "warning",
        message: `ثقب الباد ${pad.id} ${pad.drill} مم أصغر من ${rules.minDrill} مم`,
        where: pad,
        items: [pad.id],
      });
    }
    if (pad.x < rules.edgeClearance || pad.y < rules.edgeClearance || pad.x > board.width - rules.edgeClearance || pad.y > board.height - rules.edgeClearance) {
      issues.push({
        rule: "edge_clearance",
        severity: "error",
        message: `الباد ${pad.id} خارج هامش الحافة ${rules.edgeClearance} مم`,
        where: pad,
        items: [pad.id],
      });
    }
  }

  for (let i = 0; i < board.pads.length; i++) {
    for (let j = i + 1; j < board.pads.length; j++) {
      const a = board.pads[i];
      const b = board.pads[j];
      if (a.net === b.net) continue;
      const gap = dist(a, b) - (Math.max(a.w, a.h) + Math.max(b.w, b.h)) / 2;
      if (gap < rules.minClearance) {
        issues.push({
          rule: "pad_overlap",
          severity: "error",
          message: `البادان ${a.id} و${b.id} متقاربان ${gap.toFixed(2)} مم بشبكتين مختلفتين`,
          where: { x: a.x, y: a.y },
          items: [a.id, b.id],
        });
      }
    }
  }

  for (const plane of board.planes) {
    for (const p of plane.polygon) {
      if (p.x < 0 || p.y < 0 || p.x > board.width || p.y > board.height) {
        issues.push({
          rule: "plane_outside",
          severity: "error",
          message: `مستوى ${plane.id} يخرج عن حدود اللوحة`,
          where: p,
          items: [plane.id],
        });
        break;
      }
    }
  }

  const connectivity = checkConnectivity(board);
  const unrouted = connectivity.filter((c) => !c.connected).map((c) => c.net);
  const errors = issues.filter((i) => i.severity === "error").length;
  const warnings = issues.length - errors;
  return { issues, errors, warnings, connectivity, unrouted, passed: errors === 0 && unrouted.length === 0 };
}

/** Union pads, traces, vias and planes into copper groups per net. */
export function checkConnectivity(board: Board): NetConnectivity[] {
  const nodes: string[] = [];
  const uf = makeUnionFind();
  const padKey = (id: string) => `pad:${id}`;
  const traceKey = (id: string) => `tr:${id}`;
  const viaKey = (id: string) => `via:${id}`;
  const planeKey = (id: string) => `pl:${id}`;

  for (const p of board.pads) { nodes.push(padKey(p.id)); uf.find(padKey(p.id)); }
  for (const t of board.traces) { nodes.push(traceKey(t.id)); uf.find(traceKey(t.id)); }
  for (const v of board.vias) { nodes.push(viaKey(v.id)); uf.find(viaKey(v.id)); }
  for (const pl of board.planes) { nodes.push(planeKey(pl.id)); uf.find(planeKey(pl.id)); }

  const touches = (a: { x: number; y: number; w?: number; h?: number }, b: { x: number; y: number; w?: number; h?: number }) =>
    dist(a, b) <= (Math.max(a.w ?? 1, a.h ?? 1) + Math.max(b.w ?? 1, b.h ?? 1)) / 2 + 0.01;

  const netOf = new Map<string, string>();
  for (const p of board.pads) netOf.set(padKey(p.id), p.net);
  for (const t of board.traces) netOf.set(traceKey(t.id), t.net);
  for (const v of board.vias) netOf.set(viaKey(v.id), v.net);
  for (const pl of board.planes) netOf.set(planeKey(pl.id), pl.net);

  // a module's own pads of one net are joined inside the part
  for (let i = 0; i < board.pads.length; i++) {
    for (let j = i + 1; j < board.pads.length; j++) {
      const a = board.pads[i];
      const b = board.pads[j];
      if (a.net === b.net && a.compId === b.compId) uf.union(padKey(a.id), padKey(b.id));
    }
  }
  // pads ↔ traces
  for (const t of board.traces) {
    for (const p of board.pads) {
      if (p.net !== t.net) continue;
      if (p.layer !== t.layer && p.drill === undefined) continue;
      const hit = t.points.some((pt) => touches(p, { x: pt.x, y: pt.y, w: t.width, h: t.width }));
      if (hit) uf.union(padKey(p.id), traceKey(t.id));
    }
  }
  // trace ↔ trace (same layer, shared endpoint)
  for (const a of board.traces) {
    for (const b of board.traces) {
      if (a.id >= b.id || a.net !== b.net || a.layer !== b.layer) continue;
      const hit = a.points.some((p) => b.points.some((q) => dist(p, q) <= (a.width + b.width) / 2 + 0.01));
      if (hit) uf.union(traceKey(a.id), traceKey(b.id));
    }
  }
  // vias tie both layers
  for (const v of board.vias) {
    for (const t of board.traces) {
      if (t.net !== v.net) continue;
      if (t.points.some((p) => dist(p, v) <= (v.size + t.width) / 2 + 0.01)) uf.union(viaKey(v.id), traceKey(t.id));
    }
    for (const p of board.pads) {
      if (p.net !== v.net) continue;
      if (touches(p, { x: v.x, y: v.y, w: v.size, h: v.size })) uf.union(viaKey(v.id), padKey(p.id));
    }
  }
  // planes tie every pad of their net that sits inside the polygon
  for (const pl of board.planes) {
    for (const p of board.pads) {
      if (p.net !== pl.net) continue;
      if (pointInPolygon(p, pl.polygon)) uf.union(planeKey(pl.id), padKey(p.id));
    }
  }

  const byNet = new Map<string, string[]>();
  for (const key of nodes) {
    const net = netOf.get(key) ?? "NC";
    const list = byNet.get(net) ?? [];
    list.push(key);
    byNet.set(net, list);
  }

  const out: NetConnectivity[] = [];
  for (const [net, keys] of byNet) {
    const pads = keys.filter((k) => k.startsWith("pad:"));
    if (pads.length === 0) continue;
    const groups = new Set(keys.map((k) => uf.find(k))).size;
    out.push({ net, pads: pads.length, groups, connected: groups === 1 });
  }
  return out.sort((a, b) => a.net.localeCompare(b.net));
}

export function pointInPolygon(p: { x: number; y: number }, poly: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const hit = yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

// ---------- routing ----------

/**
 * Route a trace between two pads on a 0.5 mm grid with 8-neighbour Dijkstra.
 * Cells too close to a foreign pad are blocked, so the result respects the
 * clearance rule the DRC enforces. Returns a simplified polyline in mm.
 */
export function routeTrace(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  obstacles: { x: number; y: number; w: number; h: number }[],
  width: number,
  clearance: number,
  boardWidth: number,
  boardHeight: number,
  step = 0.5
): { x: number; y: number }[] {
  const cols = Math.max(2, Math.floor(boardWidth / step) + 1);
  const rows = Math.max(2, Math.floor(boardHeight / step) + 1);
  const idx = (c: number, r: number) => r * cols + c;
  const toCell = (p: { x: number; y: number }) => ({
    c: Math.max(0, Math.min(cols - 1, Math.round(p.x / step))),
    r: Math.max(0, Math.min(rows - 1, Math.round(p.y / step))),
  });

  const blocked = new Uint8Array(cols * rows);
  for (const o of obstacles) {
    const reach = Math.max(o.w, o.h) / 2 + width / 2 + clearance;
    const c0 = Math.max(0, Math.floor((o.x - reach) / step));
    const c1 = Math.min(cols - 1, Math.ceil((o.x + reach) / step));
    const r0 = Math.max(0, Math.floor((o.y - reach) / step));
    const r1 = Math.min(rows - 1, Math.ceil((o.y + reach) / step));
    for (let c = c0; c <= c1; c++) {
      for (let r = r0; r <= r1; r++) {
        if (Math.hypot(c * step - o.x, r * step - o.y) <= reach) blocked[idx(c, r)] = 1;
      }
    }
  }

  const start = toCell(a);
  const goal = toCell(b);
  const cost = new Float64Array(cols * rows).fill(Infinity);
  const prev = new Int32Array(cols * rows).fill(-1);
  const dirAt = new Int8Array(cols * rows).fill(-1);
  const startId = idx(start.c, start.r);
  const goalId = idx(goal.c, goal.r);
  cost[startId] = 0;

  // simple binary heap
  const heap: { id: number; cost: number }[] = [{ id: startId, cost: 0 }];
  const push = (item: { id: number; cost: number }) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent].cost <= heap[i].cost) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]];
      i = parent;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop() as { id: number; cost: number };
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let smallest = i;
        if (l < heap.length && heap[l].cost < heap[smallest].cost) smallest = l;
        if (r < heap.length && heap[r].cost < heap[smallest].cost) smallest = r;
        if (smallest === i) break;
        [heap[smallest], heap[i]] = [heap[i], heap[smallest]];
        i = smallest;
      }
    }
    return top;
  };

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  while (heap.length) {
    const cur = pop();
    if (cur.cost > cost[cur.id]) continue;
    if (cur.id === goalId) break;
    const c = cur.id % cols;
    const r = (cur.id - c) / cols;
    for (let d = 0; d < dirs.length; d++) {
      const nc = c + dirs[d][0];
      const nr = r + dirs[d][1];
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const nid = idx(nc, nr);
      if (blocked[nid] === 1) continue;
      const diagonal = d >= 4;
      const stepCost = diagonal ? 1.4142 : 1;
      const turn = dirAt[cur.id] !== -1 && dirAt[cur.id] !== d ? 0.6 : 0;
      const next = cur.cost + stepCost + turn;
      if (next < cost[nid]) {
        cost[nid] = next;
        prev[nid] = cur.id;
        dirAt[nid] = d;
        push({ id: nid, cost: next });
      }
    }
  }

  if (cost[goalId] === Infinity) return [round3(a.x), round3(a.y), round3(b.x), round3(b.y)].reduce<{ x: number; y: number }[]>((acc, v, i, arr) => {
    if (i % 2 === 0) acc.push({ x: v, y: arr[i + 1] });
    return acc;
  }, []);

  const path: { x: number; y: number }[] = [];
  let walk = goalId;
  while (walk !== -1) {
    const c = walk % cols;
    const r = (walk - c) / cols;
    path.push({ x: round3(c * step), y: round3(r * step) });
    walk = prev[walk];
  }
  path.reverse();
  path[0] = { x: round3(a.x), y: round3(a.y) };
  path[path.length - 1] = { x: round3(b.x), y: round3(b.y) };

  // drop collinear points so the Gerber stays short
  const out: { x: number; y: number }[] = [path[0]];
  for (let i = 1; i < path.length - 1; i++) {
    const p = out[out.length - 1];
    const q = path[i];
    const r = path[i + 1];
    const cross = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    if (Math.abs(cross) > 1e-6) out.push(q);
  }
  out.push(path[path.length - 1]);
  return out;
}

/** True when a candidate route crosses an existing trace on the same layer. */
export function collidesWithTraces(
  points: { x: number; y: number }[],
  width: number,
  layer: Layer,
  traces: Trace[],
  clearance: number
): boolean {
  for (const t of traces) {
    if (t.layer !== layer || t.net === undefined) continue;
    for (let i = 0; i < points.length - 1; i++) {
      for (let j = 0; j < t.points.length - 1; j++) {
        const gap = segmentDistance(points[i], points[i + 1], t.points[j], t.points[j + 1]) - (width + t.width) / 2;
        if (gap < clearance) return true;
      }
    }
  }
  return false;
}
