import { describe, expect, it } from "vitest";
import { buildNetlist } from "../../app/engine/netlist";
import type { PlacedComponent } from "../../app/data/catalog";
import { areConnected, BOARD_SPECS, boardHoles, boardShorts, connectedGroup, findShortedRows, holeCount, holeGroups, pinsConnectedThroughBoard, railHoles, autoPlace, freeHoles, holePosition, powerRailHoles } from "../../app/engine/breadboard";

describe("breadboard geometry", () => {
  it("has 400 and 830 holes as the names promise", () => {
    expect(holeCount("breadboard_400")).toBe(400);
    expect(holeCount("breadboard_830")).toBe(830);
    expect(BOARD_SPECS.breadboard_400.columns).toBe(30);
    expect(BOARD_SPECS.breadboard_830.columns).toBe(63);
  });

  it("joins five holes in a column and splits at the centre gap", () => {
    expect(areConnected("breadboard_400", "h5a", "h5c")).toBe(true);
    expect(areConnected("breadboard_400", "h5a", "h5e")).toBe(true);
    expect(areConnected("breadboard_400", "h5e", "h5f")).toBe(false);
    expect(areConnected("breadboard_400", "h5f", "h5j")).toBe(true);
    expect(areConnected("breadboard_400", "h5a", "h6a")).toBe(false);
  });

  it("joins every hole of a power rail", () => {
    const rails = railHoles("breadboard_400");
    expect(rails.plus).toHaveLength(50);
    expect(rails.minus).toHaveLength(50);
    expect(areConnected("breadboard_400", "rtp1", "rtp25")).toBe(true);
    expect(areConnected("breadboard_400", "rtp1", "rbn1")).toBe(false);
    expect(areConnected("breadboard_400", rails.plus[0], rails.minus[0])).toBe(false);
    expect(areConnected("breadboard_400", rails.top[0], rails.bottom[0])).toBe(false);
  });

  it("gives every hole a group of the right size", () => {
    const groups = holeGroups("breadboard_400");
    expect(Object.values(groups).filter((g) => g.length === 5)).toHaveLength(60);
    expect(connectedGroup("breadboard_400", "h1a")).toHaveLength(5);
    expect(connectedGroup("breadboard_400", "rtp1")).toHaveLength(25);
  });

  it("produces chained shorts that cover every group", () => {
    const shorts = boardShorts("breadboard_400");
    const groups = Object.values(holeGroups("breadboard_400"));
    const expected = groups.reduce((sum, g) => sum + g.length - 1, 0);
    expect(shorts).toHaveLength(expected);
    expect(shorts.every(([a, b]) => a !== b)).toBe(true);
  });

  it("connects two component pins sharing a row", () => {
    const placements = [
      { compId: "r1", pinId: "p1", holeId: "h3a" },
      { compId: "r2", pinId: "p1", holeId: "h3c" },
      { compId: "r3", pinId: "p1", holeId: "h4a" },
    ];
    expect(pinsConnectedThroughBoard("breadboard_400", placements, "r1", "p1", "r2", "p1")).toBe(true);
    expect(pinsConnectedThroughBoard("breadboard_400", placements, "r1", "p1", "r3", "p1")).toBe(false);
  });

  it("finds a row that shorts power to ground", () => {
    const placements = [
      { compId: "b", pinId: "vcc", holeId: "h7a" },
      { compId: "b", pinId: "gnd", holeId: "h7d" },
    ];
    const shorts = findShortedRows("breadboard_400", placements);
    expect(shorts).toHaveLength(1);
    expect(shorts[0].group).toBe("col7top");
  });

  it("exposes 830 point geometry too", () => {
    expect(areConnected("breadboard_830", "h60a", "h60e")).toBe(true);
    expect(railHoles("breadboard_830").plus).toHaveLength(100);
    expect(boardHoles("breadboard_830").filter((h) => h.kind === "tie")).toHaveLength(630);
  });
});

describe("breadboard wired into the netlist", () => {
  const comp = (id: string, kind: PlacedComponent["kind"], x: number, y: number): PlacedComponent => ({
    id, kind, x, y, isOn: true, sliderValue: 50,
  });

  it("joins two pins plugged into the same column group without any wire", () => {
    const components = [comp("uno", "arduino_uno", 0, 0), comp("led", "led_red", 200, 0)];
    const board = {
      boardCompId: "bb1",
      kind: "breadboard_400" as const,
      placements: [
        { compId: "uno", pinId: "gnd1", holeId: "h5a" },
        { compId: "led", pinId: "cathode", holeId: "h5c" },
      ],
    };
    const withBoard = buildNetlist(components, [], [board]);
    const without = buildNetlist(components, [], []);
    const nodeOf = (netlist: ReturnType<typeof buildNetlist>, compId: string, pinId: string) => {
      const node = netlist.nodes.find((n) => n.terminals.some((t) => t.compId === compId && t.pinId === pinId));
      return node?.id;
    };
    expect(nodeOf(without, "uno", "gnd1")).not.toBe(nodeOf(without, "led", "cathode"));
    expect(nodeOf(withBoard, "uno", "gnd1")).toBe(nodeOf(withBoard, "led", "cathode"));
  });

  it("joins two columns when a jumper connects them", () => {
    const components = [comp("uno", "arduino_uno", 0, 0), comp("led", "led_red", 200, 0)];
    const board = {
      boardCompId: "bb1",
      kind: "breadboard_400" as const,
      placements: [
        { compId: "uno", pinId: "gnd1", holeId: "h5a" },
        { compId: "led", pinId: "cathode", holeId: "h9a" },
      ],
      jumpers: [{ id: "j1", fromHole: "h5e", toHole: "h9e" }],
    };
    const netlist = buildNetlist(components, [], [board]);
    const a = netlist.nodes.find((n) => n.terminals.some((t) => t.compId === "uno" && t.pinId === "gnd1"));
    const b = netlist.nodes.find((n) => n.terminals.some((t) => t.compId === "led" && t.pinId === "cathode"));
    expect(a?.id).toBe(b?.id);
  });

  it("keeps separate boards separate", () => {
    const components = [comp("uno", "arduino_uno", 0, 0), comp("led", "led_red", 200, 0)];
    const boards = [
      { boardCompId: "bb1", kind: "breadboard_400" as const, placements: [{ compId: "uno", pinId: "gnd1", holeId: "h5a" }] },
      { boardCompId: "bb2", kind: "breadboard_400" as const, placements: [{ compId: "led", pinId: "cathode", holeId: "h5a" }] },
    ];
    const netlist = buildNetlist(components, [], boards);
    const a = netlist.nodes.find((n) => n.terminals.some((t) => t.compId === "uno" && t.pinId === "gnd1"));
    const b = netlist.nodes.find((n) => n.terminals.some((t) => t.compId === "led" && t.pinId === "cathode"));
    expect(a?.id).not.toBe(b?.id);
  });

  it("snaps a part onto free holes and reports what is left", () => {
    const pins = [
      { pinId: "anode", dx: 0, dy: 0 },
      { pinId: "cathode", dx: 2.54, dy: 0 },
    ];
    const placed = autoPlace("breadboard_400", { id: "led", kind: "led_red", x: 10, y: 20 }, pins);
    expect(placed.length).toBe(2);
    expect(new Set(placed.map((p) => p.holeId)).size).toBe(2);
    const free = freeHoles("breadboard_400", placed);
    expect(free.length).toBe(holeCount("breadboard_400") - 2);
    expect(free.some((h) => h.id === placed[0].holeId)).toBe(false);
  });

  it("gives power rails a physical position", () => {
    const rails = powerRailHoles("breadboard_400");
    expect(rails.length).toBeGreaterThan(0);
    const pos = holePosition(rails[0]);
    expect(Number.isFinite(pos.x)).toBe(true);
    expect(Number.isFinite(pos.y)).toBe(true);
  });
});
