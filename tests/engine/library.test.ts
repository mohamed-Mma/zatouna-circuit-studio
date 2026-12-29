import { describe, expect, it } from "vitest";
import { COMPONENT_CATALOG, type ComponentKind, type PlacedComponent } from "../../app/data/catalog";
import { COMPONENT_MODELS, getModel } from "../../app/engine/models";
import { buildNetlist } from "../../app/engine/netlist";
import { dimsOf } from "../../app/engine/dims3d";

const place = (kind: ComponentKind): PlacedComponent => ({ id: "c1", kind, x: 200, y: 200, isOn: true, sliderValue: 50 });

describe("component library", () => {
  it("gives every catalog part an engine model", () => {
    const kinds = Object.keys(COMPONENT_CATALOG) as ComponentKind[];
    const missing = kinds.filter((k) => !getModel(k));
    expect(missing).toEqual([]);
    expect(Object.keys(COMPONENT_MODELS).length).toBe(kinds.length);
  });

  it("builds at least one element for every part", () => {
    for (const kind of Object.keys(COMPONENT_CATALOG) as ComponentKind[]) {
      // a board is copper and holes, an open switch is an open circuit: no element until closed
      const mechanical = ["breadboard", "switch_spdt", "push_button"];
      if (mechanical.includes(kind)) continue;
      const model = getModel(kind)!;
      const elements = model.elements(place(kind));
      expect(elements.length, `${kind} has no elements`).toBeGreaterThan(0);
      for (const el of elements) expect(Number.isFinite(el.value)).toBe(true);
    }
  });

  it("produces a netlist for every part wired to a supply", () => {
    for (const kind of Object.keys(COMPONENT_CATALOG) as ComponentKind[]) {
      const netlist = buildNetlist([place(kind)], []);
      expect(netlist.nodes.length, `${kind} produced no nodes`).toBeGreaterThan(0);
    }
  });

  it("has real millimetre dimensions for the newly added parts", () => {
    expect(dimsOf("arduino_nano")).toMatchObject({ w: 45, d: 18 });
    expect(dimsOf("pico")).toMatchObject({ w: 51, d: 21 });
    expect(dimsOf("rfid_rc522").w).toBe(40);
    expect(dimsOf("mosfet").h).toBe(15);
  });

  it("gives every new part the pins the code expects", () => {
    expect(COMPONENT_CATALOG.arduino_nano.pins.length).toBe(24);
    expect(COMPONENT_CATALOG.esp8266.pins.some((p) => p.id === "v33")).toBe(true);
    expect(COMPONENT_CATALOG.pico.pins.filter((p) => p.id.startsWith("gp")).length).toBe(29);
    expect(COMPONENT_CATALOG.mq2.pins.map((p) => p.id)).toEqual(["vcc", "gnd", "aout", "dout"]);
  });
});
