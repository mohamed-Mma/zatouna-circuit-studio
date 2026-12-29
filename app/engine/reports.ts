// ==========================================
// Export Center 2.0 — مركز التصدير
// Reports and files generated from the project: SVG, BOM, circuit
// information, component list, simulation results and documentation.
// All pure functions, so the output is testable without a browser.
// ==========================================
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "../data/catalog";
import type { CircuitAnalysis } from "./index";
import { diagnose } from "./debug";

export interface BomRow {
  kind: string;
  name: string;
  nameEn: string;
  quantity: number;
  unitPrice?: number;
  total?: number;
}

/** Bill of materials grouped by part kind. */
export function buildBom(components: PlacedComponent[], prices: Record<string, number> = {}): BomRow[] {
  const rows = new Map<string, BomRow>();
  for (const c of components) {
    const spec = COMPONENT_CATALOG[c.kind];
    if (!spec) continue;
    const existing = rows.get(c.kind);
    if (existing) {
      existing.quantity += 1;
      if (existing.unitPrice !== undefined) existing.total = existing.unitPrice * existing.quantity;
    } else {
      const unitPrice = prices[c.kind];
      rows.set(c.kind, {
        kind: c.kind,
        name: spec.nameAr,
        nameEn: spec.nameEn,
        quantity: 1,
        unitPrice,
        total: unitPrice !== undefined ? unitPrice : undefined,
      });
    }
  }
  return [...rows.values()].sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));
}

export function bomToCsv(rows: BomRow[]): string {
  const header = "kind,name,name_en,quantity,unit_price,total";
  const lines = rows.map((row) =>
    [row.kind, `"${row.name}"`, `"${row.nameEn}"`, row.quantity, row.unitPrice ?? "", row.total ?? ""].join(",")
  );
  return [header, ...lines].join("\n");
}

export interface CircuitInfo {
  components: number;
  wires: number;
  nodes: number;
  islands: number;
  sources: number;
  totalPowerW: number;
  totalCurrentA: number;
  errors: number;
  warnings: number;
}

export function circuitInfo(components: PlacedComponent[], wires: Wire[], analysis: CircuitAnalysis): CircuitInfo {
  const faults = diagnose(components, wires, analysis);
  const branches = analysis.dc.branches;
  return {
    components: components.length,
    wires: wires.length,
    nodes: analysis.netlist.nodes.length,
    islands: analysis.netlist.islands.length,
    sources: analysis.netlist.elements.filter((e) => e.kind === "vsource" || e.kind === "isource").length,
    totalPowerW: Object.values(analysis.dc.componentPower).reduce((sum, p) => sum + p, 0),
    totalCurrentA: branches
      .filter((b) => b.kind === "vsource")
      .reduce((sum, b) => sum + Math.abs(b.current), 0),
    errors: faults.filter((f) => f.severity === "error").length,
    warnings: faults.filter((f) => f.severity === "warning").length,
  };
}

/** Per-component measurements, one row each. */
export function componentReport(components: PlacedComponent[], analysis: CircuitAnalysis): string[][] {
  return components.map((c) => {
    const spec = COMPONENT_CATALOG[c.kind];
    const result = analysis.results[c.id];
    return [
      spec?.nameAr ?? c.kind,
      spec?.nameEn ?? c.kind,
      `${result?.voltage.toFixed(2) ?? "0"} V`,
      `${result?.currentMa.toFixed(1) ?? "0"} mA`,
      `${(analysis.dc.componentPower[c.id] ?? 0).toFixed(3)} W`,
      result?.burned ? "محروق" : result?.powered ? "يعمل" : "غير متغذي",
    ];
  });
}

export function componentReportToCsv(rows: string[][]): string {
  const header = "name,name_en,voltage,current,power,status";
  return [header, ...rows.map((row) => row.map((cell) => `"${cell}"`).join(","))].join("\n");
}

/** Branch measurements for the simulation report. */
export function simulationReport(analysis: CircuitAnalysis): string[][] {
  return analysis.dc.branches.map((branch) => [
    branch.compId,
    branch.kind,
    branch.label,
    `${branch.voltage.toFixed(3)} V`,
    `${(branch.current * 1000).toFixed(2)} mA`,
    `${branch.power.toFixed(4)} W`,
  ]);
}

export function simulationReportToCsv(rows: string[][]): string {
  const header = "component,element,label,voltage,current,power";
  return [header, ...rows.map((row) => row.map((cell) => `"${cell}"`).join(","))].join("\n");
}

/** A human readable circuit report, suitable for a README or a print out. */
export function circuitReport(
  components: PlacedComponent[],
  wires: Wire[],
  analysis: CircuitAnalysis,
  title = "Zatouna Circuit"
): string {
  const info = circuitInfo(components, wires, analysis);
  const faults = diagnose(components, wires, analysis);
  const lines: string[] = [
    `# ${title}`,
    "",
    `- المكونات: ${info.components}`,
    `- الأسلاك: ${info.wires}`,
    `- النقاط الكهربائية: ${info.nodes}`,
    `- مجموعات معزولة: ${info.islands}`,
    `- المصادر: ${info.sources}`,
    `- إجمالي القدرة: ${info.totalPowerW.toFixed(3)} W`,
    `- أخطاء: ${info.errors} · تحذيرات: ${info.warnings}`,
    "",
    "## المكونات",
    "",
    "| المكون | الجهد | التيار | القدرة | الحالة |",
    "|---|---|---|---|---|",
    ...componentReport(components, analysis).map((row) => `| ${row[0]} | ${row[2]} | ${row[3]} | ${row[4]} | ${row[5]} |`),
    "",
    "## الفروع",
    "",
    "| العنصر | النوع | الجهد | التيار | القدرة |",
    "|---|---|---|---|---|",
    ...simulationReport(analysis).map((row) => `| ${row[1]} | ${row[2]} | ${row[3]} | ${row[4]} | ${row[5]} |`),
  ];
  if (faults.length) {
    lines.push("", "## الأخطاء", "");
    for (const fault of faults) lines.push(`- [${fault.severity}] ${fault.title}: ${fault.detail}`);
  }
  if (!analysis.ok) lines.push("", `> المحاكاة لم تكتمل: ${analysis.reason ?? "غير معروف"}`);
  return lines.join("\n");
}

const escapeXml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Serialize the canvas to a standalone SVG file. */
export function circuitToSvg(
  components: PlacedComponent[],
  wires: Wire[],
  options: { width?: number; height?: number; background?: string; showValues?: boolean; analysis?: CircuitAnalysis } = {}
): string {
  const width = options.width ?? 1000;
  const height = options.height ?? 650;
  const background = options.background ?? "#0f172a";
  const pinPos = (compId: string, pinId: string) => {
    const comp = components.find((c) => c.id === compId);
    if (!comp) return { x: 0, y: 0 };
    const spec = COMPONENT_CATALOG[comp.kind];
    const pin = spec?.pins.find((p) => p.id === pinId);
    if (!pin) return { x: comp.x, y: comp.y };
    return { x: comp.x + pin.x, y: comp.y + pin.y };
  };

  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`);
  parts.push(`<rect width="${width}" height="${height}" fill="${background}"/>`);

  for (const w of wires) {
    const a = pinPos(w.fromCompId, w.fromPinId);
    const b = pinPos(w.toCompId, w.toPinId);
    const sag = Math.min(70, Math.abs(a.x - b.x) * 0.24 + 28);
    const midY = Math.max(a.y, b.y) + sag;
    parts.push(
      `<path d="M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${midY}, ${b.x} ${b.y}" fill="none" stroke="${w.color}" stroke-width="3" stroke-linecap="round"/>`
    );
  }

  for (const c of components) {
    const spec = COMPONENT_CATALOG[c.kind];
    if (!spec) continue;
    parts.push(
      `<g><rect x="${c.x}" y="${c.y}" width="${spec.width}" height="${spec.height}" rx="12" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/>`
    );
    parts.push(
      `<text x="${c.x + spec.width / 2}" y="${c.y + spec.height / 2}" fill="#e2e8f0" font-size="12" font-family="sans-serif" text-anchor="middle">${escapeXml(
        spec.nameEn
      )}</text>`
    );
    if (options.showValues && options.analysis) {
      const result = options.analysis.results[c.id];
      if (result) {
        parts.push(
          `<text x="${c.x + spec.width / 2}" y="${c.y + spec.height / 2 + 16}" fill="#22d3ee" font-size="10" font-family="monospace" text-anchor="middle">${result.voltage.toFixed(
            2
          )}V ${result.currentMa.toFixed(0)}mA</text>`
        );
      }
    }
    for (const pin of spec.pins) {
      parts.push(`<circle cx="${c.x + pin.x}" cy="${c.y + pin.y}" r="3" fill="#f59e0b"/>`);
    }
    parts.push("</g>");
  }

  parts.push("</svg>");
  return parts.join("\n");
}

/** Print layout: the SVG centred on an A4 sheet with a title block. */
export function printLayout(svg: string, title: string, footer = "Zatouna Circuit Studio 2.0"): string {
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeXml(title)}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: sans-serif; margin: 0; }
  h1 { font-size: 16px; margin: 0 0 8px; }
  .sheet { width: 100%; }
  footer { font-size: 10px; color: #555; margin-top: 6px; }
  @media print { .no-print { display: none; } }
</style></head>
<body>
  <h1>${escapeXml(title)}</h1>
  <div class="sheet">${svg}</div>
  <footer>${escapeXml(footer)}</footer>
</body></html>`;
}

/** Project documentation in Markdown, with the BOM and the circuit report. */
export function projectDocumentation(
  components: PlacedComponent[],
  wires: Wire[],
  analysis: CircuitAnalysis,
  title = "Zatouna Project",
  prices: Record<string, number> = {}
): string {
  const bom = buildBom(components, prices);
  const lines = [
    circuitReport(components, wires, analysis, title),
    "",
    "## قائمة المكونات (BOM)",
    "",
    "| المكون | English | الكمية | السعر | الإجمالي |",
    "|---|---|---|---|---|",
    ...bom.map((row) => `| ${row.name} | ${row.nameEn} | ${row.quantity} | ${row.unitPrice ?? "-"} | ${row.total ?? "-"} |`),
  ];
  return lines.join("\n");
}

/** Validate an imported project before it replaces the current one. */
export interface ImportResult {
  ok: boolean;
  components: PlacedComponent[];
  wires: Wire[];
  problems: string[];
}

export function validateImport(payload: unknown): ImportResult {
  const problems: string[] = [];
  const components: PlacedComponent[] = [];
  const wires: Wire[] = [];

  if (typeof payload !== "object" || payload === null) {
    return { ok: false, components, wires, problems: ["الملف مش كائن JSON صالح."] };
  }
  const data = payload as { components?: unknown; wires?: unknown };
  if (!Array.isArray(data.components)) problems.push("مفيش قائمة مكونات.");
  if (!Array.isArray(data.wires)) problems.push("مفيش قائمة أسلاك.");

  if (Array.isArray(data.components)) {
    for (const [index, raw] of data.components.entries()) {
      const item = raw as Partial<PlacedComponent>;
      if (!item || typeof item.id !== "string" || typeof item.kind !== "string") {
        problems.push(`مكون رقم ${index} ناقص id أو kind.`);
        continue;
      }
      if (!Object.hasOwn(COMPONENT_CATALOG, item.kind)) {
        problems.push(`نوع مكون غير معروف: ${item.kind}`);
        continue;
      }
      if (!Number.isFinite(item.x) || !Number.isFinite(item.y)) {
        problems.push(`مكون ${item.id} إحداثياته غير صالحة.`);
        continue;
      }
      components.push({
        id: item.id,
        kind: item.kind as PlacedComponent["kind"],
        x: Number(item.x),
        y: Number(item.y),
        isOn: item.isOn ?? true,
        sliderValue: typeof item.sliderValue === "number" ? item.sliderValue : 50,
      });
    }
  }

  if (Array.isArray(data.wires)) {
    const ids = new Set(components.map((c) => c.id));
    for (const [index, raw] of data.wires.entries()) {
      const item = raw as Partial<Wire>;
      if (!item || typeof item.fromCompId !== "string" || typeof item.toCompId !== "string") {
        problems.push(`سلك رقم ${index} ناقص أطراف.`);
        continue;
      }
      if (!ids.has(item.fromCompId) || !ids.has(item.toCompId)) {
        problems.push(`سلك رقم ${index} بيشاور على مكون غير موجود.`);
        continue;
      }
      wires.push({
        id: typeof item.id === "string" ? item.id : `w${index}`,
        fromCompId: item.fromCompId,
        fromPinId: String(item.fromPinId ?? ""),
        toCompId: item.toCompId,
        toPinId: String(item.toPinId ?? ""),
        color: typeof item.color === "string" ? item.color : "#ef4444",
      });
    }
  }

  return { ok: problems.length === 0, components, wires, problems };
}

export interface ProjectMetadata {
  title: string;
  author: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  version: string;
  license: string;
}

export const defaultMetadata = (title = "مشروع زتونة"): ProjectMetadata => ({
  title,
  author: "",
  description: "",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  version: "1.0.0",
  license: "CC BY 4.0",
});

/** A shareable project payload with metadata attached. */
export function sharePayload(
  components: PlacedComponent[],
  wires: Wire[],
  metadata: ProjectMetadata,
  readOnly = false
): string {
  return JSON.stringify({ metadata, readOnly, components, wires }, null, 2);
}

/** Approximate the size of a shared link, so large projects warn early. */
export function shareLinkSize(components: PlacedComponent[], wires: Wire[]): number {
  return encodeURIComponent(JSON.stringify({ components, wires })).length;
}
