import { describe, expect, it } from "vitest";
import { reconstructWires, unmappedPins, type PinPoint } from "../../app/engine/imageImport";
import type { Wire } from "../../app/data/catalog";

const points: PinPoint[] = [
  { compId: "uno", pinId: "d9", x: 100, y: 100 },
  { compId: "led", pinId: "anode", x: 130, y: 110 },
  { compId: "bat", pinId: "vcc", x: 900, y: 900 },
];

describe("wire reconstruction from an imported image", () => {
  it("wires points that sit close together", () => {
    const created = reconstructWires(points, [], 60);
    expect(created.length).toBe(1);
    expect(created[0].fromCompId).toBe("uno");
    expect(created[0].toCompId).toBe("led");
  });

  it("respects the distance threshold", () => {
    expect(reconstructWires(points, [], 10)).toEqual([]);
    expect(reconstructWires(points, [], 2000).length).toBe(3);
  });

  it("never wires two pins of the same part", () => {
    const same: PinPoint[] = [
      { compId: "uno", pinId: "d9", x: 100, y: 100 },
      { compId: "uno", pinId: "gnd1", x: 110, y: 105 },
    ];
    expect(reconstructWires(same, [], 60)).toEqual([]);
  });

  it("skips pairs that already have a wire", () => {
    const existing: Wire[] = [{ id: "w1", fromCompId: "led", fromPinId: "anode", toCompId: "uno", toPinId: "d9", color: "#f00" }];
    expect(reconstructWires(points, existing, 60)).toEqual([]);
  });

  it("reports which pins are still unmapped", () => {
    const missing = unmappedPins(points, [
      { compId: "uno", pinId: "d9" },
      { compId: "uno", pinId: "gnd1" },
    ]);
    expect(missing).toEqual([{ compId: "uno", pinId: "gnd1" }]);
  });
});
