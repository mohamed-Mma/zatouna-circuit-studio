import { describe, expect, it } from "vitest";
import {
  bomToCsv,
  buildBom,
  circuitInfo,
  circuitReport,
  circuitToSvg,
  componentReport,
  componentReportToCsv,
  defaultMetadata,
  printLayout,
  projectDocumentation,
  shareLinkSize,
  sharePayload,
  simulationReport,
  simulationReportToCsv,
  validateImport,
} from "../../app/engine/reports";
import { analyzeCircuit } from "../../app/engine/index";
import type { ComponentKind, PlacedComponent, Wire } from "../../app/data/catalog";

const comp = (id: string, kind: ComponentKind): PlacedComponent => ({ id, kind, x: 40, y: 40, isOn: true, sliderValue: 50 });
const wire = (a: [string, string], b: [string, string]): Wire => ({
  id: `w_${a.join("")}_${b.join("")}`,
  fromCompId: a[0],
  fromPinId: a[1],
  toCompId: b[0],
  toPinId: b[1],
  color: "#ef4444",
});

const components = [comp("b", "battery_9v"), comp("r", "resistor_220"), comp("l", "led_red")];
const wires = [
  wire(["b", "vcc"], ["r", "p1"]),
  wire(["r", "p2"], ["l", "anode"]),
  wire(["l", "cathode"], ["b", "gnd"]),
];
const analysis = analyzeCircuit(components, wires);

describe("bill of materials", () => {
  it("groups duplicate parts and totals prices", () => {
    const bom = buildBom([...components, comp("r2", "resistor_220")], { resistor_220: 0.5 });
    const resistors = bom.find((row) => row.kind === "resistor_220")!;
    expect(resistors.quantity).toBe(2);
    expect(resistors.total).toBe(1);
    expect(bom[0].quantity).toBeGreaterThanOrEqual(2);
  });

  it("writes a CSV with a header and one row per part", () => {
    const csv = bomToCsv(buildBom(components));
    const lines = csv.split("\n");
    expect(lines[0]).toContain("quantity");
    expect(lines).toHaveLength(buildBom(components).length + 1);
  });
});

describe("reports", () => {
  it("summarises the circuit", () => {
    const info = circuitInfo(components, wires, analysis);
    expect(info.components).toBe(3);
    expect(info.wires).toBe(3);
    expect(info.sources).toBe(1);
    expect(info.totalPowerW).toBeGreaterThan(0);
    expect(info.errors).toBe(0);
  });

  it("lists per-component measurements", () => {
    const rows = componentReport(components, analysis);
    expect(rows).toHaveLength(3);
    expect(rows[2][5]).toBe("يعمل");
    expect(componentReportToCsv(rows).split("\n")).toHaveLength(4);
  });

  it("lists branches for the simulation report", () => {
    const rows = simulationReport(analysis);
    expect(rows.length).toBeGreaterThan(0);
    expect(simulationReportToCsv(rows).split("\n")[0]).toContain("voltage");
  });

  it("writes a markdown report with a BOM section", () => {
    const md = projectDocumentation(components, wires, analysis, "مشروع الليد");
    expect(md).toContain("# مشروع الليد");
    expect(md).toContain("## قائمة المكونات");
    expect(circuitReport(components, wires, analysis)).toContain("## الفروع");
  });
});

describe("svg and print", () => {
  it("renders a standalone svg with parts, wires and pins", () => {
    const svg = circuitToSvg(components, wires, { analysis, showValues: true });
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("</svg>");
    expect(svg).toContain("Alkaline");
    expect(svg).toContain("<path");
    expect(svg).toContain("<circle");
  });

  it("wraps the svg in a printable A4 layout", () => {
    const html = printLayout(circuitToSvg(components, wires), "تقرير الدائرة");
    expect(html).toContain("@page");
    expect(html).toContain("تقرير الدائرة");
    expect(html).toContain("<svg");
  });
});

describe("import validation", () => {
  it("accepts a valid project", () => {
    const result = validateImport({ components, wires });
    expect(result.ok).toBe(true);
    expect(result.components).toHaveLength(3);
    expect(result.wires).toHaveLength(3);
  });

  it("rejects unknown parts and dangling wires", () => {
    const result = validateImport({
      components: [{ id: "x", kind: "not_a_part", x: 0, y: 0 }],
      wires: [{ id: "w", fromCompId: "x", fromPinId: "p1", toCompId: "ghost", toPinId: "p1" }],
    });
    expect(result.ok).toBe(false);
    expect(result.problems.some((p) => p.includes("غير معروف"))).toBe(true);
  });

  it("rejects non objects and missing lists", () => {
    expect(validateImport(null).ok).toBe(false);
    expect(validateImport({}).ok).toBe(false);
    expect(validateImport("string").ok).toBe(false);
  });
});

describe("sharing", () => {
  it("wraps the project with metadata and a read-only flag", () => {
    const payload = JSON.parse(sharePayload(components, wires, defaultMetadata("مشروعي"), true));
    expect(payload.readOnly).toBe(true);
    expect(payload.metadata.title).toBe("مشروعي");
    expect(payload.components).toHaveLength(3);
  });

  it("estimates the share link size", () => {
    expect(shareLinkSize(components, wires)).toBeGreaterThan(10);
  });
});
