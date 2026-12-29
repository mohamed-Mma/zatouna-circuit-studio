import { describe, expect, it } from "vitest";
import { generateCode, BOARD_PROFILES } from "../../app/engine/codegen";
import type { ComponentKind, PlacedComponent, Wire } from "../../app/data/catalog";

const comp = (id: string, kind: ComponentKind, extra: Partial<PlacedComponent> = {}): PlacedComponent => ({
  id,
  kind,
  x: 0,
  y: 0,
  isOn: true,
  sliderValue: 50,
  ...extra,
});
const wire = (a: [string, string], b: [string, string]): Wire => ({
  id: `w_${a.join("")}_${b.join("")}`,
  fromCompId: a[0],
  fromPinId: a[1],
  toCompId: b[0],
  toPinId: b[1],
  color: "#fff",
});

describe("board profiles", () => {
  it("describes each board's digital, PWM, analog and bus pins", () => {
    expect(BOARD_PROFILES.uno.pwm).toContain("d9");
    expect(BOARD_PROFILES.uno.analog).toContain("a0");
    expect(BOARD_PROFILES.mega.i2c.sda).toBe("sda20");
    expect(BOARD_PROFILES.esp32.logicVolts).toBe(3.3);
    expect(Object.keys(BOARD_PROFILES)).toHaveLength(6);
  });
});

describe("code generation from wiring", () => {
  it("blinks an LED wired through a resistor", () => {
    const components = [comp("u", "arduino_uno"), comp("r", "resistor_220"), comp("l", "led_red")];
    const wires = [
      wire(["u", "d9"], ["r", "p1"]),
      wire(["r", "p2"], ["l", "anode"]),
      wire(["l", "cathode"], ["u", "gnd1"]),
    ];
    const gen = generateCode(components, wires);
    expect(gen.board).toBe("uno");
    expect(gen.code).toContain("pinMode(LED_RED_2_PIN, OUTPUT)");
    expect(gen.code).toContain("digitalWrite(LED_RED_2_PIN, HIGH)");
    expect(gen.code).toContain("Serial.begin(9600)");
    expect(gen.pinMap[0]).toMatchObject({ compId: "l", role: "digital-output", pinId: "d9" });
    expect(gen.warnings).toHaveLength(0);
  });

  it("reads a distance sensor with trig and echo", () => {
    const components = [comp("u", "arduino_uno"), comp("s", "ultrasonic")];
    const wires = [
      wire(["u", "v5"], ["s", "vcc"]),
      wire(["u", "gnd1"], ["s", "gnd"]),
      wire(["u", "d9"], ["s", "trig"]),
      wire(["u", "d10"], ["s", "echo"]),
    ];
    const gen = generateCode(components, wires);
    expect(gen.code).toContain("pulseIn(10, HIGH, 30000)");
    expect(gen.functions).toContain("readDistanceCm");
    expect(gen.code).toContain("readDistanceCm()");
  });

  it("adds the Servo library and warns when the pin is not PWM", () => {
    const components = [comp("u", "arduino_uno"), comp("s", "servo_motor")];
    const wires = [
      wire(["u", "d7"], ["s", "sig"]),
      wire(["u", "v5"], ["s", "vcc"]),
      wire(["u", "gnd1"], ["s", "gnd"]),
    ];
    const gen = generateCode(components, wires);
    expect(gen.libraries).toContain("Servo");
    expect(gen.code).toContain("attach(");
    expect(gen.warnings.some((w) => w.code === "pin-not-pwm")).toBe(true);
  });

  it("drives an I2C display with Wire", () => {
    const components = [comp("u", "arduino_uno"), comp("d", "lcd_i2c")];
    const wires = [
      wire(["u", "v5"], ["d", "vcc"]),
      wire(["u", "gnd1"], ["d", "gnd"]),
      wire(["u", "a4"], ["d", "sda"]),
      wire(["u", "a5"], ["d", "scl"]),
    ];
    const gen = generateCode(components, wires);
    expect(gen.libraries).toContain("Wire");
    expect(gen.libraries).toContain("LiquidCrystal_I2C");
    expect(gen.code).toContain("Wire.begin()");
    expect(gen.warnings.some((w) => w.code === "pin-not-i2c")).toBe(false);
  });

  it("flags I2C on the wrong pins", () => {
    const components = [comp("u", "arduino_uno"), comp("o", "oled_096")];
    const wires = [wire(["u", "d9"], ["o", "sda"]), wire(["u", "d10"], ["o", "scl"])];
    const gen = generateCode(components, wires);
    expect(gen.warnings.some((w) => w.code === "pin-not-i2c")).toBe(true);
  });

  it("reads a potentiometer on an analog pin and warns on a digital one", () => {
    const good = [comp("u", "arduino_uno"), comp("p", "potentiometer")];
    const goodWires = [wire(["u", "a0"], ["p", "wiper"])];
    expect(generateCode(good, goodWires).warnings).toHaveLength(0);
    expect(generateCode(good, goodWires).code).toContain("analogRead(POTENTIOMETER_1_PIN)");
    expect(generateCode(good, goodWires).code).toContain("= A0;");

    const badWires = [wire(["u", "d8"], ["p", "wiper"])];
    expect(generateCode(good, badWires).warnings.some((w) => w.code === "pin-not-analog")).toBe(true);
  });

  it("uses INPUT_PULLUP for a button", () => {
    const components = [comp("u", "arduino_uno"), comp("b", "push_button")];
    const wires = [wire(["u", "d2"], ["b", "p1a"]), wire(["b", "p2a"], ["u", "gnd1"])];
    const gen = generateCode(components, wires);
    expect(gen.code).toContain("INPUT_PULLUP");
    expect(gen.code).toContain("digitalRead(PUSH_BUTTON_1_PIN)");
    expect(gen.code).toContain("= 2;");
  });

  it("targets the ESP32 profile on request", () => {
    const components = [comp("e", "esp32"), comp("l", "led_red")];
    const wires = [wire(["e", "d2"], ["l", "anode"]), wire(["l", "cathode"], ["e", "gnd_t"])];
    const gen = generateCode(components, wires);
    expect(gen.board).toBe("esp32");
    expect(gen.code).toContain("ESP32 DevKit");
    expect(gen.pinMap[0].codePin).toBe("2");
  });

  it("warns when there is no board in the project", () => {
    const components = [comp("l", "led_red")];
    const gen = generateCode(components, []);
    expect(gen.warnings.some((w) => w.code === "no-board")).toBe(true);
    expect(gen.code).toContain("Arduino Uno");
  });

  it("leaves a marked placeholder for parts that need custom code", () => {
    const components = [comp("u", "arduino_uno"), comp("s", "seven_segment")];
    const wires = [wire(["u", "d9"], ["s", "a"])];
    const gen = generateCode(components, wires);
    expect(gen.warnings.some((w) => w.code === "unsupported-part")).toBe(true);
    expect(gen.code).toContain("add your own code here");
  });

  it("returns an .ino file with the sketch", () => {
    const gen = generateCode([comp("u", "arduino_uno")], []);
    expect(gen.files).toHaveLength(1);
    expect(gen.files[0].name.endsWith(".ino")).toBe(true);
    expect(gen.files[0].content).toContain("void setup()");
    expect(gen.files[0].content).toContain("void loop()");
  });
});
