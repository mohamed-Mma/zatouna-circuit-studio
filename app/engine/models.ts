// ==========================================
// Component Registry — النماذج الكهربائية للمكونات
// Every component kind is described here as a small
// electrical model plus its ratings. Adding a new part
// means adding one entry, never touching the solver.
// ==========================================
import { COMPONENT_CATALOG, type ComponentKind, type PlacedComponent } from "../data/catalog";
import type { ElementKind, ElementRole } from "./types";

export interface ModelElement {
  kind: ElementKind;
  /** pin id (or "@internal") */
  a: string;
  b: string;
  value: number;
  vf?: number;
  rs?: number;
  seriesR?: number;
  label?: string;
  role: ElementRole;
}

export interface ComponentModel {
  /** electrical elements the part contributes to the netlist */
  elements: (c: PlacedComponent) => ModelElement[];
  /** internal zero-ohm connections (rails, closed contacts) */
  shorts?: (c: PlacedComponent) => [string, string][];
  /** absolute maximum supply voltage before the part is destroyed */
  vMax?: number;
  /** minimum supply voltage for the part to work */
  vMin?: number;
  /** maximum current through the part (A) */
  iMax?: number;
  /** maximum dissipation (W) */
  pMax?: number;
  /** nominal supply voltage, used for behaviour text */
  vNom?: number;
  /** nominal current draw (A) */
  iNom?: number;
  /** [positive pin, negative pin] for reverse-polarity detection */
  polarity?: [string, string];
  /** the supply pins a powered module needs */
  supply?: { vcc: string; gnd: string };
  /** passive two-terminal part? */
  passive?: boolean;
}


/** Every GPIO pin gets a weak pull-down so an unconnected pin still has a
 *  reference: without it a branch hanging off a pin has no path to ground and
 *  the nodal matrix is singular (physically: the pin is high-impedance). */
const gpioPulldowns = (kind: ComponentKind, groundPin: string): ModelElement[] => {
  const spec = COMPONENT_CATALOG[kind];
  if (!spec) return [];
  return spec.pins
    .filter((pin) => /^[da]\d+$/.test(pin.id))
    .map((pin) => ({
      kind: "resistor" as const,
      a: pin.id,
      b: groundPin,
      value: 1e6,
      label: `${pin.id} pulldown`,
      role: "passive" as const,
    }));
};

const load = (vcc: string, gnd: string, vNom: number, iNom: number, label: string): ModelElement => ({
  kind: "resistor",
  a: vcc,
  b: gnd,
  value: vNom / iNom,
  label,
  role: "load",
});

const resistor = (value: number, label: string): ModelElement[] => [
  { kind: "resistor", a: "p1", b: "p2", value, label, role: "passive" },
];

const ledModel = (vf: number): ComponentModel => ({
  elements: () => [{ kind: "diode", a: "anode", b: "cathode", value: 0, vf, rs: 12, label: "LED", role: "load" }],
  iMax: 0.035,
  vMax: 6,
  polarity: ["anode", "cathode"],
});

export const COMPONENT_MODELS: Record<ComponentKind, ComponentModel> = {
  battery_pack_blue: {
    elements: () => [
      { kind: "vsource", a: "vcc", b: "gnd", value: 12, seriesR: 0.12, label: "12V pack", role: "source" },
    ],
    vNom: 12,
    iMax: 6,
    polarity: ["vcc", "gnd"],
  },
  battery_9v: {
    elements: () => [
      { kind: "vsource", a: "vcc", b: "gnd", value: 9, seriesR: 1.2, label: "9V battery", role: "source" },
    ],
    vNom: 9,
    iMax: 0.5,
    polarity: ["vcc", "gnd"],
  },
  battery_18650: {
    elements: () => [
      { kind: "vsource", a: "vcc", b: "gnd", value: 7.4, seriesR: 0.18, label: "2S 18650", role: "source" },
    ],
    vNom: 7.4,
    iMax: 4,
    polarity: ["vcc", "gnd"],
  },
  arduino_uno: {
    elements: () => [
      { kind: "vsource", a: "v5", b: "gnd1", value: 5, seriesR: 0.25, label: "Uno 5V rail", role: "source" },
      { kind: "vsource", a: "v33", b: "gnd1", value: 3.3, seriesR: 0.8, label: "Uno 3.3V rail", role: "source" },
      ...gpioPulldowns("arduino_uno", "gnd1"),
    ],
    shorts: () => [
      ["gnd_top", "gnd1"],
      ["gnd1", "gnd2"],
    ],
    vNom: 5,
    iMax: 0.5,
    pMax: 2.5,
  },
  arduino_mega: {
    elements: () => [
      { kind: "vsource", a: "v5", b: "gnd1", value: 5, seriesR: 0.2, label: "Mega 5V rail", role: "source" },
      { kind: "vsource", a: "v33", b: "gnd1", value: 3.3, seriesR: 0.8, label: "Mega 3.3V rail", role: "source" },
      ...gpioPulldowns("arduino_mega", "gnd1"),
    ],
    shorts: () => [
      ["gnd_top", "gnd1"],
      ["gnd1", "gnd2"],
    ],
    vNom: 5,
    iMax: 0.8,
    pMax: 4,
  },
  esp32: {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    elements: (c) => [
      { kind: "vsource", a: "v33", b: "gnd_t", value: 3.3, seriesR: 0.4, label: "ESP32 3V3 rail", role: "source" },
      load("vin", "gnd_b", 5, 0.09, "ESP32 regulator input"),
      ...gpioPulldowns("esp32", "gnd_t"),
    ],
    shorts: () => [["gnd_t", "gnd_b"]],
    vNom: 3.3,
    iMax: 0.25,
    pMax: 0.9,
  },
  esp32_cam: {
    elements: () => [load("v5", "gnd", 5, 0.18, "ESP32-CAM board"), ...gpioPulldowns("esp32_cam", "gnd")],
    supply: { vcc: "v5", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.18,
    iMax: 0.3,
    pMax: 1.5,
    polarity: ["v5", "gnd"],
  },
  l298n: {
    elements: () => [
      load("v12", "gnd", 12, 0.045, "L298N quiescent"),
      { kind: "vsource", a: "v5", b: "gnd", value: 5, seriesR: 0.5, label: "L298N 5V reg", role: "source" },
    ],
    vNom: 12,
    vMin: 5,
    vMax: 35,
    iNom: 0.045,
    iMax: 4,
    pMax: 20,
    polarity: ["v12", "gnd"],
  },
  breadboard: {
    elements: () => [],
    shorts: () => [
      ["tp1", "tp2"],
      ["tp2", "tp3"],
      ["tn1", "tn2"],
      ["tn2", "tn3"],
      ["col1_t1", "col2_t1"],
      ["col2_t1", "col3_t1"],
      ["col1_b1", "col2_b1"],
      ["col2_b1", "col3_b1"],
    ],
  },
  tft_face: {
    elements: () => [load("vcc", "gnd", 5, 0.065, "TFT face")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.065,
    iMax: 0.15,
    pMax: 0.8,
    polarity: ["vcc", "gnd"],
  },
  lcd_i2c: {
    elements: () => [load("vcc", "gnd", 5, 0.03, "LCD I2C")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.03,
    iMax: 0.1,
    pMax: 0.5,
    polarity: ["vcc", "gnd"],
  },
  ultrasonic: {
    elements: () => [load("vcc", "gnd", 5, 0.015, "HC-SR04")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.015,
    iMax: 0.02,
    pMax: 0.11,
    polarity: ["vcc", "gnd"],
  },
  hc05: {
    elements: () => [load("vcc", "gnd", 5, 0.035, "HC-05")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 3.6,
    vMax: 6,
    iNom: 0.035,
    iMax: 0.05,
    pMax: 0.3,
    polarity: ["vcc", "gnd"],
  },
  dc_motor: {
    elements: () => [{ kind: "resistor", a: "pos", b: "neg", value: 30, label: "DC motor", role: "actuator" }],
    vNom: 6,
    vMax: 12,
    iNom: 0.2,
    iMax: 1.2,
    pMax: 3,
    polarity: ["pos", "neg"],
  },
  servo_motor: {
    elements: () => [load("vcc", "gnd", 5, 0.08, "Servo")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.8,
    vMax: 6,
    iNom: 0.08,
    iMax: 0.65,
    pMax: 3.9,
    polarity: ["vcc", "gnd"],
  },
  led_red: ledModel(2.0),
  led_green: ledModel(2.1),
  led_blue: ledModel(3.0),
  rgb_led: {
    elements: () => [
      { kind: "diode", a: "r", b: "gnd", value: 0, vf: 2.0, rs: 12, label: "RGB red", role: "load" },
      { kind: "diode", a: "g", b: "gnd", value: 0, vf: 2.1, rs: 12, label: "RGB green", role: "load" },
      { kind: "diode", a: "b", b: "gnd", value: 0, vf: 3.0, rs: 12, label: "RGB blue", role: "load" },
    ],
    iMax: 0.06,
    vMax: 6,
  },
  resistor_220: { elements: () => resistor(220, "220Ω"), pMax: 0.25, iMax: 1 },
  resistor_1k: { elements: () => resistor(1000, "1kΩ"), pMax: 0.25, iMax: 0.5 },
  resistor_10k: { elements: () => resistor(10000, "10kΩ"), pMax: 0.25, iMax: 0.2 },
  potentiometer: {
    elements: (c) => {
      const r1 = Math.max(1, ((100 - c.sliderValue) / 100) * 1000);
      const r2 = Math.max(1, (c.sliderValue / 100) * 1000);
      return [
        { kind: "resistor", a: "p1", b: "wiper", value: r1, label: "pot upper", role: "passive" },
        { kind: "resistor", a: "wiper", b: "p3", value: r2, label: "pot lower", role: "passive" },
      ];
    },
    pMax: 0.25,
  },
  switch_spdt: {
    elements: () => [],
    shorts: (c) => (c.isOn ? [["common", "p2"]] : [["common", "p1"]]),
  },
  push_button: {
    elements: () => [],
    shorts: (c) => {
      const s: [string, string][] = [
        ["p1a", "p1b"],
        ["p2a", "p2b"],
      ];
      if (c.isOn) s.push(["p1a", "p2a"]);
      return s;
    },
  },
  buzzer: {
    elements: () => [{ kind: "resistor", a: "pos", b: "neg", value: 200, label: "Buzzer", role: "actuator" }],
    vNom: 5,
    vMax: 6,
    iNom: 0.025,
    iMax: 0.04,
    pMax: 0.2,
    polarity: ["pos", "neg"],
  },
  relay_5v: {
    elements: () => [load("vcc", "gnd", 5, 0.07, "Relay coil")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.07,
    iMax: 0.09,
    pMax: 0.5,
    polarity: ["vcc", "gnd"],
  },
  dht11: {
    elements: () => [load("vcc", "gnd", 5, 0.0025, "DHT11")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 3,
    vMax: 5.5,
    iNom: 0.0025,
    iMax: 0.005,
    pMax: 0.03,
    polarity: ["vcc", "gnd"],
  },
  ldr: {
    elements: (c) => [
      {
        kind: "resistor",
        a: "p1",
        b: "p2",
        value: Math.max(400, ((100 - c.sliderValue) / 100) * 50000),
        label: "LDR",
        role: "sensor",
      },
    ],
    pMax: 0.1,
  },
  capacitor: {
    elements: () => [{ kind: "capacitor", a: "p1", b: "p2", value: 100e-6, label: "100µF", role: "passive" }],
    vMax: 25,
    iMax: 2,
    polarity: ["p1", "p2"],
  },
  inductor: {
    elements: () => [{ kind: "inductor", a: "p1", b: "p2", value: 10e-3, label: "10mH", role: "passive" }],
    iMax: 0.5,
    pMax: 0.5,
  },
  diode: {
    elements: () => [{ kind: "diode", a: "anode", b: "cathode", value: 0, vf: 0.7, rs: 0.5, label: "1N4148", role: "load" }],
    iMax: 0.2,
    vMax: 100,
    polarity: ["anode", "cathode"],
  },
  zener_diode: {
    elements: () => [{ kind: "diode", a: "anode", b: "cathode", value: 0, vf: 0.7, rs: 1, label: "Zener 5.1V", role: "load" }],
    iMax: 0.1,
    pMax: 0.5,
    polarity: ["anode", "cathode"],
  },
  transistor_npn: {
    elements: () => [
      { kind: "diode", a: "base", b: "emitter", value: 0, vf: 0.7, rs: 10, label: "BE junction", role: "passive" },
      { kind: "resistor", a: "collector", b: "emitter", value: 100, label: "CE channel", role: "passive" },
    ],
    iMax: 0.8,
    pMax: 0.5,
  },
  opamp: {
    elements: () => [load("vcc", "gnd", 5, 0.005, "LM358 quiescent")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 3,
    vMax: 32,
    iNom: 0.005,
    iMax: 0.04,
    pMax: 0.5,
    polarity: ["vcc", "gnd"],
  },
  voltage_regulator: {
    elements: () => [
      load("vin", "gnd", 12, 0.006, "7805 quiescent"),
      { kind: "vsource", a: "vout", b: "gnd", value: 5, seriesR: 0.4, label: "7805 output", role: "source" },
    ],
    vNom: 5,
    vMin: 7,
    vMax: 35,
    iNom: 0.006,
    iMax: 1,
    pMax: 15,
    polarity: ["vin", "gnd"],
  },
  lcd_16x2: {
    elements: () => [load("vcc", "gnd", 5, 0.025, "LCD 16x2")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.025,
    iMax: 0.05,
    pMax: 0.3,
    polarity: ["vcc", "gnd"],
  },
  oled_096: {
    elements: () => [load("vcc", "gnd", 5, 0.02, "OLED 0.96")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 3.1,
    vMax: 5.5,
    iNom: 0.02,
    iMax: 0.04,
    pMax: 0.2,
    polarity: ["vcc", "gnd"],
  },
  seven_segment: {
    elements: () => [load("vcc", "gnd", 5, 0.04, "Seven segment")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.04,
    iMax: 0.08,
    pMax: 0.4,
    polarity: ["vcc", "gnd"],
  },
  pir: {
    elements: () => [load("vcc", "gnd", 5, 0.05, "PIR HC-SR501")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.05,
    iMax: 0.1,
    pMax: 0.5,
    polarity: ["vcc", "gnd"],
  },
  mpu6050: {
    elements: () => [load("vcc", "gnd", 5, 0.004, "MPU6050")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 3.1,
    vMax: 5.5,
    iNom: 0.004,
    iMax: 0.01,
    pMax: 0.05,
    polarity: ["vcc", "gnd"],
  },
  neopixel: {
    elements: () => [load("vcc", "gnd", 5, 0.06, "WS2812B")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.06,
    iMax: 0.06,
    pMax: 0.3,
    polarity: ["vcc", "gnd"],
  },
  fan: {
    elements: () => [{ kind: "resistor", a: "pos", b: "neg", value: 5 / 0.12, label: "Fan motor", role: "actuator" }],
    vNom: 5,
    vMax: 6,
    iNom: 0.12,
    iMax: 0.2,
    pMax: 0.6,
    polarity: ["pos", "neg"],
  },

  arduino_nano: {
    elements: () => [
      { kind: "vsource", a: "v5", b: "gnd", value: 5, seriesR: 0.3, label: "Nano 5V rail", role: "source" },
      { kind: "vsource", a: "v33", b: "gnd", value: 3.3, seriesR: 0.9, label: "Nano 3.3V rail", role: "source" },
      load("vin", "gnd", 9, 0.02, "Nano regulator input"),
      ...gpioPulldowns("arduino_nano", "gnd"),
    ],
    vNom: 5,
    iMax: 0.5,
    pMax: 1.5,
  },
  esp8266: {
    elements: () => [
      { kind: "vsource", a: "v33", b: "gnd", value: 3.3, seriesR: 0.4, label: "NodeMCU 3V3 rail", role: "source" },
      load("vin", "gnd", 5, 0.08, "NodeMCU regulator input"),
      ...gpioPulldowns("esp8266", "gnd"),
    ],
    vNom: 3.3,
    iMax: 0.25,
    pMax: 0.9,
  },
  pico: {
    elements: () => [
      { kind: "vsource", a: "v33", b: "gnd", value: 3.3, seriesR: 0.3, label: "Pico 3V3 rail", role: "source" },
      load("vsys", "gnd", 5, 0.02, "Pico VSYS input"),
      ...gpioPulldowns("pico", "gnd"),
    ],
    vNom: 3.3,
    iMax: 0.3,
    pMax: 1,
  },
  dht22: {
    elements: () => [load("vcc", "gnd", 5, 0.0015, "DHT22")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 3.3,
    vMax: 6,
    iNom: 0.0015,
    iMax: 0.0025,
    pMax: 0.015,
    polarity: ["vcc", "gnd"],
  },
  ir_sensor: {
    elements: () => [
      load("vcc", "gnd", 5, 0.003, "IR module"),
      { kind: "resistor", a: "out", b: "gnd", value: 100000, label: "IR pull-down", role: "passive" },
    ],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 3.3,
    vMax: 5.5,
    iNom: 0.003,
    iMax: 0.005,
    pMax: 0.025,
    polarity: ["vcc", "gnd"],
  },
  mq2: {
    elements: () => [
      load("vcc", "gnd", 5, 0.15, "MQ-2 heater"),
      { kind: "resistor", a: "aout", b: "gnd", value: 20000, label: "MQ-2 load", role: "sensor" },
    ],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.9,
    vMax: 5.1,
    iNom: 0.15,
    iMax: 0.18,
    pMax: 0.9,
    polarity: ["vcc", "gnd"],
  },
  soil_moisture: {
    elements: () => [
      load("vcc", "gnd", 5, 0.005, "Soil probe"),
      { kind: "resistor", a: "aout", b: "gnd", value: 10000, label: "probe divider", role: "sensor" },
    ],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 3.3,
    vMax: 5.5,
    iNom: 0.005,
    iMax: 0.01,
    pMax: 0.05,
    polarity: ["vcc", "gnd"],
  },
  bmp280: {
    elements: () => [load("vcc", "gnd", 3.3, 0.001, "BMP280")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 3.3,
    vMin: 1.8,
    vMax: 3.6,
    iNom: 0.001,
    iMax: 0.002,
    pMax: 0.007,
    polarity: ["vcc", "gnd"],
  },
  rfid_rc522: {
    elements: () => [load("v33", "gnd", 3.3, 0.026, "RC522")],
    supply: { vcc: "v33", gnd: "gnd" },
    vNom: 3.3,
    vMin: 2.5,
    vMax: 3.6,
    iNom: 0.026,
    iMax: 0.035,
    pMax: 0.12,
    polarity: ["v33", "gnd"],
  },
  mosfet: {
    elements: () => [
      { kind: "resistor", a: "gate", b: "source", value: 10000000, label: "gate leak", role: "passive" },
      { kind: "resistor", a: "drain", b: "source", value: 1000000, label: "off channel", role: "passive" },
    ],
    vMax: 60,
    iMax: 10,
    pMax: 20,
  },
  lcd_20x4: {
    elements: () => [load("vcc", "gnd", 5, 0.03, "LCD 20x4")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.03,
    iMax: 0.05,
    pMax: 0.25,
    polarity: ["vcc", "gnd"],
  },
  dot_matrix: {
    elements: () => [load("vcc", "gnd", 5, 0.16, "MAX7219 matrix")],
    supply: { vcc: "vcc", gnd: "gnd" },
    vNom: 5,
    vMin: 4.5,
    vMax: 5.5,
    iNom: 0.16,
    iMax: 0.33,
    pMax: 1.6,
    polarity: ["vcc", "gnd"],
  },
  resistor_array: {
    elements: () => [1, 3, 5, 7].map((i) => ({
      kind: "resistor" as const,
      a: `p${i}`,
      b: `p${i + 1}`,
      value: 10000,
      label: `array ${(i + 1) / 2}`,
      role: "passive" as const,
    })),
    pMax: 0.5,
  },
  ic_generic: {
    elements: () => [load("dip8", "dip4", 5, 0.005, "DIP-8 IC")],
    vNom: 5,
    vMin: 2,
    vMax: 5.5,
    iNom: 0.005,
    iMax: 0.02,
    pMax: 0.1,
  },
  stepper_motor: {
    elements: () => ["a", "b", "c", "d"].map((phase) => ({
      kind: "resistor" as const,
      a: "vcc",
      b: phase,
      value: 50,
      label: `coil ${phase.toUpperCase()}`,
      role: "actuator" as const,
    })),
    vNom: 5,
    iNom: 0.24,
    iMax: 0.3,
    pMax: 1.5,
  },
  speaker: {
    elements: () => [{ kind: "resistor", a: "p1", b: "p2", value: 8, label: "8Ω coil", role: "actuator" }],
    vNom: 5,
    iNom: 0.25,
    iMax: 0.6,
    pMax: 1,
    polarity: ["p1", "p2"],
  },
};

/** Generic model for user-made parts: a load between their power and ground pins. */
export function customModel(kind: ComponentKind): ComponentModel | undefined {
  const spec = COMPONENT_CATALOG[kind];
  if (!spec) return undefined;
  const power = spec.pins.find((p) => p.type === "power");
  const ground = spec.pins.find((p) => p.type === "ground");
  if (!power || !ground) return undefined;
  const volts = power.voltage ?? 5;
  return {
    elements: () => [load(power.id, ground.id, volts, 0.02, spec.nameEn)],
    supply: { vcc: power.id, gnd: ground.id },
    vNom: volts,
    vMin: volts * 0.8,
    vMax: volts * 1.1,
    iNom: 0.02,
    iMax: 0.05,
    pMax: 0.25,
    polarity: [power.id, ground.id],
  };
}

export function getModel(kind: ComponentKind): ComponentModel | undefined {
  return COMPONENT_MODELS[kind] ?? customModel(kind);
}
