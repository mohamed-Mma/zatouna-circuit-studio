import { describe, expect, it } from "vitest";
import { COMPONENT_CATALOG, type ComponentKind } from "../../app/data/catalog";
import { makeCustomKind, pinGeometry, registerCustomParts, specFor, validatePart, type CustomPart } from "../../app/engine/customParts";
import { getModel } from "../../app/engine/models";
import { buildNetlist } from "../../app/engine/netlist";

const base: CustomPart = {
  kind: makeCustomKind("Test Module"),
  nameEn: "Test Module",
  nameAr: "قطعة اختبار",
  category: "control",
  width: 120,
  height: 90,
  pins: [
    { id: "vcc", label: "VCC", type: "power" },
    { id: "gnd", label: "GND", type: "ground" },
    { id: "sig", label: "SIG", type: "signal" },
  ],
};

describe("custom parts", () => {
  it("builds a stable kind from the English name", () => {
    expect(makeCustomKind("My Sensor 2")).toBe("custom_my_sensor_2");
    expect(makeCustomKind("  --A B--  ")).toBe("custom_a_b");
  });

  it("spreads the pins along the bottom edge", () => {
    const pins = pinGeometry(base);
    expect(pins.length).toBe(3);
    expect(pins.every((p) => p.y === base.height - 10)).toBe(true);
    expect(pins[0].x).toBeLessThan(pins[1].x);
    expect(pins[1].x).toBeLessThan(pins[2].x);
    expect(pins[0].voltage).toBe(5);
    expect(pins[1].voltage).toBe(0);
  });

  it("refuses parts that cannot work", () => {
    expect(validatePart({ ...base, nameEn: "" })).toContain("الاسم");
    expect(validatePart({ ...base, pins: [base.pins[0]] })).toContain("طرفين");
    expect(validatePart({ ...base, pins: [base.pins[0], base.pins[0]] })).toContain("نفس المعرف");
    expect(validatePart({ ...base, pins: base.pins.filter((p) => p.type !== "ground") })).toContain("أرضي");
    expect(validatePart({ ...base, width: 10 })).toContain("العرض");
    expect(validatePart(base)).toBeNull();
  });

  it("registers a part into the catalog and gives it a working model", () => {
    const added = registerCustomParts([base]);
    expect(added).toBe(1);
    const spec = COMPONENT_CATALOG[base.kind as ComponentKind];
    expect(spec).toBeDefined();
    expect(spec.nameEn).toBe("Test Module");
    expect(spec.pins.length).toBe(3);

    const model = getModel(base.kind as ComponentKind);
    expect(model).toBeDefined();
    const elements = model!.elements({ id: "c1", kind: base.kind as ComponentKind, x: 0, y: 0, isOn: true, sliderValue: 50 });
    expect(elements.length).toBe(1);
    expect(elements[0].a).toBe("vcc");
    expect(elements[0].b).toBe("gnd");

    const netlist = buildNetlist([{ id: "c1", kind: base.kind as ComponentKind, x: 0, y: 0, isOn: true, sliderValue: 50 }], []);
    expect(netlist.nodes.length).toBeGreaterThan(0);
  });

  it("does not overwrite a built-in part", () => {
    const clash = { ...base, kind: "arduino_uno" };
    const added = registerCustomParts([clash]);
    expect(added).toBe(0);
    expect(COMPONENT_CATALOG.arduino_uno.nameEn).toBe("Arduino Uno R3");
  });

  it("round-trips through its own spec", () => {
    const spec = specFor(base);
    expect(spec.kind).toBe(base.kind);
    expect(spec.xraySpecs[0].value).toBe("3");
  });
});
