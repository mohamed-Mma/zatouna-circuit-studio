// ==========================================
// 3D Component Dimensions — أبعاد المكونات الحقيقية
// Real physical sizes in millimetres, taken from part datasheets / vendor drawings.
// The 2D canvas works in "canvas pixels"; the 3D view renders millimetres, so the
// canvas is scaled with a single factor calibrated on the Arduino Uno:
// 248 canvas px ↔ 68.6 mm  →  0.2766 mm/px, rounded to 0.28.
// ==========================================

import { COMPONENT_CATALOG, type ComponentKind } from "../data/catalog";

/** canvas pixels → millimetres (calibrated on the Arduino Uno R3 outline) */
export const MM_PER_PX = 0.28;

export interface Dim3 {
  /** footprint width (mm), along the canvas x axis */
  w: number;
  /** footprint depth (mm), along the canvas y axis */
  d: number;
  /** physical height above the board (mm) */
  h: number;
  /** short physical note shown in the viewer legend */
  note?: string;
}

const DIMS: Record<ComponentKind, Dim3> = {
  arduino_uno: { w: 68.6, d: 53.4, h: 15, note: "Uno R3 outline, USB + barrel jack on the long edge" },
  arduino_mega: { w: 101.6, d: 53.3, h: 15, note: "Mega 2560 outline" },
  esp32: { w: 25.4, d: 48, h: 6, note: "DevKitC-32 footprint" },
  esp32_cam: { w: 27, d: 40.5, h: 12, note: "board + camera stack" },
  breadboard: { w: 84, d: 55, h: 8.5, note: "400-point half breadboard" },
  l298n: { w: 43, d: 43, h: 27, note: "module with heatsink" },
  battery_pack_blue: { w: 70, d: 58, h: 20, note: "3S pack, PVC wrapped" },
  battery_9v: { w: 26.5, d: 17.5, h: 48.5, note: "PP3 cell standing" },
  battery_18650: { w: 65, d: 36, h: 19, note: "two 18650 in a holder" },
  tft_face: { w: 50, d: 36, h: 5, note: "2.4–2.8\" TFT shield" },
  lcd_i2c: { w: 80, d: 36, h: 12, note: "1602 with I2C backpack" },
  lcd_16x2: { w: 80, d: 36, h: 10, note: "1602 bare" },
  oled_096: { w: 27, d: 27, h: 4, note: "0.96\" SSD1306 module" },
  seven_segment: { w: 19, d: 12.7, h: 8, note: "0.56\" single digit" },
  ultrasonic: { w: 45, d: 20, h: 15, note: "HC-SR04 with transducers" },
  hc05: { w: 26.9, d: 13, h: 2, note: "HC-05 module, pins underneath" },
  dht11: { w: 12, d: 15.5, h: 5.5, note: "4-pin package" },
  ldr: { w: 5, d: 4, h: 2, note: "5 mm photoresistor" },
  pir: { w: 32, d: 24, h: 25, note: "HC-SR501 with dome" },
  mpu6050: { w: 21, d: 16, h: 3, note: "GY-521 module" },
  dc_motor: { w: 70, d: 22, h: 18, note: "geared motor body without shaft" },
  servo_motor: { w: 22.8, d: 12.2, h: 22.5, note: "SG90 including horn" },
  fan: { w: 40, d: 40, h: 10, note: "40 mm fan" },
  led_red: { w: 5, d: 5, h: 8.6, note: "5 mm T-1¾" },
  led_green: { w: 5, d: 5, h: 8.6, note: "5 mm T-1¾" },
  led_blue: { w: 5, d: 5, h: 8.6, note: "5 mm T-1¾" },
  rgb_led: { w: 5, d: 5, h: 8.6, note: "5 mm common-cathode RGB" },
  neopixel: { w: 50, d: 10, h: 3, note: "8-pixel stick" },
  resistor_220: { w: 6.3, d: 2.3, h: 2.3, note: "axial ¼ W, body only" },
  resistor_1k: { w: 6.3, d: 2.3, h: 2.3, note: "axial ¼ W, body only" },
  resistor_10k: { w: 6.3, d: 2.3, h: 2.3, note: "axial ¼ W, body only" },
  potentiometer: { w: 12, d: 12, h: 10, note: "RV09 with knob" },
  switch_spdt: { w: 12.7, d: 6.9, h: 6.5, note: "SS-12D00 slide switch" },
  push_button: { w: 6, d: 6, h: 5, note: "6 mm tactile" },
  buzzer: { w: 12, d: 12, h: 9.5, note: "12 mm active buzzer" },
  relay_5v: { w: 43, d: 26, h: 19, note: "1-channel relay module" },
  capacitor: { w: 6.3, d: 6.3, h: 11, note: "radial electrolytic, can" },
  inductor: { w: 10, d: 10, h: 12, note: "radial choke" },
  diode: { w: 4.3, d: 1.85, h: 1.85, note: "DO-35 axial" },
  zener_diode: { w: 4.3, d: 1.85, h: 1.85, note: "DO-35 axial" },
  transistor_npn: { w: 4.7, d: 4.1, h: 5.3, note: "TO-92" },
  opamp: { w: 9.8, d: 6.4, h: 3.3, note: "DIP-8" },
  voltage_regulator: { w: 10.2, d: 4.6, h: 9.9, note: "TO-220 standing" },
  arduino_nano: { w: 45, d: 18, h: 8, note: "Nano outline, mini-USB on the short edge" },
  esp8266: { w: 49, d: 25.5, h: 8, note: "NodeMCU v3 with antenna overhang" },
  pico: { w: 51, d: 21, h: 5, note: "Pico 2.54 mm castellations" },
  dht22: { w: 15.1, d: 25, h: 7.7, note: "4-pin housing" },
  ir_sensor: { w: 32, d: 14, h: 10, note: "LM393 module with emitter pair" },
  mq2: { w: 32, d: 22, h: 15, note: "module with can sensor" },
  soil_moisture: { w: 20, d: 60, h: 8, note: "probe fork adds 40 mm" },
  bmp280: { w: 15, d: 12, h: 3, note: "GY-BME280 style module" },
  rfid_rc522: { w: 40, d: 40, h: 6, note: "13.56 MHz antenna board" },
  mosfet: { w: 10, d: 4.5, h: 15, note: "TO-220 standing" },
  lcd_20x4: { w: 98, d: 60, h: 12, note: "2004 module with I2C backpack" },
  dot_matrix: { w: 32, d: 32, h: 8, note: "MAX7219 8x8 module" },
  resistor_array: { w: 12.7, d: 6.4, h: 3, note: "DIP-8 resistor network" },
  ic_generic: { w: 9.8, d: 6.4, h: 3.3, note: "DIP-8 socket" },
  stepper_motor: { w: 28, d: 28, h: 20, note: "28BYJ-48 body" },
  speaker: { w: 40, d: 40, h: 12, note: "40 mm 8Ω driver" },


};

/** Real millimetre dimensions for a part, falling back to its canvas outline. */
export function dimsOf(kind: ComponentKind): Dim3 {
  const known = DIMS[kind];
  if (known) return known;
  const spec = COMPONENT_CATALOG[kind];
  return {
    w: Math.round(spec.width * MM_PER_PX * 10) / 10,
    d: Math.round(spec.height * MM_PER_PX * 10) / 10,
    h: 5,
    note: "estimated from the canvas outline",
  };
}

/** Every kind that has a datasheet-backed entry (used by the tests and the legend). */
export function knownDims(): ComponentKind[] {
  return Object.keys(DIMS) as ComponentKind[];
}

/** Canvas-space point (component position + pin offset) → world millimetres. */
export function worldFromCanvas(
  comp: { x: number; y: number; kind: ComponentKind },
  pinLocal?: { x: number; y: number }
): { x: number; z: number } {
  const spec = COMPONENT_CATALOG[comp.kind];
  const px = comp.x + (pinLocal ? pinLocal.x - spec.width / 2 : 0);
  const py = comp.y + (pinLocal ? pinLocal.y - spec.height / 2 : 0);
  return { x: px * MM_PER_PX, z: py * MM_PER_PX };
}
