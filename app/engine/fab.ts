// ==========================================
// Fab output — ملفات التصنيع
// RS-274X (Gerber X1) copper, silkscreen and profile layers, plus Excellon
// drill files (plated and non-plated). Millimetre units, 4.6 format.
// ==========================================

import type { Board, Layer, Pad } from "./pcb";

export interface FabFile {
  name: string;
  content: string;
  kind: "gerber" | "drill";
}

const fmt = (v: number) => Math.round(v * 1e6).toString();

interface Aperture {
  code: number;
  def: string;
}

class ApertureSet {
  private map = new Map<string, number>();
  private next = 10;
  list: Aperture[] = [];

  get(def: string): number {
    const existing = this.map.get(def);
    if (existing !== undefined) return existing;
    const code = this.next++;
    this.map.set(def, code);
    this.list.push({ code, def });
    return code;
  }

  header(): string[] {
    return this.list.map((a) => `%ADD${a.code}${a.def}*%`);
  }
}

function padAperture(set: ApertureSet, pad: Pad): number {
  if (pad.shape === "circle") return set.get(`C,${pad.w.toFixed(3)}`);
  if (pad.shape === "rect") return set.get(`R,${pad.w.toFixed(3)}X${pad.h.toFixed(3)}`);
  return set.get(`O,${pad.w.toFixed(3)}X${pad.h.toFixed(3)}`);
}

function flash(x: number, y: number): string {
  return `X${fmt(x)}Y${fmt(y)}D03*`;
}

function draw(points: { x: number; y: number }[]): string[] {
  if (points.length === 0) return [];
  const out: string[] = [];
  out.push(`X${fmt(points[0].x)}Y${fmt(points[0].y)}D02*`);
  for (let i = 1; i < points.length; i++) {
    out.push(`X${fmt(points[i].x)}Y${fmt(points[i].y)}D01*`);
  }
  return out;
}

function header(comment: string): string[] {
  return [
    `G04 ${comment}*`,
    "G04 Units mm, coordinate format 4.6, absolute, single quadrant linear*",
    "%FSLAX46Y46*%",
    "%MOMM*%",
    "%LPD*%",
    "G01*",
  ];
}

/** One copper layer: pads, traces, vias and copper pours. */
export function gerberCopper(board: Board, layer: Layer): string {
  const set = new ApertureSet();
  const body: string[] = [];

  // pours first so pads flash on top
  for (const plane of board.planes.filter((p) => p.layer === layer)) {
    if (plane.polygon.length < 3) continue;
    body.push("G36*");
    body.push(`X${fmt(plane.polygon[0].x)}Y${fmt(plane.polygon[0].y)}D02*`);
    for (let i = 1; i < plane.polygon.length; i++) {
      body.push(`X${fmt(plane.polygon[i].x)}Y${fmt(plane.polygon[i].y)}D01*`);
    }
    body.push(`X${fmt(plane.polygon[0].x)}Y${fmt(plane.polygon[0].y)}D01*`);
    body.push("G37*");
  }

  const padsHere = board.pads.filter((p) => (p.drill !== undefined ? true : p.layer === layer));
  for (const pad of padsHere) {
    const code = padAperture(set, pad);
    body.push(`D${code}*`);
    body.push(flash(pad.x, pad.y));
  }

  for (const trace of board.traces.filter((t) => t.layer === layer)) {
    const code = set.get(`C,${trace.width.toFixed(3)}`);
    body.push(`D${code}*`);
    body.push(...draw(trace.points));
  }

  for (const via of board.vias) {
    const code = set.get(`C,${via.size.toFixed(3)}`);
    body.push(`D${code}*`);
    body.push(flash(via.x, via.y));
  }

  const name = layer === "top" ? "F.Cu" : "B.Cu";
  return [...header(`Zatouna ${name} copper`), ...set.header(), ...body, "M02*"].join("\n") + "\n";
}

/** Silkscreen outlines and reference text anchors (lines only, no font raster). */
export function gerberSilk(board: Board, layer: Layer = "top"): string {
  const set = new ApertureSet();
  const body: string[] = [];
  for (const item of board.silk.filter((s) => s.layer === layer)) {
    const code = set.get(`C,${item.width.toFixed(3)}`);
    body.push(`D${code}*`);
    const pts = item.closed && item.points.length > 1 ? [...item.points, item.points[0]] : item.points;
    body.push(...draw(pts));
    if (item.text) {
      // short tick marks where the reference designator is placed
      const anchor = item.points[0];
      const tick = set.get("C,0.15");
      body.push(`D${tick}*`);
      body.push(...draw([anchor, { x: anchor.x + 1, y: anchor.y }]));
    }
  }
  return [...header("Zatouna F.SilkS"), ...set.header(), ...body, "M02*"].join("\n") + "\n";
}

/** Board outline (profile) on its own layer. */
export function gerberEdge(board: Board): string {
  const set = new ApertureSet();
  const code = set.get("C,0.100");
  const outline = [
    { x: 0, y: 0 },
    { x: board.width, y: 0 },
    { x: board.width, y: board.height },
    { x: 0, y: board.height },
    { x: 0, y: 0 },
  ];
  return [
    ...header("Zatouna Edge.Cuts"),
    ...set.header(),
    `D${code}*`,
    ...draw(outline),
    "M02*",
  ].join("\n") + "\n";
}

/** Excellon drill file. `plated` selects through-hole pads + vias vs mounting holes. */
export function drillFile(board: Board, plated: boolean): string {
  const hits: { drill: number; x: number; y: number }[] = [];
  if (plated) {
    for (const pad of board.pads) {
      if (pad.drill !== undefined) hits.push({ drill: pad.drill, x: pad.x, y: pad.y });
    }
    for (const via of board.vias) hits.push({ drill: via.drill, x: via.x, y: via.y });
  } else {
    for (const hole of board.holes) {
      if (hole.plated === false) hits.push({ drill: hole.drill, x: hole.x, y: hole.y });
    }
  }

  const tools = Array.from(new Set(hits.map((h) => h.drill))).sort((a, b) => a - b);
  const lines: string[] = [
    "M48",
    ";Zatouna Circuit Studio 2.0 - Excellon drill, units mm, absolute",
    "FMAT,2",
    "METRIC,TZ",
  ];
  tools.forEach((d, i) => lines.push(`T${i + 1}C${d.toFixed(3)}`));
  lines.push("%", "G90", "G05");
  tools.forEach((d, i) => {
    const group = hits.filter((h) => h.drill === d);
    if (group.length === 0) return;
    lines.push(`T${i + 1}`);
    for (const h of group) {
      lines.push(`X${h.x.toFixed(3)}Y${h.y.toFixed(3)}`);
    }
  });
  lines.push("T0", "M30");
  return lines.join("\n") + "\n";
}

/** Full fab bundle with conventional file names (JLCPCB/PCBWay style suffixes). */
export function fabBundle(board: Board, base = "zatouna"): FabFile[] {
  return [
    { name: `${base}-F_Cu.gbr`, content: gerberCopper(board, "top"), kind: "gerber" },
    { name: `${base}-B_Cu.gbr`, content: gerberCopper(board, "bottom"), kind: "gerber" },
    { name: `${base}-F_SilkS.gbr`, content: gerberSilk(board, "top"), kind: "gerber" },
    { name: `${base}-Edge_Cuts.gbr`, content: gerberEdge(board), kind: "gerber" },
    { name: `${base}-PTH.drl`, content: drillFile(board, true), kind: "drill" },
    { name: `${base}-NPTH.drl`, content: drillFile(board, false), kind: "drill" },
  ];
}

/** Zip the bundle without a zip dependency: stored (uncompressed) entries. */
export function bundleToZip(files: FabFile[]): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  const crcTable = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[i] = c >>> 0;
    }
    return table;
  })();
  const crc32 = (bytes: Uint8Array) => {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  const u16 = (v: number) => new Uint8Array([v & 0xff, (v >>> 8) & 0xff]);
  const u32 = (v: number) => new Uint8Array([v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff]);

  for (const file of files) {
    const name = enc.encode(file.name);
    const data = enc.encode(file.content);
    const crc = crc32(data);
    const local = concat([
      u32(0x04034b50), u16(20), u16(0), u16(0), u16(0), u16(0),
      u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), name,
    ]);
    chunks.push(local, data);
    central.push(
      concat([
        u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0),
        u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0),
        u16(0), u16(0), u32(0), u32(offset), name,
      ])
    );
    offset += local.length + data.length;
  }

  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = concat([
    u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
    u32(centralSize), u32(offset), u16(0),
  ]);
  return concat([...chunks, ...central, end]);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
