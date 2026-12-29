import { describe, expect, it } from "vitest";
import { alignComponents, autoLayout, boundsOf, copySelection, distributeComponents, expandToGroups, flipComponent, groupSelection, pasteClipboard, rotateComponent, smartGuides, snap, ungroup, pinWorldPosition, isDraggable, reorderComponents, projectBounds, routeWire } from "../../app/engine/canvasOps";
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "../../app/data/catalog";

const c = (id: string, x: number, y: number, kind: PlacedComponent["kind"] = "resistor_1k"): PlacedComponent => ({
  id,
  kind,
  x,
  y,
  isOn: true,
  sliderValue: 50,
});

describe("transformations", () => {
  it("rotates by 90° and swaps width for height", () => {
    const comp = c("a", 100, 100, "arduino_uno");
    const rotated = rotateComponent(comp);
    expect(rotated.rotation).toBe(90);
    const spec = COMPONENT_CATALOG.arduino_uno;
    expect(rotated.x).toBeCloseTo(100 + (spec.width - spec.height) / 2, 5);
    expect(rotateComponent(rotated).rotation).toBe(180);
  });

  it("flips horizontally and vertically", () => {
    const comp = c("a", 0, 0);
    expect(flipComponent(comp, "h").flippedH).toBe(true);
    expect(flipComponent(comp, "h").flippedV).toBeUndefined();
    expect(flipComponent(flipComponent(comp, "v"), "v").flippedV).toBe(false);
  });

  it("snaps to the grid", () => {
    expect(snap(17, 10)).toBe(20);
    expect(snap(13, 5)).toBe(15);
  });
});

describe("alignment and distribution", () => {
  const items = [c("a", 10, 20), c("b", 60, 90), c("c", 130, 40)];
  const ids = ["a", "b", "c"];

  it("aligns left, right and centre", () => {
    expect(alignComponents(items, ids, "left").map((i) => i.x)).toEqual([10, 10, 10]);
    const right = alignComponents(items, ids, "right");
    const width = COMPONENT_CATALOG.resistor_1k.width;
    expect(right.every((i) => i.x === right[0].x)).toBe(true);
    expect(right[0].x).toBe(130 + width - width);
    const centered = alignComponents(items, ids, "centerX");
    expect(new Set(centered.map((i) => i.x)).size).toBe(1);
  });

  it("aligns top and bottom", () => {
    expect(alignComponents(items, ids, "top").map((i) => i.y)).toEqual([20, 20, 20]);
    const bottom = alignComponents(items, ids, "bottom");
    expect(new Set(bottom.map((i) => i.y)).size).toBe(1);
  });

  it("distributes evenly along an axis", () => {
    const spread = distributeComponents([c("a", 0, 0), c("b", 10, 0), c("c", 100, 0)], ["a", "b", "c"], "x");
    expect(spread.map((i) => i.x)).toEqual([0, 50, 100]);
    const vertical = distributeComponents([c("a", 0, 0), c("b", 0, 10), c("c", 0, 200)], ["a", "b", "c"], "y");
    expect(vertical.map((i) => i.y)).toEqual([0, 100, 200]);
  });

  it("measures the selection bounds", () => {
    const box = boundsOf(items)!;
    expect(box.minX).toBe(10);
    expect(box.minY).toBe(20);
    expect(box.maxX).toBeGreaterThan(130);
  });
});

describe("clipboard and grouping", () => {
  const wires: Wire[] = [
    { id: "w1", fromCompId: "a", fromPinId: "p1", toCompId: "b", toPinId: "p1", color: "#fff" },
    { id: "w2", fromCompId: "a", fromPinId: "p2", toCompId: "z", toPinId: "p1", color: "#fff" },
  ];

  it("copies only wires inside the selection and pastes with fresh ids", () => {
    const clip = copySelection([c("a", 0, 0), c("b", 40, 0)], wires, ["a", "b"]);
    expect(clip.wires).toHaveLength(1);
    const pasted = pasteClipboard(clip, 30);
    expect(pasted.components).toHaveLength(2);
    expect(pasted.components[0].id).not.toBe("a");
    expect(pasted.components[0].x).toBe(30);
    expect(pasted.wires[0].fromCompId).toBe(pasted.components[0].id);
  });

  it("groups, expands and ungroups a selection", () => {
    const grouped = groupSelection([c("a", 0, 0), c("b", 10, 0), c("d", 20, 0)], ["a"], "g1");
    expect(grouped[0].groupId).toBe("g1");
    const expanded = expandToGroups(grouped, ["a"]);
    expect(expanded).toContain("a");
    const cleared = ungroup(grouped, ["a"]);
    expect(cleared[0].groupId).toBeUndefined();
  });
});

describe("smart guides and auto layout", () => {
  it("finds an alignment guide with a neighbour", () => {
    const moving = c("m", 100, 40);
    const other = c("o", 102, 200);
    const guides = smartGuides([moving, other], moving, 6);
    expect(guides.some((g) => g.axis === "x")).toBe(true);
  });

  it("lays components out on a grid without overlapping", () => {
    const items = [c("a", 0, 0), c("b", 0, 0), c("d", 0, 0), c("e", 0, 0), c("f", 0, 0)];
    const laid = autoLayout(items, 3, 20, 20);
    const positions = new Set(laid.map((i) => `${i.x},${i.y}`));
    expect(positions.size).toBe(5);
    expect(laid.every((i) => i.x >= 0 && i.y >= 0)).toBe(true);
  });
});

describe("rotation and flips keep pin geometry honest", () => {
  const part: PlacedComponent = { id: "c", kind: "resistor_220", x: 100, y: 100, isOn: true, sliderValue: 50 };
  const size = { width: 132, height: 66 };

  it("leaves pins alone at zero rotation", () => {
    const pin = { x: 0, y: 33 };
    const at = pinWorldPosition(part, pin, size);
    expect(at.x).toBeCloseTo(100, 5);
    expect(at.y).toBeCloseTo(133, 5);
  });

  it("moves a pin a quarter turn clockwise", () => {
    const pin = { x: 0, y: 33 };
    const at = pinWorldPosition({ ...part, rotation: 90 }, pin, size);
    // left-middle pin goes to top-middle
    expect(at.x).toBeCloseTo(166, 5);
    expect(at.y).toBeCloseTo(67, 5);
  });

  it("returns to the start after four turns", () => {
    const pin = { x: 20, y: 10 };
    const at = pinWorldPosition({ ...part, rotation: 360 }, pin, size);
    const start = pinWorldPosition(part, pin, size);
    expect(at.x).toBeCloseTo(start.x, 5);
    expect(at.y).toBeCloseTo(start.y, 5);
  });

  it("mirrors a pin when flipped", () => {
    const pin = { x: 0, y: 33 };
    const flipped = pinWorldPosition({ ...part, flippedH: true }, pin, size);
    expect(flipped.x).toBeCloseTo(232, 5);
    expect(flipped.y).toBeCloseTo(133, 5);
  });

  it("knows what can be dragged", () => {
    expect(isDraggable(part)).toBe(true);
    expect(isDraggable({ ...part, locked: true })).toBe(false);
    expect(isDraggable({ ...part, hidden: true })).toBe(false);
  });

  it("reorders for layers", () => {
    const list = ["a", "b", "c", "d"].map((id) => ({ ...part, id }));
    expect(reorderComponents(list, ["b"], "front").map((c) => c.id)).toEqual(["a", "c", "d", "b"]);
    expect(reorderComponents(list, ["c"], "back").map((c) => c.id)).toEqual(["c", "a", "b", "d"]);
  });

  it("measures the project bounds", () => {
    const list = [
      { ...part, id: "a", x: 10, y: 20 },
      { ...part, id: "b", x: 200, y: 60 },
    ];
    const bounds = projectBounds(list, () => size);
    expect(bounds).toMatchObject({ minX: 10, minY: 20, maxX: 332, maxY: 126 });
  });
});

describe("smart wire routing", () => {
  const from = { x: 0, y: 0 };
  const to = { x: 200, y: 100 };

  it("returns an orthogonal path", () => {
    const path = routeWire(from, to);
    expect(path[0]).toEqual(from);
    expect(path[path.length - 1]).toEqual(to);
    for (let i = 0; i < path.length - 1; i++) {
      const horizontal = path[i].y === path[i + 1].y;
      const vertical = path[i].x === path[i + 1].x;
      expect(horizontal || vertical).toBe(true);
    }
  });

  it("detours around a part that sits on the direct route", () => {
    const obstacle = { x: 80, y: 40, width: 60, height: 40 };
    const path = routeWire(from, to, [obstacle]);
    const crosses = path.some((p, i) => {
      if (i === 0) return false;
      const a = path[i - 1];
      const b = p;
      return (
        Math.max(a.x, b.x) > obstacle.x &&
        Math.min(a.x, b.x) < obstacle.x + obstacle.width &&
        Math.max(a.y, b.y) > obstacle.y &&
        Math.min(a.y, b.y) < obstacle.y + obstacle.height
      );
    });
    expect(crosses).toBe(false);
  });

  it("keeps a short path when nothing is in the way", () => {
    const path = routeWire(from, to, []);
    expect(path.length).toBeLessThanOrEqual(4);
    const length = path.slice(1).reduce((sum, p, i) => sum + Math.abs(p.x - path[i].x) + Math.abs(p.y - path[i].y), 0);
    expect(length).toBe(300);
  });
});
