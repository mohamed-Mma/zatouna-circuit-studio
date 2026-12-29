import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "../../app/data/catalog";
import {
  buildBoard,
  checkConnectivity,
  deriveNets,
  footprintOf,
  pointInPolygon,
  pointSegmentDistance,
  runDrc,
  segmentDistance,
  DEFAULT_RULES,
} from "../../app/engine/pcb";
import { bundleToZip, drillFile, fabBundle, gerberCopper, gerberEdge, gerberSilk } from "../../app/engine/fab";

const comp = (id: string, kind: PlacedComponent["kind"], x: number, y: number): PlacedComponent => ({
  id,
  kind,
  x,
  y,
  isOn: true,
  sliderValue: 0,
});

const wire = (id: string, a: string, ap: string, b: string, bp: string): Wire => ({
  id,
  fromCompId: a,
  fromPinId: ap,
  toCompId: b,
  toPinId: bp,
  color: "#ef4444",
});

function sampleProject() {
  const components: PlacedComponent[] = [
    comp("uno", "arduino_uno", 300, 300),
    comp("led", "led_red", 700, 250),
    comp("r1", "resistor_220", 550, 250),
  ];
  const uno = COMPONENT_CATALOG.arduino_uno.pins;
  const gnd = uno.find((p) => p.type === "ground")!;
  const d9 = uno.find((p) => p.id === "d9") ?? uno.find((p) => p.type === "signal")!;
  const wires: Wire[] = [
    wire("w1", "uno", d9.id, "r1", "p1"),
    wire("w2", "r1", "p2", "led", "anode"),
    wire("w3", "led", "cathode", "uno", gnd.id),
  ];
  return { components, wires };
}

describe("PCB geometry helpers", () => {
  it("measures point-to-segment distance", () => {
    expect(pointSegmentDistance({ x: 5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(5, 6);
    expect(pointSegmentDistance({ x: 12, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(2, 6);
  });

  it("returns zero for crossing segments and the gap otherwise", () => {
    expect(segmentDistance({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 })).toBe(0);
    expect(segmentDistance({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 3 }, { x: 10, y: 3 })).toBeCloseTo(3, 6);
  });

  it("tests polygon containment", () => {
    const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    expect(pointInPolygon({ x: 5, y: 5 }, square)).toBe(true);
    expect(pointInPolygon({ x: 15, y: 5 }, square)).toBe(false);
  });
});

describe("footprints and nets", () => {
  it("gives every part a pad for each of its pins", () => {
    for (const kind of Object.keys(COMPONENT_CATALOG) as (keyof typeof COMPONENT_CATALOG)[]) {
      const fp = footprintOf(kind);
      expect(fp.pads.length).toBe(COMPONENT_CATALOG[kind].pins.length);
      for (const pad of fp.pads) expect(pad.drill).toBeGreaterThanOrEqual(0.8);
    }
  });

  it("unions wired pins and names power nets", () => {
    const { components, wires } = sampleProject();
    const nets = deriveNets(components, wires);
    const uno = COMPONENT_CATALOG.arduino_uno.pins;
    const d9 = uno.find((p) => p.id === "d9") ?? uno.find((p) => p.type === "signal")!;
    const gnd = uno.find((p) => p.type === "ground")!;
    expect(nets.get(`uno::${d9.id}`)).toBe(nets.get("r1::p1"));
    expect(nets.get("led::cathode")).toBe("GND");
    expect(nets.get(`uno::${gnd.id}`)).toBe("GND");
  });
});

describe("board building", () => {
  it("lays out pads, traces, a ground pour, silkscreen and mounting holes", () => {
    const { components, wires } = sampleProject();
    const board = buildBoard(components, wires);
    expect(board.pads.length).toBeGreaterThanOrEqual(20);
    expect(board.traces.length).toBe(3);
    expect(board.planes.length).toBe(1);
    expect(board.planes[0].net).toBe("GND");
    expect(board.planes[0].layer).toBe("bottom");
    expect(board.silk.length).toBeGreaterThan(0);
    expect(board.holes.length).toBe(4);
    expect(board.width).toBeGreaterThan(20);
    expect(board.height).toBeGreaterThan(20);
    for (const pad of board.pads) {
      expect(pad.x).toBeGreaterThanOrEqual(0);
      expect(pad.y).toBeGreaterThanOrEqual(0);
      expect(pad.x).toBeLessThanOrEqual(board.width);
      expect(pad.y).toBeLessThanOrEqual(board.height);
    }
  });

  it("honours explicit board dimensions", () => {
    const { components, wires } = sampleProject();
    const board = buildBoard(components, wires, { width: 80, height: 60, thickness: 1.2 });
    expect(board.width).toBe(80);
    expect(board.height).toBe(60);
    expect(board.thickness).toBe(1.2);
  });
});

describe("design rule check", () => {
  it("passes a clean board and routes every net", () => {
    const { components, wires } = sampleProject();
    const board = buildBoard(components, wires);
    const report = runDrc(board);
    expect(report.connectivity.length).toBeGreaterThan(0);
    expect(report.unrouted).toEqual([]);
    expect(report.errors).toBe(0);
    expect(report.passed).toBe(true);
  });

  it("flags a trace thinner than the process minimum", () => {
    const { components, wires } = sampleProject();
    const board = buildBoard(components, wires);
    board.traces[0].width = 0.1;
    const report = runDrc(board);
    expect(report.issues.some((i) => i.rule === "trace_width")).toBe(true);
    expect(report.passed).toBe(false);
  });

  it("flags two nets routed too close on the same layer", () => {
    const { components, wires } = sampleProject();
    const board = buildBoard(components, wires);
    board.traces.push({
      id: "TRX",
      net: "N99",
      layer: board.traces[0].layer,
      width: 0.4,
      points: [
        { x: board.traces[0].points[0].x, y: board.traces[0].points[0].y + 0.5 },
        { x: board.traces[0].points[1].x, y: board.traces[0].points[1].y + 0.5 },
      ],
    });
    const report = runDrc(board);
    expect(report.issues.some((i) => i.rule === "clearance")).toBe(true);
  });

  it("flags a trace running off the board edge", () => {
    const { components, wires } = sampleProject();
    const board = buildBoard(components, wires);
    board.traces.push({ id: "EDGE", net: "N98", layer: "top", width: 0.4, points: [{ x: 0.05, y: 5 }, { x: 5, y: 5 }] });
    expect(runDrc(board).issues.some((i) => i.rule === "edge_clearance")).toBe(true);
  });

  it("flags a via drill below the minimum", () => {
    const { components, wires } = sampleProject();
    const board = buildBoard(components, wires);
    board.vias.push({ id: "VX", net: "N97", x: 10, y: 10, drill: 0.1, size: 0.5 });
    expect(runDrc(board).issues.some((i) => i.rule === "via_drill")).toBe(true);
  });

  it("reports an unrouted net when a pad has no copper", () => {
    const { components, wires } = sampleProject();
    const board = buildBoard(components, wires);
    board.traces = board.traces.filter((t) => t.net !== "GND");
    board.planes = [];
    const report = runDrc(board);
    expect(report.unrouted).toContain("GND");
    expect(report.passed).toBe(false);
  });

  it("keeps the default rules at 0.25 mm width and 0.2 mm clearance", () => {
    expect(DEFAULT_RULES.minTraceWidth).toBe(0.25);
    expect(DEFAULT_RULES.minClearance).toBe(0.2);
  });
});

describe("connectivity", () => {
  it("ties every pad of a net together through traces and the pour", () => {
    const { components, wires } = sampleProject();
    const board = buildBoard(components, wires);
    const groups = checkConnectivity(board);
    for (const net of groups) expect(net.groups).toBe(1);
  });
});

describe("Gerber and Excellon output", () => {
  const { components, wires } = sampleProject();
  const board = buildBoard(components, wires);

  it("writes a well-formed RS-274X copper layer", () => {
    const g = gerberCopper(board, "top");
    expect(g).toContain("%FSLAX46Y46*%");
    expect(g).toContain("%MOMM*%");
    expect(g).toContain("G01*");
    expect(g.trim().endsWith("M02*")).toBe(true);
    // every D-code used is defined, and every flash has coordinates
    const defined = new Set(Array.from(g.matchAll(/%ADD(\d+)/g)).map((m) => m[1]));
    expect(defined.size).toBeGreaterThan(0);
    for (const m of g.matchAll(/^D(\d+)\*$/gm)) expect(defined.has(m[1])).toBe(true);
    for (const m of g.matchAll(/D0([123])\*/g)) expect(m[0].length).toBe(4);
    // coordinates stay inside the board outline
    for (const m of g.matchAll(/X(-?\d+)Y(-?\d+)D0[123]\*/g)) {
      const x = Number(m[1]) / 1e6;
      const y = Number(m[2]) / 1e6;
      expect(x).toBeGreaterThanOrEqual(-0.001);
      expect(y).toBeGreaterThanOrEqual(-0.001);
      expect(x).toBeLessThanOrEqual(board.width + 0.001);
      expect(y).toBeLessThanOrEqual(board.height + 0.001);
    }
  });

  it("puts the ground pour on the bottom copper as a region", () => {
    const b = gerberCopper(board, "bottom");
    expect(b).toContain("G36*");
    expect(b).toContain("G37*");
    const t = gerberCopper(board, "top");
    expect(t).not.toContain("G36*");
  });

  it("writes silkscreen and a closed board profile", () => {
    const s = gerberSilk(board, "top");
    expect(s).toContain("%ADD10C,0.150*%");
    expect(s.trim().endsWith("M02*")).toBe(true);
    const e = gerberEdge(board);
    expect(e).toContain("%ADD10C,0.100*%");
    const first = e.match(/X(\d+)Y(\d+)D02\*/);
    expect(first).not.toBeNull();
  });

  it("writes an Excellon drill file with one tool per drill size", () => {
    const d = drillFile(board, true);
    expect(d.startsWith("M48")).toBe(true);
    expect(d).toContain("METRIC,TZ");
    expect(d.trim().endsWith("M30")).toBe(true);
    const tools = Array.from(d.matchAll(/^T(\d+)C([\d.]+)$/gm));
    expect(tools.length).toBeGreaterThan(0);
    for (const m of d.matchAll(/^T(\d+)$/gm)) {
      if (m[1] === "0") continue; // T0 unloads the tool
      expect(tools.some((t) => t[1] === m[1])).toBe(true);
    }
    const npth = drillFile(board, false);
    expect(npth).toContain("C3.200");
  });

  it("packs the bundle into a readable zip", () => {
    const files = fabBundle(board);
    expect(files.map((f) => f.name)).toEqual([
      "zatouna-F_Cu.gbr",
      "zatouna-B_Cu.gbr",
      "zatouna-F_SilkS.gbr",
      "zatouna-Edge_Cuts.gbr",
      "zatouna-PTH.drl",
      "zatouna-NPTH.drl",
    ]);
    const zip = bundleToZip(files);
    const text = new TextDecoder("latin1").decode(zip);
    expect(text.slice(0, 2)).toBe("PK");
    expect(text).toContain("zatouna-F_Cu.gbr");
    expect(text).toContain("zatouna-NPTH.drl");
    // end-of-central-directory points at all six entries
    const eocd = zip.slice(zip.length - 22);
    expect(eocd[0]).toBe(0x50);
    expect(eocd[1]).toBe(0x4b);
    expect(eocd[10] | (eocd[11] << 8)).toBe(6);
    expect(zip.length).toBeGreaterThan(2000);
  });

  it("writes the bundle to disk for external CAM checking", () => {
    mkdirSync("/tmp/fab-out", { recursive: true });
    for (const file of fabBundle(board)) writeFileSync(`/tmp/fab-out/${file.name}`, file.content);
    writeFileSync("/tmp/fab-out/zatouna-fab.zip", bundleToZip(fabBundle(board)));
  });
});
