import { describe, expect, it } from "vitest";
import { solveDc } from "../../app/engine/dc";
import { buildNetlist } from "../../app/engine/netlist";
import { analyzeCircuit } from "../../app/engine/index";
import type { Netlist, NetlistElement } from "../../app/engine/types";
import type { PlacedComponent, Wire } from "../../app/data/catalog";

// --- helpers -------------------------------------------------------------

function net(nodeCount: number, ground: number, elements: Partial<NetlistElement>[]): Netlist {
  const nodes = Array.from({ length: nodeCount }, (_, id) => ({
    id,
    island: 0,
    isGround: id === ground,
    name: `n${id}`,
    terminals: [],
  }));
  const full = elements.map((e, i) => ({
    id: `e${i}`,
    kind: "resistor" as const,
    a: 0,
    b: 0,
    value: 1,
    compId: "c",
    role: "passive" as const,
    ...e,
  })) as NetlistElement[];
  return { nodes, elements: full, islands: [nodes.map((n) => n.id)], floatingIslands: [], orphans: [] };
}

const close = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;

// --- series / parallel / divider ----------------------------------------

describe("nodal analysis — resistive networks", () => {
  it("solves a two-resistor series loop (Ohm's law, KVL)", () => {
    // 9V source, 220 + 220 in series
    const n = net(3, 2, [
      { kind: "vsource", a: 0, b: 2, value: 9 },
      { kind: "resistor", a: 0, b: 1, value: 220 },
      { kind: "resistor", a: 1, b: 2, value: 220 },
    ]);
    const dc = solveDc(n);
    expect(dc.ok).toBe(true);
    expect(close(dc.nodeVoltages[0], 9, 1e-9)).toBe(true);
    expect(close(dc.nodeVoltages[1], 4.5, 1e-9)).toBe(true);
    expect(close(Math.abs(dc.branches[1].current), 9 / 440, 1e-9)).toBe(true);
  });

  it("solves parallel resistors and reports the shared node voltage", () => {
    const n = net(2, 1, [
      { kind: "vsource", a: 0, b: 1, value: 9 },
      { kind: "resistor", a: 0, b: 1, value: 1000 },
      { kind: "resistor", a: 0, b: 1, value: 1000 },
    ]);
    const dc = solveDc(n);
    expect(dc.ok).toBe(true);
    const source = dc.branches.find((b) => b.kind === "vsource")!;
    // equivalent resistance 500Ω -> 18mA
    expect(close(Math.abs(source.current), 0.018, 1e-9)).toBe(true);
  });

  it("solves a compound divider and satisfies KCL at the middle node", () => {
    const n = net(4, 3, [
      { kind: "vsource", a: 0, b: 3, value: 12 },
      { kind: "resistor", a: 0, b: 1, value: 1000 },
      { kind: "resistor", a: 1, b: 3, value: 2000 },
      { kind: "resistor", a: 1, b: 2, value: 3000 },
      { kind: "resistor", a: 2, b: 3, value: 1000 },
    ]);
    const dc = solveDc(n);
    expect(dc.ok).toBe(true);
    const atNode1 = dc.branches
      .filter((b) => b.kind === "resistor")
      .reduce((sum, b) => {
        const el = n.elements.find((e) => e.id === b.elementId)!;
        if (el.a === 1) return sum + b.current;
        if (el.b === 1) return sum - b.current;
        return sum;
      }, 0);
    expect(Math.abs(atNode1)).toBeLessThan(1e-9);
    expect(close(dc.nodeVoltages[1], 12 * (2000 * 4000) / (2000 * 4000 + 1000 * (2000 + 4000)), 1e-6)).toBe(true);
  });

  it("satisfies KVL around the loop", () => {
    const n = net(3, 2, [
      { kind: "vsource", a: 0, b: 2, value: 5 },
      { kind: "resistor", a: 0, b: 1, value: 100 },
      { kind: "resistor", a: 1, b: 2, value: 400 },
    ]);
    const dc = solveDc(n);
    const source = dc.branches.find((b) => b.kind === "vsource")!;
    const r1 = dc.branches.find((b) => b.elementId === "e1")!;
    const r2 = dc.branches.find((b) => b.elementId === "e2")!;
    expect(close(source.voltage - r1.voltage - r2.voltage, 0, 1e-9)).toBe(true);
  });

  it("supports multiple voltage sources in series", () => {
    const n = net(4, 3, [
      { kind: "vsource", a: 0, b: 1, value: 5 },
      { kind: "vsource", a: 1, b: 3, value: 3 },
      { kind: "resistor", a: 0, b: 2, value: 1000 },
      { kind: "resistor", a: 2, b: 3, value: 0.0001 },
    ]);
    const dc = solveDc(n);
    expect(dc.ok).toBe(true);
    expect(close(dc.nodeVoltages[0], 8, 1e-6)).toBe(true);
    const r = dc.branches.find((b) => b.elementId === "e2")!;
    expect(close(Math.abs(r.current), 0.008, 1e-4)).toBe(true);
  });

  it("solves a current source driving a resistor (V = I·R)", () => {
    const n = net(2, 1, [
      { kind: "isource", a: 1, b: 0, value: 0.001 },
      { kind: "resistor", a: 0, b: 1, value: 1000 },
    ]);
    const dc = solveDc(n);
    expect(dc.ok).toBe(true);
    expect(close(dc.nodeVoltages[0], 1, 1e-9)).toBe(true);
  });

  it("computes power per element (P = V·I)", () => {
    const n = net(2, 1, [
      { kind: "vsource", a: 0, b: 1, value: 10 },
      { kind: "resistor", a: 0, b: 1, value: 100 },
    ]);
    const dc = solveDc(n);
    const r = dc.branches.find((b) => b.kind === "resistor")!;
    expect(close(r.power, 1, 1e-9)).toBe(true);
    expect(close(dc.componentSupplied["c"], 1, 1e-9)).toBe(true);
  });
});

// --- unsolvable circuits -------------------------------------------------

describe("unsolvable circuits are detected, never silently zeroed", () => {
  it("flags an island with no ground reference", () => {
    const n = net(2, -1, [
      { kind: "vsource", a: 0, b: 1, value: 5 },
      { kind: "resistor", a: 0, b: 1, value: 100 },
    ]);
    const dc = solveDc(n);
    expect(dc.ok).toBe(false);
    expect(dc.failure).toBe("no-ground");
  });

  it("flags two ideal voltage sources in parallel with different values", () => {
    const n = net(2, 1, [
      { kind: "vsource", a: 0, b: 1, value: 5 },
      { kind: "vsource", a: 0, b: 1, value: 3 },
      { kind: "resistor", a: 0, b: 1, value: 100 },
    ]);
    const dc = solveDc(n);
    expect(dc.ok).toBe(false);
    expect(dc.failure).toBe("singular");
  });
});

// --- component level -----------------------------------------------------

describe("component models through the full pipeline", () => {
  const comp = (id: string, kind: PlacedComponent["kind"], extra: Partial<PlacedComponent> = {}): PlacedComponent => ({
    id,
    kind,
    x: 0,
    y: 0,
    isOn: true,
    sliderValue: 50,
    ...extra,
  });
  const wire = (from: [string, string], to: [string, string]): Wire => ({
    id: `w_${from.join("_")}_${to.join("_")}`,
    fromCompId: from[0],
    fromPinId: from[1],
    toCompId: to[0],
    toPinId: to[1],
    color: "#fff",
  });

  it("lights an LED through a 220Ω resistor and computes its current", () => {
    const components = [
      comp("b", "battery_9v"),
      comp("r", "resistor_220"),
      comp("l", "led_red"),
    ];
    const wires = [
      wire(["b", "vcc"], ["r", "p1"]),
      wire(["r", "p2"], ["l", "anode"]),
      wire(["l", "cathode"], ["b", "gnd"]),
    ];
    const a = analyzeCircuit(components, wires);
    expect(a.ok).toBe(true);
    const led = a.results["l"];
    expect(led.powered).toBe(true);
    expect(led.burned).toBe(false);
    // (9 - 2) / (220 + 12 + 1.2) ≈ 30 mA
    expect(led.currentMa).toBeGreaterThan(25);
    expect(led.currentMa).toBeLessThan(32);
  });

  it("burns an LED wired with no series resistor", () => {
    const components = [comp("b", "battery_9v"), comp("l", "led_red")];
    const wires = [wire(["b", "vcc"], ["l", "anode"]), wire(["l", "cathode"], ["b", "gnd"])];
    const a = analyzeCircuit(components, wires);
    expect(a.results["l"].burned).toBe(true);
  });

  it("reports a shorted supply", () => {
    const components = [comp("b", "battery_9v")];
    const wires = [wire(["b", "vcc"], ["b", "gnd"])];
    const a = analyzeCircuit(components, wires);
    const current = Math.abs(a.dc.branches.find((b) => b.kind === "vsource")!.current);
    expect(current).toBeGreaterThan(1);
  });

  it("keeps a 5V module unpowered when its ground is missing", () => {
    const components = [comp("u", "arduino_uno"), comp("d", "lcd_i2c")];
    const wires = [wire(["u", "v5"], ["d", "vcc"])];
    const a = analyzeCircuit(components, wires);
    expect(a.results["d"].powered).toBe(false);
  });

  it("powers a 5V module when VCC and GND are both connected", () => {
    const components = [comp("u", "arduino_uno"), comp("d", "lcd_i2c")];
    const wires = [wire(["u", "v5"], ["d", "vcc"]), wire(["u", "gnd1"], ["d", "gnd"])];
    const a = analyzeCircuit(components, wires);
    expect(a.results["d"].powered).toBe(true);
    expect(a.results["d"].voltage).toBeGreaterThan(4.5);
  });

  it("detects reverse polarity on a polarised module", () => {
    const components = [comp("b", "battery_9v"), comp("m", "dc_motor")];
    const wires = [wire(["b", "vcc"], ["m", "neg"]), wire(["b", "gnd"], ["m", "pos"])];
    const a = analyzeCircuit(components, wires);
    const motor = a.dc.branches.find((br) => br.compId === "m")!;
    expect(motor.voltage).toBeLessThan(0);
  });
});

// --- netlist building ----------------------------------------------------

describe("netlist construction", () => {
  it("joins wired pins into one node and separates unwired ones", () => {
    const components: PlacedComponent[] = [
      { id: "b", kind: "battery_9v", x: 0, y: 0, isOn: true, sliderValue: 50 },
      { id: "r", kind: "resistor_1k", x: 0, y: 0, isOn: true, sliderValue: 50 },
    ];
    const wires: Wire[] = [
      { id: "w1", fromCompId: "b", fromPinId: "vcc", toCompId: "r", toPinId: "p1", color: "#fff" },
    ];
    const n = buildNetlist(components, wires);
    const vccNode = n.nodes.find((node) => node.terminals.some((t) => t.compId === "b" && t.pinId === "vcc"))!;
    expect(vccNode.terminals.some((t) => t.compId === "r" && t.pinId === "p1")).toBe(true);
    const gndNode = n.nodes.find((node) => node.terminals.some((t) => t.compId === "b" && t.pinId === "gnd"))!;
    expect(gndNode.id).not.toBe(vccNode.id);
  });

  it("ties a breadboard rail into a single net", () => {
    const components: PlacedComponent[] = [
      { id: "bb", kind: "breadboard", x: 0, y: 0, isOn: true, sliderValue: 50 },
    ];
    const n = buildNetlist(components, []);
    const tp1 = n.nodes.find((node) => node.terminals.some((t) => t.pinId === "tp1"))!;
    expect(tp1.terminals.some((t) => t.pinId === "tp3")).toBe(true);
  });
});
