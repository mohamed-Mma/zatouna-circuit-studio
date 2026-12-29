import { describe, expect, it } from "vitest";
import { COMPONENT_CATALOG } from "../../app/data/catalog";
import { MM_PER_PX, dimsOf, knownDims, worldFromCanvas } from "../../app/engine/dims3d";

describe("3D dimensions", () => {
  it("has a datasheet entry for every part in the catalog", () => {
    const kinds = Object.keys(COMPONENT_CATALOG);
    const known = new Set(knownDims());
    const missing = kinds.filter((k) => !known.has(k as never));
    expect(missing).toEqual([]);
  });

  it("keeps every dimension physically plausible", () => {
    for (const kind of Object.keys(COMPONENT_CATALOG) as (keyof typeof COMPONENT_CATALOG)[]) {
      const d = dimsOf(kind);
      for (const v of [d.w, d.d, d.h]) {
        expect(v).toBeGreaterThan(0.5);
        expect(v).toBeLessThan(200);
      }
    }
  });

  it("matches real part sizes", () => {
    expect(dimsOf("arduino_uno")).toMatchObject({ w: 68.6, d: 53.4 });
    expect(dimsOf("breadboard")).toMatchObject({ w: 84, d: 55 });
    expect(dimsOf("led_red").w).toBe(5);
    expect(dimsOf("resistor_1k").w).toBe(6.3);
  });

  it("keeps the canvas calibrated on the Uno outline", () => {
    const uno = COMPONENT_CATALOG.arduino_uno;
    const mm = uno.width * MM_PER_PX;
    expect(Math.abs(mm - 68.6)).toBeLessThan(1.5);
  });

  it("maps a component centre and its pins into world millimetres", () => {
    const centre = worldFromCanvas({ x: 100, y: 50, kind: "arduino_uno" });
    expect(centre.x).toBeCloseTo(28, 5);
    expect(centre.z).toBeCloseTo(14, 5);
    const spec = COMPONENT_CATALOG.arduino_uno;
    const pin = spec.pins[0];
    const at = worldFromCanvas({ x: 0, y: 0, kind: "arduino_uno" }, pin);
    expect(at.x).toBeCloseTo((pin.x - spec.width / 2) * MM_PER_PX, 5);
    expect(at.z).toBeCloseTo((pin.y - spec.height / 2) * MM_PER_PX, 5);
  });
});
