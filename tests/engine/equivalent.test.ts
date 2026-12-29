import { describe, expect, it } from "vitest";
import { equivalentResistance } from "../../app/engine/dc";
import type { Netlist, NetlistElement } from "../../app/engine/types";

const net = (nodeCount: number, ground: number, elements: Partial<NetlistElement>[]): Netlist => ({
  nodes: Array.from({ length: nodeCount }, (_, id) => ({ id, island: 0, isGround: id === ground, name: `n${id}`, terminals: [] })),
  elements: elements.map((e, i) => ({ id: `e${i}`, kind: "resistor", a: 0, b: 0, value: 1, compId: "c", role: "passive", ...e })) as NetlistElement[],
  islands: [Array.from({ length: nodeCount }, (_, i) => i)],
  floatingIslands: [],
  orphans: [],
});

describe("equivalent resistance", () => {
  it("adds series resistors", () => {
    const n = net(3, 2, [
      { kind: "resistor", a: 0, b: 1, value: 220 },
      { kind: "resistor", a: 1, b: 2, value: 330 },
    ]);
    const r = equivalentResistance(n, 0, 2);
    expect(r.ok).toBe(true);
    expect(r.ohms!).toBeCloseTo(550, 3);
  });

  it("combines parallel resistors", () => {
    const n = net(2, 1, [
      { kind: "resistor", a: 0, b: 1, value: 1000 },
      { kind: "resistor", a: 0, b: 1, value: 1000 },
    ]);
    expect(equivalentResistance(n, 0, 1).ohms!).toBeCloseTo(500, 2);
  });

  it("measures a compound network", () => {
    // 1k in series with (2k || 2k) = 1k + 1k = 2k
    const n = net(4, 3, [
      { kind: "resistor", a: 0, b: 1, value: 1000 },
      { kind: "resistor", a: 1, b: 3, value: 2000 },
      { kind: "resistor", a: 1, b: 2, value: 2000 },
      { kind: "resistor", a: 2, b: 3, value: 1 },
    ]);
    expect(equivalentResistance(n, 0, 3).ohms!).toBeCloseTo(2000.5, 0);
  });

  it("shorts out ideal voltage sources while measuring", () => {
    // the 9V source sits between node 1 and ground; shorted, the path 0->2 is 470Ω
    const n = net(3, 2, [
      { kind: "resistor", a: 0, b: 1, value: 470 },
      { kind: "vsource", a: 1, b: 2, value: 9 },
    ]);
    expect(equivalentResistance(n, 0, 2).ohms!).toBeCloseTo(470, 2);
  });

  it("refuses points on different islands", () => {
    const n: Netlist = {
      nodes: [
        { id: 0, island: 0, isGround: true, name: "a", terminals: [] },
        { id: 1, island: 1, isGround: true, name: "b", terminals: [] },
      ],
      elements: [],
      islands: [[0], [1]],
      floatingIslands: [],
      orphans: [],
    };
    expect(equivalentResistance(n, 0, 1).ok).toBe(false);
  });
});
