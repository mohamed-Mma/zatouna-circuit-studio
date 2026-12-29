import { describe, expect, it } from "vitest";
import { analyzeConnections, checkConnection, describePin, pinCapability, pinRef, spiPins, analogOutputPins } from "../../app/engine/pins";
import type { ComponentKind, PinDef, PlacedComponent, Wire } from "../../app/data/catalog";
import { COMPONENT_CATALOG } from "../../app/data/catalog";

const comp = (id: string, kind: ComponentKind): PlacedComponent => ({
  id,
  kind,
  x: 0,
  y: 0,
  isOn: true,
  sliderValue: 50,
});

const ref = (id: string, kind: ComponentKind, pinId: string) => {
  const r = pinRef(comp(id, kind), pinId);
  if (!r) throw new Error(`no pin ${pinId} on ${kind}`);
  return r;
};

describe("pin capability resolution", () => {
  it("separates the pin types of an Arduino", () => {
    const d9 = pinCapability("arduino_uno", COMPONENT_CATALOG.arduino_uno.pins.find((p) => p.id === "d9")!);
    expect(d9.domain).toBe("pwm");
    expect(d9.direction).toBe("out");
    expect(d9.logicLevel).toBe(5);

    const a4 = pinCapability("arduino_uno", COMPONENT_CATALOG.arduino_uno.pins.find((p) => p.id === "a4")!);
    expect(a4.domain).toBe("analog");
    expect(a4.protocol).toBe("i2c_sda");

    const v5 = pinCapability("arduino_uno", COMPONENT_CATALOG.arduino_uno.pins.find((p) => p.id === "v5")!);
    expect(v5.domain).toBe("power");
    expect(v5.direction).toBe("out");
    expect(v5.iMaxMa).toBe(500);

    const gnd = pinCapability("arduino_uno", COMPONENT_CATALOG.arduino_uno.pins.find((p) => p.id === "gnd1")!);
    expect(gnd.domain).toBe("ground");
  });

  it("gives ESP32 pins a 3.3V range", () => {
    const d2 = pinCapability("esp32", COMPONENT_CATALOG.esp32.pins.find((p) => p.id === "d2")!);
    expect(d2.logicLevel).toBe(3.3);
    expect(d2.vMax).toBeCloseTo(3.6, 5);
    const d34 = pinCapability("esp32", COMPONENT_CATALOG.esp32.pins.find((p) => p.id === "d34")!);
    expect(d34.domain).toBe("analog");
    expect(d34.direction).toBe("in");
  });

  it("covers communication pins (I2C, SPI, UART)", () => {
    expect(pinCapability("lcd_i2c", COMPONENT_CATALOG.lcd_i2c.pins.find((p) => p.id === "sda")!).protocol).toBe("i2c_sda");
    expect(pinCapability("tft_face", COMPONENT_CATALOG.tft_face.pins.find((p) => p.id === "cs")!).domain).toBe("spi");
    expect(pinCapability("hc05", COMPONENT_CATALOG.hc05.pins.find((p) => p.id === "txd")!).protocol).toBe("uart_tx");
    expect(pinCapability("arduino_mega", COMPONENT_CATALOG.arduino_mega.pins.find((p) => p.id === "scl21")!).protocol).toBe(
      "i2c_scl"
    );
  });
});

describe("connection compatibility", () => {
  it("accepts ground to ground and passive parts", () => {
    expect(checkConnection(ref("u", "arduino_uno", "gnd1"), ref("d", "lcd_i2c", "gnd"))).toBeNull();
    expect(checkConnection(ref("u", "arduino_uno", "d9"), ref("r", "resistor_220", "p1"))).toBeNull();
  });

  it("rejects a power pin wired straight to ground", () => {
    const issue = checkConnection(ref("u", "arduino_uno", "v5"), ref("u", "arduino_uno", "gnd1"));
    expect(issue?.code).toBe("short-power-ground");
    expect(issue?.severity).toBe("error");
  });

  it("rejects two power outputs at different voltages", () => {
    const issue = checkConnection(ref("u", "arduino_uno", "v5"), ref("e", "esp32", "v33"));
    expect(issue?.code).toBe("power-conflict");
  });

  it("rejects a 5V output into a 3.3V-only input", () => {
    const issue = checkConnection(ref("u", "arduino_uno", "d9"), ref("e", "esp32", "d2"));
    expect(issue?.code).toBe("overvoltage-pin");
    expect(issue?.message).toContain("5V");
  });

  it("rejects two outputs on one net", () => {
    const issue = checkConnection(ref("u", "arduino_uno", "d9"), ref("u2", "arduino_uno", "d8"));
    expect(issue?.code).toBe("output-conflict");
  });

  it("rejects swapped UART lines", () => {
    const issue = checkConnection(ref("u", "arduino_mega", "tx1"), ref("b", "hc05", "txd"));
    expect(issue?.code).toBe("uart-swap");
    expect(checkConnection(ref("u", "arduino_mega", "tx1"), ref("b", "hc05", "rxd"))).toBeNull();
  });

  it("rejects swapped I2C lines", () => {
    const issue = checkConnection(ref("u", "arduino_uno", "a4"), ref("l", "lcd_i2c", "scl"));
    expect(issue?.code).toBe("i2c-swap");
    expect(checkConnection(ref("u", "arduino_uno", "a4"), ref("l", "lcd_i2c", "sda"))).toBeNull();
  });

  it("rejects power on a signal pin", () => {
    const issue = checkConnection(ref("u", "arduino_uno", "v5"), ref("s", "servo_motor", "sig"));
    expect(issue?.code).toBe("power-to-signal");
  });

  it("flags a 5V output into a 3.3V analog input", () => {
    const issue = checkConnection(ref("u", "arduino_uno", "d9"), ref("e", "esp32", "d34"));
    expect(issue?.code).toBe("overvoltage-pin");
  });
});

describe("project level pin analysis", () => {
  const components = [comp("u", "arduino_uno"), comp("l", "lcd_i2c")];

  it("finds an incompatible wire and points at both ends", () => {
    const wires: Wire[] = [
      { id: "w1", fromCompId: "u", fromPinId: "v5", toCompId: "l", toPinId: "gnd", color: "#fff" },
      { id: "w2", fromCompId: "u", fromPinId: "a4", toCompId: "l", toPinId: "sda", color: "#fff" },
    ];
    const issues = analyzeConnections(components, wires);
    expect(issues).toHaveLength(1);
    expect(issues[0].code).toBe("short-power-ground");
    expect(issues[0].a.compId).toBe("u");
    expect(issues[0].b.compId).toBe("l");
  });

  it("returns nothing for a correct wiring", () => {
    const wires: Wire[] = [
      { id: "w1", fromCompId: "u", fromPinId: "v5", toCompId: "l", toPinId: "vcc", color: "#fff" },
      { id: "w2", fromCompId: "u", fromPinId: "gnd1", toCompId: "l", toPinId: "gnd", color: "#fff" },
      { id: "w3", fromCompId: "u", fromPinId: "a4", toCompId: "l", toPinId: "sda", color: "#fff" },
      { id: "w4", fromCompId: "u", fromPinId: "a5", toCompId: "l", toPinId: "scl", color: "#fff" },
    ];
    expect(analyzeConnections(components, wires)).toHaveLength(0);
  });

  it("describes a pin for the info panel", () => {
    const pin: PinDef = COMPONENT_CATALOG.arduino_uno.pins.find((p) => p.id === "d9")!;
    const text = describePin("arduino_uno", pin);
    expect(text).toContain("PWM");
    expect(text).toContain("40mA");
  });
});

describe("SPI pins and analog output", () => {
  it("gives the Uno its hardware SPI pins", () => {
    const spi = spiPins("arduino_uno");
    expect(spi.find((p) => p.role === "mosi")?.pinId).toBe("d11");
    expect(spi.find((p) => p.role === "miso")?.pinId).toBe("d12");
    expect(spi.find((p) => p.role === "sck")?.pinId).toBe("d13");
    expect(spi.find((p) => p.role === "cs")?.pinId).toBe("d10");
  });

  it("knows the Mega, ESP32, ESP8266 and Pico SPI pins", () => {
    expect(spiPins("arduino_mega").find((p) => p.role === "mosi")?.pinId).toBe("d51");
    expect(spiPins("esp32").find((p) => p.role === "sck")?.pinId).toBe("d18");
    expect(spiPins("esp8266").find((p) => p.role === "miso")?.pinId).toBe("d6");
    expect(spiPins("pico").find((p) => p.role === "cs")?.pinId).toBe("gp17");
    expect(spiPins("arduino_nano").find((p) => p.role === "mosi")?.pinId).toBe("d11");
  });

  it("lists analog outputs, marking the real DAC pins", () => {
    const esp = analogOutputPins("esp32");
    expect(esp.filter((p) => p.dac).map((p) => p.pinId).sort()).toEqual(["d25", "d26"]);
    const uno = analogOutputPins("arduino_uno");
    expect(uno.length).toBeGreaterThan(0);
    expect(uno.every((p) => !p.dac)).toBe(true);
    expect(uno.map((p) => p.pinId)).toContain("d9");
  });

  it("gives every board a full SPI set", () => {
    for (const kind of ["arduino_uno", "arduino_mega", "arduino_nano", "esp32", "esp8266", "pico"] as const) {
      const roles = new Set(spiPins(kind).map((p) => p.role));
      expect(roles.has("mosi") && roles.has("miso") && roles.has("sck")).toBe(true);
    }
  });
});
