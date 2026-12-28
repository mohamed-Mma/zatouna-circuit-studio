import type { PlacedComponent, Wire } from "./catalog";
// ==========================================
// 3. تجارب ومشروعات جاهزة
// ==========================================
export interface CircuitTemplate {
  id: string;
  title: string;
  badge: string;
  description: string;
  components: PlacedComponent[];
  wires: Wire[];
}

export const TEMPLATES: CircuitTemplate[] = [
  {
    id: "ai_smart_robot",
    title: "1. الروبوت التفاعلي الذكي (مشروعك)",
    badge: "مشروعك المتكامل",
    description:
      "أردوينو ميجا + كاميرا ESP32-CAM + شاشة وجه TFT + حساسات مسافة + بلوتوث HC-05 + درايفر L298N + بطارية 12V.",
    components: [
      { id: "r_batt", kind: "battery_pack_blue", x: 55, y: 55, isOn: true, sliderValue: 50 },
      { id: "r_bt", kind: "hc05", x: 75, y: 205, isOn: true, sliderValue: 50 },
      { id: "r_ard", kind: "arduino_mega", x: 225, y: 185, isOn: true, sliderValue: 50 },
      { id: "r_cam", kind: "esp32_cam", x: 315, y: 40, isOn: true, sliderValue: 50 },
      { id: "r_face", kind: "tft_face", x: 575, y: 180, isOn: true, sliderValue: 50 },
      { id: "r_us_front", kind: "ultrasonic", x: 575, y: 310, isOn: true, sliderValue: 35 },
      { id: "r_us_side", kind: "ultrasonic", x: 575, y: 50, isOn: true, sliderValue: 65 },
      { id: "r_drv", kind: "l298n", x: 285, y: 390, isOn: true, sliderValue: 50 },
      { id: "r_mot", kind: "dc_motor", x: 60, y: 400, isOn: true, sliderValue: 50 },
    ],
    wires: [
      { id: "rw1", fromCompId: "r_batt", fromPinId: "vcc", toCompId: "r_drv", toPinId: "v12", color: "#ef4444" },
      { id: "rw2", fromCompId: "r_batt", fromPinId: "gnd", toCompId: "r_drv", toPinId: "gnd", color: "#1e293b" },
      { id: "rw3", fromCompId: "r_drv", fromPinId: "out1", toCompId: "r_mot", toPinId: "pos", color: "#f97316" },
      { id: "rw4", fromCompId: "r_drv", fromPinId: "out2", toCompId: "r_mot", toPinId: "neg", color: "#2563eb" },
      { id: "rw5", fromCompId: "r_ard", fromPinId: "v5", toCompId: "r_cam", toPinId: "v5", color: "#ef4444" },
      { id: "rw6", fromCompId: "r_ard", fromPinId: "gnd_top", toCompId: "r_cam", toPinId: "gnd", color: "#1e293b" },
      { id: "rw7", fromCompId: "r_ard", fromPinId: "v5", toCompId: "r_face", toPinId: "vcc", color: "#ef4444" },
      { id: "rw8", fromCompId: "r_ard", fromPinId: "gnd1", toCompId: "r_face", toPinId: "gnd", color: "#1e293b" },
      { id: "rw9", fromCompId: "r_ard", fromPinId: "v5", toCompId: "r_bt", toPinId: "vcc", color: "#ef4444" },
      { id: "rw10", fromCompId: "r_ard", fromPinId: "gnd2", toCompId: "r_bt", toPinId: "gnd", color: "#1e293b" },
      { id: "rw11", fromCompId: "r_ard", fromPinId: "tx1", toCompId: "r_bt", toPinId: "rxd", color: "#a855f7" },
      { id: "rw12", fromCompId: "r_ard", fromPinId: "rx1", toCompId: "r_bt", toPinId: "txd", color: "#2563eb" },
      { id: "rw13", fromCompId: "r_ard", fromPinId: "v5", toCompId: "r_us_front", toPinId: "vcc", color: "#f97316" },
      { id: "rw14", fromCompId: "r_ard", fromPinId: "gnd1", toCompId: "r_us_front", toPinId: "gnd", color: "#1e293b" },
      { id: "rw15", fromCompId: "r_ard", fromPinId: "d9", toCompId: "r_us_front", toPinId: "trig", color: "#eab308" },
      { id: "rw16", fromCompId: "r_ard", fromPinId: "d10", toCompId: "r_us_front", toPinId: "echo", color: "#16a34a" },
      { id: "rw17", fromCompId: "r_ard", fromPinId: "v5", toCompId: "r_us_side", toPinId: "vcc", color: "#f97316" },
      { id: "rw18", fromCompId: "r_ard", fromPinId: "gnd_top", toCompId: "r_us_side", toPinId: "gnd", color: "#1e293b" },
    ],
  },
  {
    id: "basic_led",
    title: "2. دائرة LED آمنة بمفتاح 3 أطراف",
    badge: "مبتدئ",
    description: "بطارية 9V + مفتاح SPDT + مقاومة 220Ω + ليد أحمر.",
    components: [
      { id: "c1", kind: "battery_9v", x: 90, y: 190, isOn: true, sliderValue: 50 },
      { id: "c2", kind: "switch_spdt", x: 260, y: 95, isOn: true, sliderValue: 50 },
      { id: "c3", kind: "resistor_220", x: 430, y: 110, isOn: true, sliderValue: 50 },
      { id: "c4", kind: "led_red", x: 630, y: 205, isOn: true, sliderValue: 50 },
    ],
    wires: [
      { id: "w1", fromCompId: "c1", fromPinId: "vcc", toCompId: "c2", toPinId: "common", color: "#ef4444" },
      { id: "w2", fromCompId: "c2", fromPinId: "p2", toCompId: "c3", toPinId: "p1", color: "#f97316" },
      { id: "w3", fromCompId: "c3", fromPinId: "p2", toCompId: "c4", toPinId: "anode", color: "#16a34a" },
      { id: "w4", fromCompId: "c4", fromPinId: "cathode", toCompId: "c1", toPinId: "gnd", color: "#1e293b" },
    ],
  },
  {
    id: "arduino_ultrasonic_lcd",
    title: "3. نظام قياس المسافة بالأردوينو والشاشة",
    badge: "واقعي",
    description: "Arduino Uno + حساس HC-SR04 + شاشة LCD I2C.",
    components: [
      { id: "c1", kind: "arduino_uno", x: 90, y: 185, isOn: true, sliderValue: 50 },
      { id: "c2", kind: "ultrasonic", x: 410, y: 75, isOn: true, sliderValue: 35 },
      { id: "c3", kind: "lcd_i2c", x: 405, y: 245, isOn: true, sliderValue: 50 },
    ],
    wires: [
      { id: "w1", fromCompId: "c1", fromPinId: "v5", toCompId: "c2", toPinId: "vcc", color: "#ef4444" },
      { id: "w2", fromCompId: "c1", fromPinId: "d9", toCompId: "c2", toPinId: "trig", color: "#eab308" },
      { id: "w3", fromCompId: "c1", fromPinId: "d10", toCompId: "c2", toPinId: "echo", color: "#16a34a" },
      { id: "w4", fromCompId: "c1", fromPinId: "gnd1", toCompId: "c2", toPinId: "gnd", color: "#1e293b" },
      { id: "w5", fromCompId: "c1", fromPinId: "v5", toCompId: "c3", toPinId: "vcc", color: "#ef4444" },
      { id: "w6", fromCompId: "c1", fromPinId: "gnd2", toCompId: "c3", toPinId: "gnd", color: "#1e293b" },
      { id: "w7", fromCompId: "c1", fromPinId: "a4", toCompId: "c3", toPinId: "sda", color: "#2563eb" },
      { id: "w8", fromCompId: "c1", fromPinId: "a5", toCompId: "c3", toPinId: "scl", color: "#a855f7" },
    ],
  },
];

export const WIRE_COLORS = [
  { name: "أحمر (VCC)", hex: "#ef4444" },
  { name: "أسود (GND)", hex: "#1e293b" },
  { name: "أخضر (إشارة)", hex: "#16a34a" },
  { name: "أصفر (Trig/PWM)", hex: "#eab308" },
  { name: "برتقالي", hex: "#f97316" },
  { name: "أزرق (SDA/Echo)", hex: "#2563eb" },
  { name: "بنفسجي (SCL/UART)", hex: "#a855f7" },
];
