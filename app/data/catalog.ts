// ==========================================
// 1. أنواع البيانات الهندسية (TypeScript Types)
// ==========================================
export type ComponentKind =
  | "battery_pack_blue"
  | "battery_9v"
  | "battery_18650"
  | "arduino_mega"
  | "arduino_uno"
  | "esp32_cam"
  | "esp32"
  | "l298n"
  | "breadboard"
  | "tft_face"
  | "lcd_i2c"
  | "ultrasonic"
  | "hc05"
  | "dc_motor"
  | "servo_motor"
  | "led_red"
  | "led_green"
  | "led_blue"
  | "rgb_led"
  | "resistor_220"
  | "resistor_1k"
  | "resistor_10k"
  | "potentiometer"
  | "switch_spdt"
  | "push_button"
  | "buzzer"
  | "relay_5v"
  | "dht11"
  | "ldr"
  | "capacitor"
  | "inductor"
  | "diode"
  | "zener_diode"
  | "transistor_npn"
  | "opamp"
  | "voltage_regulator"
  | "lcd_16x2"
  | "oled_096"
  | "seven_segment"
  | "pir"
  | "mpu6050"
  | "neopixel"
  | "fan"
  | "arduino_nano"
  | "esp8266"
  | "pico"
  | "dht22"
  | "ir_sensor"
  | "mq2"
  | "soil_moisture"
  | "bmp280"
  | "rfid_rc522"
  | "mosfet"
  | "lcd_20x4"
  | "dot_matrix"
  | "resistor_array"
  | "ic_generic"
  | "stepper_motor"
  | "speaker";

export type CategoryType = "all" | "power" | "mcu" | "output" | "control" | "sensor";

export interface PinDef {
  id: string;
  label: string;
  description: string;
  x: number;
  y: number;
  type: "power" | "ground" | "signal" | "passive";
  voltage?: number;
}

export interface ComponentSpec {
  kind: ComponentKind;
  nameAr: string;
  nameEn: string;
  category: Exclude<CategoryType, "all">;
  width: number;
  height: number;
  pins: PinDef[];
  xrayTitle: string;
  xrayDescription: string;
  xraySpecs: { label: string; value: string }[];
  /** direct datasheet URL when one is known; otherwise the UI offers a search */
  datasheet?: string;
  internalLayers: string[];
}

export interface PlacedComponent {
  id: string;
  kind: ComponentKind;
  x: number;
  y: number;
  isOn: boolean;
  sliderValue: number;
  /** rotation in degrees, multiples of 90 */
  rotation?: number;
  flippedH?: boolean;
  flippedV?: boolean;
  /** components sharing a group id move together */
  groupId?: string;
  locked?: boolean;
  hidden?: boolean;
}

export interface Wire {
  id: string;
  fromCompId: string;
  fromPinId: string;
  toCompId: string;
  toPinId: string;
  color: string;
}

export interface SimResult {
  powered: boolean;
  voltage: number;
  currentMa: number;
  burned: boolean;
  statusText: string;
  extraValue?: string;
}

// ==========================================
// 2. مكتبة الخامات الواقعية (3D Depth & True Pinout)
// ==========================================
export const COMPONENT_CATALOG: Record<ComponentKind, ComponentSpec> = {
  battery_pack_blue: {
    kind: "battery_pack_blue",
    nameAr: "حزمة بطاريات ليثيوم 12V",
    nameEn: "Blue 3S Li-Ion Pack",
    category: "power",
    width: 138,
    height: 100,
    pins: [
      { id: "vcc", label: "+12V (Red)", description: "القطب الموجب (+12V DC)", x: 128, y: 34, type: "power", voltage: 12 },
      { id: "gnd", label: "GND (Black)", description: "القطب السالب الأرضي (0V)", x: 128, y: 66, type: "ground", voltage: 0 },
    ],
    xrayTitle: "حزمة بطاريات ليثيوم أيون 3S المغلفة بالـ PVC الأزرق",
    xrayDescription:
      "3 خلايا 18650 على التوالي مع دائرة حماية BMS تمنع الشحن الزائد أو التفريغ العميق وتوفر تياراً عالياً للمحركات.",
    xraySpecs: [
      { label: "الجهد", value: "11.1V - 12.6V" },
      { label: "الحماية", value: "BMS Board" },
      { label: "الاستخدام", value: "روبوتات 4WD و L298N" },
    ],
    internalLayers: [
      "3 خلايا 18650 متصلة على التوالي",
      "دائرة حماية BMS مدمجة",
      "غلاف عازل حراري أزرق سميك",
    ],
  },
  battery_9v: {
    kind: "battery_9v",
    nameAr: "بطارية 9 فولت",
    nameEn: "9V Alkaline Battery",
    category: "power",
    width: 106,
    height: 152,
    pins: [
      { id: "vcc", label: "+9V (Pos)", description: "القطب الموجب الدائري الصغير (+9V)", x: 36, y: 12, type: "power", voltage: 9 },
      { id: "gnd", label: "GND (Neg)", description: "القطب السالب السداسي الكبير (GND)", x: 70, y: 12, type: "ground", voltage: 0 },
    ],
    xrayTitle: "بطارية قلوية 9V (6LR61)",
    xrayDescription:
      "تتكون من 6 خلايا 1.5V على التوالي. الموجب دائري صغير والسالب سداسي أكبر لمنع عكس الكبسولة في الحقيقة.",
    xraySpecs: [
      { label: "الجهد", value: "9.0V DC" },
      { label: "السعة", value: "550 mAh" },
    ],
    internalLayers: ["6 خلايا LR61 متتالية", "غلاف معدني عازل", "أقطاب كبس قياسية"],
  },
  battery_18650: {
    kind: "battery_18650",
    nameAr: "حامل بطاريتين 18650",
    nameEn: "Dual 18650 Pack (7.4V)",
    category: "power",
    width: 144,
    height: 98,
    pins: [
      { id: "vcc", label: "+7.4V (Red)", description: "سلك الموجب الأحمر (+7.4V)", x: 134, y: 34, type: "power", voltage: 7.4 },
      { id: "gnd", label: "GND (Black)", description: "سلك السالب الأسود (GND)", x: 134, y: 64, type: "ground", voltage: 0 },
    ],
    xrayTitle: "حامل بطاريتين 18650 Li-Ion",
    xrayDescription: "يعطي جهداً مستقراً 7.4V وتياراً عالياً لتشغيل درايفر المحركات والأردوينو.",
    xraySpecs: [
      { label: "الجهد", value: "7.4V DC" },
      { label: "السعة", value: "2200 mAh" },
    ],
    internalLayers: ["خليتان 18650 على التوالي", "حامل بلاستيكي بنوابض نحاسية", "أسلاك خروج حمراء وسوداء"],
  },
  arduino_mega: {
    kind: "arduino_mega",
    nameAr: "أردوينو ميجا 2560",
    nameEn: "Arduino Mega 2560 R3",
    category: "mcu",
    width: 290,
    height: 182,
    pins: [
      { id: "gnd_top", label: "GND", description: "أرضي علوي (Ground)", x: 98, y: 15, type: "ground", voltage: 0 },
      { id: "d13", label: "D13 (LED)", description: "منفذ رقمي 13", x: 111, y: 15, type: "power", voltage: 5 },
      { id: "d12", label: "D12", description: "منفذ رقمي 12", x: 124, y: 15, type: "power", voltage: 5 },
      { id: "d11", label: "~D11 (PWM)", description: "منفذ رقمي 11 PWM", x: 137, y: 15, type: "power", voltage: 5 },
      { id: "d10", label: "~D10 (PWM)", description: "منفذ رقمي 10 PWM", x: 150, y: 15, type: "power", voltage: 5 },
      { id: "d9", label: "~D9 (PWM)", description: "منفذ رقمي 9 PWM", x: 163, y: 15, type: "power", voltage: 5 },
      { id: "d8", label: "D8", description: "منفذ رقمي 8", x: 176, y: 15, type: "power", voltage: 5 },
      { id: "tx1", label: "TX1 (18)", description: "منفذ تسلسلي Serial1 TX", x: 205, y: 15, type: "signal" },
      { id: "rx1", label: "RX1 (19)", description: "منفذ تسلسلي Serial1 RX", x: 218, y: 15, type: "signal" },
      { id: "sda20", label: "SDA (20)", description: "خط بيانات I2C SDA", x: 231, y: 15, type: "signal" },
      { id: "scl21", label: "SCL (21)", description: "خط ساعة I2C SCL", x: 244, y: 15, type: "signal" },
      { id: "v33", label: "3.3V", description: "مخرج 3.3 فولت", x: 86, y: 167, type: "power", voltage: 3.3 },
      { id: "v5", label: "5V", description: "مخرج 5 فولت لتغذية الحساسات والشاشات", x: 99, y: 167, type: "power", voltage: 5 },
      { id: "gnd1", label: "GND", description: "طرف أرضي 1", x: 112, y: 167, type: "ground", voltage: 0 },
      { id: "gnd2", label: "GND", description: "طرف أرضي 2", x: 125, y: 167, type: "ground", voltage: 0 },
      { id: "vin", label: "VIN", description: "مدخل تغذية 7V - 12V", x: 138, y: 167, type: "passive" },
      { id: "a0", label: "A0", description: "مدخل تناظري A0", x: 158, y: 167, type: "signal" },
      { id: "a1", label: "A1", description: "مدخل تناظري A1", x: 171, y: 167, type: "signal" },
      { id: "a2", label: "A2", description: "مدخل تناظري A2", x: 184, y: 167, type: "signal" },
      { id: "d50", label: "D50", description: "رقمي D50", x: 282, y: 34, type: "signal" },
      { id: "d51", label: "D51", description: "رقمي D51", x: 282, y: 50, type: "signal" },
      { id: "d52", label: "D52", description: "رقمي D52", x: 282, y: 66, type: "signal" },
      { id: "d53", label: "D53", description: "رقمي D53", x: 282, y: 82, type: "signal" },
    ],
    xrayTitle: "لوحة Arduino Mega 2560 R3 (متحكم الروبوتات المتقدمة)",
    xrayDescription:
      "تضم معالج ATmega2560 بذاكرة 256KB و 54 منفذاً رقمياً و 4 منافذ Serial مستقلة لتشغيل كاميرا، شاشة، بلوتوث، وحساسات متعددة في آنٍ واحد.",
    xraySpecs: [
      { label: "المعالج", value: "ATmega2560 (16MHz)" },
      { label: "المنافذ الرقمية", value: "54 بن (15 PWM)" },
      { label: "المنافذ التناظرية", value: "16 بن (A0 - A15)" },
    ],
    internalLayers: [
      "بوردة FR4 زرقاء بطبقة نحاسية سميكة",
      "معالج ATmega2560 مربع بـ 100 رجل",
      "منفذ USB Type-B وزر Reset",
    ],
  },
  arduino_uno: {
    kind: "arduino_uno",
    nameAr: "أردوينو أونو R3",
    nameEn: "Arduino Uno R3",
    category: "mcu",
    width: 248,
    height: 174,
    pins: [
      { id: "gnd_top", label: "GND", description: "أرضي علوي", x: 105, y: 15, type: "ground", voltage: 0 },
      { id: "d13", label: "D13 (LED)", description: "منفذ رقمي 13", x: 117, y: 15, type: "power", voltage: 5 },
      { id: "d12", label: "D12", description: "منفذ رقمي 12", x: 129, y: 15, type: "power", voltage: 5 },
      { id: "d11", label: "~D11 (PWM)", description: "منفذ رقمي 11 PWM", x: 141, y: 15, type: "power", voltage: 5 },
      { id: "d10", label: "~D10 (PWM)", description: "منفذ رقمي 10 PWM", x: 153, y: 15, type: "power", voltage: 5 },
      { id: "d9", label: "~D9 (PWM)", description: "منفذ رقمي 9 PWM", x: 165, y: 15, type: "power", voltage: 5 },
      { id: "d8", label: "D8", description: "منفذ رقمي 8", x: 177, y: 15, type: "power", voltage: 5 },
      { id: "d7", label: "D7", description: "منفذ رقمي 7", x: 191, y: 15, type: "power", voltage: 5 },
      { id: "v33", label: "3.3V", description: "مخرج 3.3 فولت", x: 90, y: 159, type: "power", voltage: 3.3 },
      { id: "v5", label: "5V", description: "مخرج 5 فولت", x: 102, y: 159, type: "power", voltage: 5 },
      { id: "gnd1", label: "GND", description: "أرضي 1", x: 114, y: 159, type: "ground", voltage: 0 },
      { id: "gnd2", label: "GND", description: "أرضي 2", x: 126, y: 159, type: "ground", voltage: 0 },
      { id: "vin", label: "VIN", description: "مدخل تغذية 7V - 12V", x: 138, y: 159, type: "passive" },
      { id: "a0", label: "A0", description: "مدخل تناظري A0", x: 158, y: 159, type: "signal" },
      { id: "a4", label: "A4 (SDA)", description: "مدخل تناظري A4 / I2C SDA", x: 206, y: 159, type: "signal" },
      { id: "a5", label: "A5 (SCL)", description: "مدخل تناظري A5 / I2C SCL", x: 218, y: 159, type: "signal" },
    ],
    xrayTitle: "لوحة Arduino Uno R3 القياسية",
    xrayDescription: "متحكم ATmega328P مثالي للتجارب السريعة وتعلم أساسيات التحكم الرقمي والتناظري و I2C.",
    xraySpecs: [
      { label: "المعالج", value: "ATmega328P-PU" },
      { label: "الجهد", value: "5V Logic" },
      { label: "I2C", value: "A4 (SDA) / A5 (SCL)" },
    ],
    internalLayers: ["شريحة ATmega328P", "منظم جهد 5V/3.3V", "كريستالة 16MHz"],
  },
  esp32_cam: {
    kind: "esp32_cam",
    nameAr: "كاميرا ESP32-CAM",
    nameEn: "ESP32-CAM OV2640",
    category: "mcu",
    width: 108,
    height: 124,
    pins: [
      { id: "v5", label: "5V", description: "مدخل طاقة 5 فولت", x: 26, y: 114, type: "passive" },
      { id: "gnd", label: "GND", description: "الطرف الأرضي", x: 44, y: 114, type: "passive" },
      { id: "rx", label: "U0R (RX)", description: "استقبال البيانات UART RX", x: 62, y: 114, type: "signal" },
      { id: "tx", label: "U0T (TX)", description: "إرسال البيانات UART TX", x: 80, y: 114, type: "signal" },
    ],
    xrayTitle: "كاميرا وبث مباشر ESP32-CAM OV2640",
    xrayDescription: "تجمع بين معالج ESP32 وكاميرا OV2640 وفلاش LED للبث المباشر والتعرف البصري.",
    xraySpecs: [
      { label: "المستشعر", value: "OV2640 2MP" },
      { label: "التغذية", value: "5V DC" },
    ],
    internalLayers: ["عدسة OV2640 بزاوية واسعة", "فلاش LED أمامي", "شريحة ESP32-S"],
  },
  esp32: {
    kind: "esp32",
    nameAr: "شريحة ESP32 DevKit",
    nameEn: "ESP32 WROOM-32",
    category: "mcu",
    width: 196,
    height: 142,
    pins: [
      { id: "v33", label: "3V3", description: "مخرج 3.3 فولت", x: 34, y: 14, type: "power", voltage: 3.3 },
      { id: "gnd_t", label: "GND", description: "أرضي", x: 50, y: 14, type: "ground", voltage: 0 },
      { id: "d2", label: "D2 (LED)", description: "GPIO 2", x: 82, y: 14, type: "power", voltage: 3.3 },
      { id: "d21", label: "D21 (SDA)", description: "I2C SDA", x: 146, y: 14, type: "signal" },
      { id: "d22", label: "D22 (SCL)", description: "I2C SCL", x: 162, y: 14, type: "signal" },
      { id: "vin", label: "VIN (5V)", description: "5V من USB", x: 34, y: 128, type: "power", voltage: 5 },
      { id: "gnd_b", label: "GND", description: "أرضي سفلي", x: 50, y: 128, type: "ground", voltage: 0 },
      { id: "d34", label: "D34 (ADC)", description: "مدخل تناظري", x: 162, y: 128, type: "signal" },
      { id: "d5", label: "D5", description: "رقمي D5", x: 188, y: 24, type: "signal" },
      { id: "d18", label: "D18", description: "رقمي D18", x: 188, y: 38, type: "signal" },
      { id: "d19", label: "D19", description: "رقمي D19", x: 188, y: 52, type: "signal" },
      { id: "d23", label: "D23", description: "رقمي D23", x: 188, y: 66, type: "signal" },
      { id: "d25", label: "D25", description: "رقمي D25", x: 188, y: 80, type: "signal" },
      { id: "d26", label: "D26", description: "رقمي D26", x: 188, y: 94, type: "signal" },
    ],
    xrayTitle: "شريحة ESP32 DevKit V1",
    xrayDescription: "معالج ثنائي النواة مدمج به Wi-Fi و Bluetooth يعمل بمنطق 3.3V.",
    xraySpecs: [
      { label: "المعالج", value: "Dual-Core 240MHz" },
      { label: "الجهد المنطقي", value: "3.3V" },
    ],
    internalLayers: ["هوائي PCB", "درع معدني", "محول USB CP2102"],
  },
  l298n: {
    kind: "l298n",
    nameAr: "درايفر محركات L298N",
    nameEn: "L298N Dual H-Bridge",
    category: "control",
    width: 170,
    height: 162,
    pins: [
      { id: "out1", label: "OUT1", description: "محرك A طرف 1", x: 14, y: 46, type: "passive" },
      { id: "out2", label: "OUT2", description: "محرك A طرف 2", x: 14, y: 76, type: "passive" },
      { id: "out3", label: "OUT3", description: "محرك B طرف 1", x: 156, y: 46, type: "passive" },
      { id: "out4", label: "OUT4", description: "محرك B طرف 2", x: 156, y: 76, type: "passive" },
      { id: "v12", label: "12V (VMS)", description: "مدخل طاقة المحركات", x: 28, y: 148, type: "passive" },
      { id: "gnd", label: "GND", description: "أرضي مشترك (البطارية + المتحكم)", x: 50, y: 148, type: "ground", voltage: 0 },
      { id: "v5", label: "5V", description: "منظم 5V", x: 72, y: 148, type: "power", voltage: 5 },
      { id: "in1", label: "IN1", description: "تحكم اتجاه 1", x: 98, y: 148, type: "signal" },
      { id: "in2", label: "IN2", description: "تحكم اتجاه 2", x: 116, y: 148, type: "signal" },
      { id: "in3", label: "IN3", description: "تحكم اتجاه 3", x: 134, y: 148, type: "signal" },
    ],
    xrayTitle: "درايفر المحركات L298N بمشتت حراري",
    xrayDescription: "يغذي محركات الروبوت ويعكس اتجاهها ويضبط سرعتها، مع ضرورة توحيد الأرضي (GND).",
    xraySpecs: [
      { label: "الجهد", value: "5V - 35V DC" },
      { label: "التيار", value: "حتى 2A للقناة" },
    ],
    internalLayers: ["مشتت ألومنيوم", "شريحة L298N", "مكثفات تنعيم"],
  },
  tft_face: {
    kind: "tft_face",
    nameAr: "شاشة TFT تفاعلية",
    nameEn: "TFT Face Display",
    category: "output",
    width: 170,
    height: 108,
    pins: [
      { id: "vcc", label: "VCC (5V)", description: "طاقة الشاشة +5V", x: 12, y: 32, type: "passive" },
      { id: "gnd", label: "GND", description: "الأرضي", x: 12, y: 54, type: "passive" },
      { id: "cs", label: "SDA / CS", description: "بيانات العرض SPI", x: 12, y: 76, type: "signal" },
    ],
    xrayTitle: "شاشة الروبوت التفاعلية TFT",
    xrayDescription: "تعرض تعبيرات وجه الروبوت وحالته اللحظية (مبتسم، يقيس المسافة، أو متوقف).",
    xraySpecs: [
      { label: "الواجهة", value: "SPI" },
      { label: "الألوان", value: "65K RGB" },
    ],
    internalLayers: ["لوحة TFT ملونة", "إضاءة خلفية LED", "متحكم عرض"],
  },
  ultrasonic: {
    kind: "ultrasonic",
    nameAr: "حساس مسافة HC-SR04",
    nameEn: "Ultrasonic HC-SR04",
    category: "sensor",
    width: 162,
    height: 104,
    pins: [
      { id: "vcc", label: "VCC (5V)", description: "طاقة +5V", x: 38, y: 94, type: "passive" },
      { id: "trig", label: "TRIG", description: "إرسال النبضة", x: 62, y: 94, type: "signal" },
      { id: "echo", label: "ECHO", description: "استقبال الصدى", x: 86, y: 94, type: "signal" },
      { id: "gnd", label: "GND", description: "الأرضي", x: 110, y: 94, type: "passive" },
    ],
    xrayTitle: "حساس الموجات فوق الصوتية HC-SR04",
    xrayDescription: "يقيس المسافة بدقة من 2 سم إلى 400 سم لتفادي العوائق.",
    xraySpecs: [
      { label: "المدى", value: "2cm - 400cm" },
      { label: "الأطراف", value: "VCC - Trig - Echo - Gnd" },
    ],
    internalLayers: ["مرسل ومستقبل 40kHz", "كريستالة 4MHz", "دائرة معالجة"],
  },
  hc05: {
    kind: "hc05",
    nameAr: "بلوتوث HC-05",
    nameEn: "Bluetooth HC-05",
    category: "sensor",
    width: 90,
    height: 114,
    pins: [
      { id: "vcc", label: "VCC (5V)", description: "طاقة +5V", x: 26, y: 104, type: "passive" },
      { id: "gnd", label: "GND", description: "الأرضي", x: 41, y: 104, type: "passive" },
      { id: "txd", label: "TXD", description: "إرسال UART TXD", x: 56, y: 104, type: "signal" },
      { id: "rxd", label: "RXD", description: "استقبال UART RXD", x: 71, y: 104, type: "signal" },
    ],
    xrayTitle: "وحدة البلوتوث HC-05",
    xrayDescription: "تواصل لاسلكي UART للتحكم في الروبوت وإرسال الأوامر الصوتية.",
    xraySpecs: [
      { label: "المدى", value: "10m" },
      { label: "Baud Rate", value: "9600 bps" },
    ],
    internalLayers: ["هوائي PCB", "شريحة BC417", "منظم 3.3V"],
  },
  dc_motor: {
    kind: "dc_motor",
    nameAr: "محرك DC بتروس (TT)",
    nameEn: "DC Geared Motor",
    category: "output",
    width: 154,
    height: 104,
    pins: [
      { id: "pos", label: "+ (Terminal A)", description: "طرف المحرك الأول", x: 12, y: 36, type: "passive" },
      { id: "neg", label: "- (Terminal B)", description: "طرف المحرك الثاني", x: 12, y: 68, type: "passive" },
    ],
    xrayTitle: "محرك DC بتروس 1:48",
    xrayDescription: "محرك عجلات الروبوت ذو عزم عالٍ وسرعة مناسبة للحركة الدقيقة.",
    xraySpecs: [
      { label: "الجهد", value: "3V - 12V DC" },
      { label: "التروس", value: "1:48" },
    ],
    internalLayers: ["محرك DC", "صندوق تروس بلاستيكي", "محور عجلة"],
  },
  servo_motor: {
    kind: "servo_motor",
    nameAr: "محرك سيرفو SG90",
    nameEn: "Micro Servo SG90",
    category: "output",
    width: 142,
    height: 116,
    pins: [
      { id: "gnd", label: "GND (بني)", description: "الأرضي (سلك بني)", x: 34, y: 106, type: "passive" },
      { id: "vcc", label: "VCC (أحمر)", description: "طاقة 5V (سلك أحمر)", x: 71, y: 106, type: "passive" },
      { id: "sig", label: "PWM (برتقالي)", description: "إشارة PWM (سلك برتقالي)", x: 108, y: 106, type: "passive" },
    ],
    xrayTitle: "محرك سيرفو SG90",
    xrayDescription: "يتحرك بزاوية دقيقة من 0° إلى 180° لتحريك كاميرا أو حساس أو ذراع.",
    xraySpecs: [
      { label: "الزاوية", value: "0° - 180°" },
      { label: "الأسلاك", value: "بني - أحمر - برتقالي" },
    ],
    internalLayers: ["تروس دقيقة", "دائرة تحكم", "حساس زاوية"],
  },
  lcd_i2c: {
    kind: "lcd_i2c",
    nameAr: "شاشة LCD 16x2 I2C",
    nameEn: "LCD 1602 I2C",
    category: "output",
    width: 216,
    height: 118,
    pins: [
      { id: "gnd", label: "GND", description: "الأرضي", x: 12, y: 36, type: "passive" },
      { id: "vcc", label: "VCC (5V)", description: "طاقة +5V", x: 12, y: 52, type: "passive" },
      { id: "sda", label: "SDA", description: "خط بيانات I2C", x: 12, y: 68, type: "signal" },
      { id: "scl", label: "SCL", description: "خط ساعة I2C", x: 12, y: 84, type: "signal" },
    ],
    xrayTitle: "شاشة LCD 16x2 I2C",
    xrayDescription: "عرض النصوص والقياسات بـ 4 أسلاك فقط عبر I2C.",
    xraySpecs: [
      { label: "الأبعاد", value: "16×2" },
      { label: "الأطراف", value: "GND - VCC - SDA - SCL" },
    ],
    internalLayers: ["شاشة LCD", "محول I2C", "مقاومة تباين"],
  },
  breadboard: {
    kind: "breadboard",
    nameAr: "لوحة تجارب Breadboard",
    nameEn: "Breadboard 400-Pts",
    category: "control",
    width: 226,
    height: 138,
    pins: [
      { id: "tp1", label: "+ Rail 1", description: "خط موجب علوي", x: 32, y: 16, type: "passive" },
      { id: "tp2", label: "+ Rail 2", description: "خط موجب علوي", x: 95, y: 16, type: "passive" },
      { id: "tp3", label: "+ Rail 3", description: "خط موجب علوي", x: 165, y: 16, type: "passive" },
      { id: "tn1", label: "- Rail 1", description: "خط سالب علوي", x: 32, y: 28, type: "passive" },
      { id: "tn2", label: "- Rail 2", description: "خط سالب علوي", x: 95, y: 28, type: "passive" },
      { id: "tn3", label: "- Rail 3", description: "خط سالب علوي", x: 165, y: 28, type: "passive" },
      { id: "col1_t1", label: "Col 5 Top", description: "عمود 5 علوي", x: 48, y: 50, type: "passive" },
      { id: "col2_t1", label: "Col 12 Top", description: "عمود 12 علوي", x: 112, y: 50, type: "passive" },
      { id: "col3_t1", label: "Col 18 Top", description: "عمود 18 علوي", x: 176, y: 50, type: "passive" },
      { id: "col1_b1", label: "Col 5 Bot", description: "عمود 5 سفلي", x: 48, y: 82, type: "passive" },
      { id: "col2_b1", label: "Col 12 Bot", description: "عمود 12 سفلي", x: 112, y: 82, type: "passive" },
      { id: "col3_b1", label: "Col 18 Bot", description: "عمود 18 سفلي", x: 176, y: 82, type: "passive" },
    ],
    xrayTitle: "لوحة التجارب Breadboard",
    xrayDescription: "توصيل سريع بدون لحام بمسارات أفقية للطاقة وأعمدة رأسية للإشارات.",
    xraySpecs: [
      { label: "المسافة", value: "2.54mm" },
      { label: "النقاط", value: "400 نقطة" },
    ],
    internalLayers: ["قضبان نحاسية أفقية", "مشابك رأسية 5 نقاط", "قناة فاصلة وسطى"],
  },
  led_red: {
    kind: "led_red",
    nameAr: "ليد أحمر 5mm",
    nameEn: "Red LED",
    category: "output",
    width: 78,
    height: 122,
    pins: [
      { id: "anode", label: "Anode (+)", description: "الرجل الطويلة الموجبة", x: 28, y: 112, type: "passive" },
      { id: "cathode", label: "Cathode (-)", description: "الرجل القصيرة السالبة", x: 50, y: 112, type: "passive" },
    ],
    xrayTitle: "ليد أحمر 5mm",
    xrayDescription: "يحتاج مقاومة حماية (220Ω) عند التوصيل بمصادر 5V أو 9V.",
    xraySpecs: [{ label: "الجهد", value: "~2.0V" }],
    internalLayers: ["شريحة LED", "أنود (+)", "كاثود (-)"],
  },
  led_green: {
    kind: "led_green",
    nameAr: "ليد أخضر 5mm",
    nameEn: "Green LED",
    category: "output",
    width: 78,
    height: 122,
    pins: [
      { id: "anode", label: "Anode (+)", description: "الرجل الطويلة الموجبة", x: 28, y: 112, type: "passive" },
      { id: "cathode", label: "Cathode (-)", description: "الرجل القصيرة السالبة", x: 50, y: 112, type: "passive" },
    ],
    xrayTitle: "ليد أخضر 5mm",
    xrayDescription: "مؤشر حالة أخضر قياسي.",
    xraySpecs: [{ label: "الجهد", value: "~2.2V" }],
    internalLayers: ["شريحة InGaN", "أنود (+)", "كاثود (-)"],
  },
  led_blue: {
    kind: "led_blue",
    nameAr: "ليد أزرق 5mm",
    nameEn: "Blue LED",
    category: "output",
    width: 78,
    height: 122,
    pins: [
      { id: "anode", label: "Anode (+)", description: "الرجل الطويلة الموجبة", x: 28, y: 112, type: "passive" },
      { id: "cathode", label: "Cathode (-)", description: "الرجل القصيرة السالبة", x: 50, y: 112, type: "passive" },
    ],
    xrayTitle: "ليد أزرق 5mm",
    xrayDescription: "ليد أزرق عالي السطوع.",
    xraySpecs: [{ label: "الجهد", value: "~3.1V" }],
    internalLayers: ["شريحة GaN", "أنود (+)", "كاثود (-)"],
  },
  rgb_led: {
    kind: "rgb_led",
    nameAr: "ليد RGB 4 أطراف",
    nameEn: "RGB LED (R-GND-G-B)",
    category: "output",
    width: 108,
    height: 122,
    pins: [
      { id: "r", label: "R", description: "أحمر", x: 24, y: 112, type: "passive" },
      { id: "gnd", label: "GND (الأطول)", description: "أرضي مشترك", x: 40, y: 112, type: "passive" },
      { id: "g", label: "G", description: "أخضر", x: 60, y: 112, type: "passive" },
      { id: "b", label: "B", description: "أزرق", x: 80, y: 112, type: "passive" },
    ],
    xrayTitle: "ليد RGB رباعي الأطراف",
    xrayDescription: "الترتيب الحقيقي: R ثم الأطول GND ثم G ثم B.",
    xraySpecs: [{ label: "الترتيب", value: "R - GND - G - B" }],
    internalLayers: ["3 ألوان داخل عدسة واحدة", "أرضي مشترك"],
  },
  resistor_220: {
    kind: "resistor_220",
    nameAr: "مقاومة 220 أوم",
    nameEn: "Resistor 220Ω",
    category: "control",
    width: 132,
    height: 66,
    pins: [
      { id: "p1", label: "Pin 1", description: "طرف 1", x: 10, y: 33, type: "passive" },
      { id: "p2", label: "Pin 2", description: "طرف 2", x: 122, y: 33, type: "passive" },
    ],
    xrayTitle: "مقاومة 220Ω",
    xrayDescription: "أحمر - أحمر - بني - ذهبي.",
    xraySpecs: [{ label: "القيمة", value: "220 Ω" }],
    internalLayers: ["فيلم كربوني", "قلب خزفي"],
  },
  resistor_1k: {
    kind: "resistor_1k",
    nameAr: "مقاومة 1 كيلو أوم",
    nameEn: "Resistor 1kΩ",
    category: "control",
    width: 132,
    height: 66,
    pins: [
      { id: "p1", label: "Pin 1", description: "طرف 1", x: 10, y: 33, type: "passive" },
      { id: "p2", label: "Pin 2", description: "طرف 2", x: 122, y: 33, type: "passive" },
    ],
    xrayTitle: "مقاومة 1kΩ",
    xrayDescription: "بني - أسود - أحمر - ذهبي.",
    xraySpecs: [{ label: "القيمة", value: "1,000 Ω" }],
    internalLayers: ["فيلم كربوني", "قلب خزفي"],
  },
  resistor_10k: {
    kind: "resistor_10k",
    nameAr: "مقاومة 10 كيلو أوم",
    nameEn: "Resistor 10kΩ",
    category: "control",
    width: 132,
    height: 66,
    pins: [
      { id: "p1", label: "Pin 1", description: "طرف 1", x: 10, y: 33, type: "passive" },
      { id: "p2", label: "Pin 2", description: "طرف 2", x: 122, y: 33, type: "passive" },
    ],
    xrayTitle: "مقاومة 10kΩ",
    xrayDescription: "بني - أسود - برتقالي - ذهبي.",
    xraySpecs: [{ label: "القيمة", value: "10,000 Ω" }],
    internalLayers: ["فيلم كربوني", "قلب خزفي"],
  },
  potentiometer: {
    kind: "potentiometer",
    nameAr: "مقاومة متغيرة 3 أطراف",
    nameEn: "Potentiometer 10kΩ",
    category: "control",
    width: 108,
    height: 114,
    pins: [
      { id: "p1", label: "Pin 1", description: "طرف ثابت 1", x: 32, y: 104, type: "passive" },
      { id: "wiper", label: "Wiper", description: "الطرف الأوسط المتحرك", x: 54, y: 104, type: "passive" },
      { id: "p3", label: "Pin 3", description: "طرف ثابت 3", x: 76, y: 104, type: "passive" },
    ],
    xrayTitle: "مقاومة متغيرة 3 أرجل",
    xrayDescription: "الأوسط (Wiper) يتحرك بين الطرف 1 والطرف 3.",
    xraySpecs: [{ label: "القيمة", value: "10 kΩ" }],
    internalLayers: ["مسار كربوني", "منزلق معدني"],
  },
  switch_spdt: {
    kind: "switch_spdt",
    nameAr: "مفتاح منزلق 3 أطراف",
    nameEn: "Slide Switch SPDT",
    category: "control",
    width: 100,
    height: 90,
    pins: [
      { id: "p1", label: "Pin 1", description: "يسار", x: 28, y: 80, type: "passive" },
      { id: "common", label: "Common", description: "الأوسط المشترك", x: 50, y: 80, type: "passive" },
      { id: "p2", label: "Pin 2", description: "يمين", x: 72, y: 80, type: "passive" },
    ],
    xrayTitle: "مفتاح SPDT ثلاثي الأطراف",
    xrayDescription: "يربط الطرف الأوسط Common بأحد الطرفين.",
    xraySpecs: [{ label: "النوع", value: "SPDT" }],
    internalLayers: ["منزلق نحاسي", "3 أرجل"],
  },
  push_button: {
    kind: "push_button",
    nameAr: "زر ضاغط 4 أطراف",
    nameEn: "Tactile Button 4-Pin",
    category: "control",
    width: 92,
    height: 92,
    pins: [
      { id: "p1a", label: "1A", description: "متصل مع 1B", x: 18, y: 24, type: "passive" },
      { id: "p2a", label: "2A", description: "متصل مع 2B", x: 74, y: 24, type: "passive" },
      { id: "p1b", label: "1B", description: "متصل مع 1A", x: 18, y: 68, type: "passive" },
      { id: "p2b", label: "2B", description: "متصل مع 2A", x: 74, y: 68, type: "passive" },
    ],
    xrayTitle: "زر ضاغط 4 أرجل",
    xrayDescription: "1A و 1B متصلان دائماً، والضغط يربط الجانب الأيسر بالأيمن.",
    xraySpecs: [{ label: "الأرجل", value: "4 أرجل" }],
    internalLayers: ["قضبان داخلية", "قبة معدنية"],
  },
  buzzer: {
    kind: "buzzer",
    nameAr: "جرس إنذار Piezo",
    nameEn: "Active Buzzer",
    category: "output",
    width: 92,
    height: 100,
    pins: [
      { id: "pos", label: "+", description: "موجب", x: 32, y: 90, type: "passive" },
      { id: "neg", label: "-", description: "سالب", x: 60, y: 90, type: "passive" },
    ],
    xrayTitle: "جرس إنذار نشط",
    xrayDescription: "يصدر صوتاً عند توصيل الطاقة الصحيحة.",
    xraySpecs: [{ label: "التردد", value: "2300 Hz" }],
    internalLayers: ["قرص Piezo", "مذبذب داخلي"],
  },
  relay_5v: {
    kind: "relay_5v",
    nameAr: "مديول ريلاي 5V",
    nameEn: "5V Relay Module",
    category: "control",
    width: 152,
    height: 100,
    pins: [
      { id: "vcc", label: "VCC", description: "5V", x: 12, y: 32, type: "passive" },
      { id: "gnd", label: "GND", description: "أرضي", x: 12, y: 50, type: "passive" },
      { id: "in", label: "IN", description: "تحكم", x: 12, y: 68, type: "signal" },
      { id: "no", label: "NO", description: "مفتوح طبيعياً", x: 140, y: 30, type: "passive" },
      { id: "com", label: "COM", description: "مشترك", x: 140, y: 50, type: "passive" },
      { id: "nc", label: "NC", description: "مغلق طبيعياً", x: 140, y: 70, type: "passive" },
    ],
    xrayTitle: "ريلاي 5V",
    xrayDescription: "مفتاح كهرومغناطيسي للتحكم في الأحمال.",
    xraySpecs: [{ label: "التحمل", value: "10A / 250V AC" }],
    internalLayers: ["ملف مغناطيسي", "مفتاح NO/COM/NC"],
  },
  dht11: {
    kind: "dht11",
    nameAr: "حساس حرارة ورطوبة",
    nameEn: "DHT11 Sensor",
    category: "sensor",
    width: 100,
    height: 106,
    pins: [
      { id: "vcc", label: "VCC", description: "طاقة", x: 30, y: 96, type: "passive" },
      { id: "data", label: "DATA", description: "بيانات", x: 50, y: 96, type: "signal" },
      { id: "gnd", label: "GND", description: "أرضي", x: 70, y: 96, type: "passive" },
    ],
    xrayTitle: "حساس DHT11",
    xrayDescription: "يقيس الحرارة والرطوبة.",
    xraySpecs: [{ label: "الحرارة", value: "0°C - 50°C" }],
    internalLayers: ["مستشعر رطوبة", "مقاومة حرارية"],
  },
  ldr: {
    kind: "ldr",
    nameAr: "مقاومة ضوئية LDR",
    nameEn: "Photoresistor LDR",
    category: "sensor",
    width: 86,
    height: 96,
    pins: [
      { id: "p1", label: "Pin 1", description: "طرف 1", x: 32, y: 86, type: "passive" },
      { id: "p2", label: "Pin 2", description: "طرف 2", x: 54, y: 86, type: "passive" },
    ],
    xrayTitle: "مقاومة ضوئية LDR",
    xrayDescription: "تتغير مقاومتها مع شدة الإضاءة.",
    xraySpecs: [{ label: "النوع", value: "CdS Photoresistor" }],
    internalLayers: ["قرص حساس للضوء", "رجلان"],
  },
  capacitor: {
    kind: "capacitor",
    nameAr: "مكثف كهربائي",
    nameEn: "Electrolytic Capacitor",
    category: "control",
    width: 90,
    height: 96,
    pins: [
      { id: "p1", label: "+", description: "الطرف الموجب", x: 30, y: 84, type: "passive" },
      { id: "p2", label: "−", description: "الطرف السالب", x: 62, y: 84, type: "passive" },
    ],
    xrayTitle: "مكثف إلكتروليتي 100µF / 25V",
    xrayDescription: "بيخزن شحنة كهربائية ويشحن ويتفرغ بثابت زمني τ = R×C.",
    xraySpecs: [
      { label: "السعة", value: "100µF" },
      { label: "أقصى جهد", value: "25V" },
      { label: "النوع", value: "Electrolytic" },
    ],
    internalLayers: ["رقائق ألومنيوم", "إلكتروليت", "غلاف عازل"],
  },
  inductor: {
    kind: "inductor",
    nameAr: "ملف حث",
    nameEn: "Inductor",
    category: "control",
    width: 110,
    height: 80,
    pins: [
      { id: "p1", label: "1", description: "طرف الملف الأول", x: 14, y: 58, type: "passive" },
      { id: "p2", label: "2", description: "طرف الملف الثاني", x: 96, y: 58, type: "passive" },
    ],
    xrayTitle: "ملف حث 10mH",
    xrayDescription: "بيقاوم تغير التيار، وثابت الزمن τ = L/R.",
    xraySpecs: [
      { label: "الحث", value: "10mH" },
      { label: "أقصى تيار", value: "500mA" },
    ],
    internalLayers: ["سلك نحاسي ملفوف", "قلب فيريت"],
  },
  diode: {
    kind: "diode",
    nameAr: "دايود",
    nameEn: "Diode 1N4148",
    category: "control",
    width: 96,
    height: 70,
    pins: [
      { id: "anode", label: "A", description: "الأنود (موجب)", x: 14, y: 50, type: "passive" },
      { id: "cathode", label: "K", description: "الكاثود (سالب)", x: 82, y: 50, type: "passive" },
    ],
    xrayTitle: "دايود سيليكون 1N4148",
    xrayDescription: "بيمرر التيار في اتجاه واحد فقط مع هبوط جهد 0.7V.",
    xraySpecs: [
      { label: "هبوط الجهد", value: "0.7V" },
      { label: "أقصى تيار", value: "200mA" },
    ],
    internalLayers: ["وصلة PN", "غلاف زجاجي"],
  },
  zener_diode: {
    kind: "zener_diode",
    nameAr: "دايود زينر",
    nameEn: "Zener Diode 5.1V",
    category: "control",
    width: 96,
    height: 70,
    pins: [
      { id: "anode", label: "A", description: "الأنود", x: 14, y: 50, type: "passive" },
      { id: "cathode", label: "K", description: "الكاثود", x: 82, y: 50, type: "passive" },
    ],
    xrayTitle: "دايود زينر 5.1V",
    xrayDescription: "بيثبت الجهد عند 5.1V لما يشتغل في وضع الانحياز العكسي.",
    xraySpecs: [
      { label: "جهد التثبيت", value: "5.1V" },
      { label: "القدرة", value: "0.5W" },
    ],
    internalLayers: ["وصلة PN عالية التشويب"],
  },
  transistor_npn: {
    kind: "transistor_npn",
    nameAr: "ترانزستور NPN",
    nameEn: "NPN Transistor 2N2222",
    category: "control",
    width: 110,
    height: 110,
    pins: [
      { id: "base", label: "B", description: "القاعدة (تحكم)", x: 14, y: 62, type: "signal" },
      { id: "collector", label: "C", description: "المجمع", x: 82, y: 18, type: "passive" },
      { id: "emitter", label: "E", description: "الباعث", x: 82, y: 96, type: "passive" },
    ],
    xrayTitle: "ترانزستور NPN 2N2222",
    xrayDescription: "مفتاح إلكتروني: تيار صغير على القاعدة بيفتح تيار أكبر بين المجمع والباعث.",
    xraySpecs: [
      { label: "أقصى تيار", value: "800mA" },
      { label: "التكبير hFE", value: "100" },
    ],
    internalLayers: ["طبقات N-P-N", "علبة TO-92"],
  },
  opamp: {
    kind: "opamp",
    nameAr: "مكبر عمليات",
    nameEn: "Op-Amp LM358",
    category: "control",
    width: 130,
    height: 110,
    pins: [
      { id: "in_plus", label: "IN+", description: "المدخل غير العاكس", x: 14, y: 34, type: "signal" },
      { id: "in_minus", label: "IN−", description: "المدخل العاكس", x: 14, y: 76, type: "signal" },
      { id: "out", label: "OUT", description: "المخرج", x: 116, y: 55, type: "signal" },
      { id: "vcc", label: "V+", description: "تغذية موجبة", x: 50, y: 10, type: "power", voltage: 5 },
      { id: "gnd", label: "GND", description: "أرضي", x: 80, y: 10, type: "ground", voltage: 0 },
    ],
    xrayTitle: "مكبر عمليات LM358",
    xrayDescription: "بيضخم فرق الجهد بين المدخلين، ويُستخدم للمقارنة والتضخيم.",
    xraySpecs: [
      { label: "التغذية", value: "3V - 32V" },
      { label: "التضخيم", value: "100dB" },
    ],
    internalLayers: ["مكبر تفاضلي", "مرحلة خرج"],
  },
  voltage_regulator: {
    kind: "voltage_regulator",
    nameAr: "منظم جهد 7805",
    nameEn: "Voltage Regulator 7805",
    category: "control",
    width: 120,
    height: 100,
    pins: [
      { id: "vin", label: "IN", description: "دخل 7V - 35V", x: 14, y: 62, type: "power" },
      { id: "gnd", label: "GND", description: "أرضي", x: 60, y: 88, type: "ground", voltage: 0 },
      { id: "vout", label: "OUT", description: "خرج 5V", x: 106, y: 62, type: "power", voltage: 5 },
    ],
    xrayTitle: "منظم جهد خطي 7805",
    xrayDescription: "بياخد جهد أعلى ويطلّع 5V ثابتة لحد 1A مع مشتت حراري.",
    xraySpecs: [
      { label: "الخرج", value: "5V ±2%" },
      { label: "أقصى تيار", value: "1A" },
    ],
    internalLayers: ["مرجع جهد", "ترانزستور تمرير", "حماية حرارية"],
  },
  lcd_16x2: {
    kind: "lcd_16x2",
    nameAr: "شاشة LCD 16×2",
    nameEn: "LCD 16x2 Character",
    category: "output",
    width: 190,
    height: 110,
    pins: [
      { id: "vcc", label: "VCC", description: "تغذية 5V", x: 20, y: 96, type: "power", voltage: 5 },
      { id: "gnd", label: "GND", description: "أرضي", x: 42, y: 96, type: "ground", voltage: 0 },
      { id: "sda", label: "SDA", description: "بيانات I2C", x: 64, y: 96, type: "signal" },
      { id: "scl", label: "SCL", description: "ساعة I2C", x: 86, y: 96, type: "signal" },
    ],
    xrayTitle: "شاشة حروف 16×2 مع محول I2C",
    xrayDescription: "بتعرض سطرين × 16 حرف، بتتوصل على I2C بأربع أطراف فقط.",
    xraySpecs: [
      { label: "الحجم", value: "16×2" },
      { label: "الواجهة", value: "I2C (PCF8574)" },
    ],
    internalLayers: ["شاشة LCD", "موديول I2C خلفي"],
  },
  oled_096: {
    kind: "oled_096",
    nameAr: "شاشة OLED 0.96",
    nameEn: "OLED 0.96 SSD1306",
    category: "output",
    width: 150,
    height: 120,
    pins: [
      { id: "vcc", label: "VCC", description: "تغذية 3.3-5V", x: 22, y: 104, type: "power", voltage: 5 },
      { id: "gnd", label: "GND", description: "أرضي", x: 48, y: 104, type: "ground", voltage: 0 },
      { id: "sda", label: "SDA", description: "بيانات I2C", x: 74, y: 104, type: "signal" },
      { id: "scl", label: "SCL", description: "ساعة I2C", x: 100, y: 104, type: "signal" },
    ],
    xrayTitle: "شاشة OLED 128×64 SSD1306",
    xrayDescription: "شاشة صغيرة عالية التباين بتشتغل على I2C.",
    xraySpecs: [
      { label: "الدقة", value: "128×64" },
      { label: "الواجهة", value: "I2C" },
    ],
    internalLayers: ["بكسل OLED", "كنترولر SSD1306"],
  },
  seven_segment: {
    kind: "seven_segment",
    nameAr: "شاشة سبعة أجزاء",
    nameEn: "Seven Segment Display",
    category: "output",
    width: 130,
    height: 150,
    pins: [
      { id: "vcc", label: "COM", description: "الطرف المشترك", x: 24, y: 132, type: "power", voltage: 5 },
      { id: "gnd", label: "GND", description: "أرضي", x: 52, y: 132, type: "ground", voltage: 0 },
      { id: "a", label: "A", description: "جزء A", x: 80, y: 132, type: "signal" },
    ],
    xrayTitle: "شاشة سبعة أجزاء رقمية",
    xrayDescription: "بتعرض رقم واحد من سبع شرائح LED.",
    xraySpecs: [
      { label: "الأرقام", value: "0-9" },
      { label: "النوع", value: "Common Cathode" },
    ],
    internalLayers: ["7 شرائح LED"],
  },
  pir: {
    kind: "pir",
    nameAr: "حساس حركة PIR",
    nameEn: "PIR Motion Sensor HC-SR501",
    category: "sensor",
    width: 130,
    height: 120,
    pins: [
      { id: "vcc", label: "VCC", description: "تغذية 5V", x: 24, y: 104, type: "power", voltage: 5 },
      { id: "out", label: "OUT", description: "خرج رقمي", x: 58, y: 104, type: "signal" },
      { id: "gnd", label: "GND", description: "أرضي", x: 92, y: 104, type: "ground", voltage: 0 },
    ],
    xrayTitle: "حساس حركة بالأشعة تحت الحمراء",
    xrayDescription: "بيطلع إشارة عالية لما يحس بحركة في نطاق 7 متر.",
    xraySpecs: [
      { label: "المدى", value: "7m" },
      { label: "التغذية", value: "5V" },
    ],
    internalLayers: ["مستشعر حراري", "عدسة فرينل"],
  },
  mpu6050: {
    kind: "mpu6050",
    nameAr: "حساس حركة MPU6050",
    nameEn: "MPU6050 IMU",
    category: "sensor",
    width: 130,
    height: 110,
    pins: [
      { id: "vcc", label: "VCC", description: "تغذية 3.3-5V", x: 20, y: 94, type: "power", voltage: 5 },
      { id: "gnd", label: "GND", description: "أرضي", x: 44, y: 94, type: "ground", voltage: 0 },
      { id: "sda", label: "SDA", description: "بيانات I2C", x: 68, y: 94, type: "signal" },
      { id: "scl", label: "SCL", description: "ساعة I2C", x: 92, y: 94, type: "signal" },
    ],
    xrayTitle: "حساس جيروسكوب وتسارع MPU6050",
    xrayDescription: "بيقرا التسارع والدوران في 3 محاور على ناقل I2C.",
    xraySpecs: [
      { label: "المحاور", value: "6" },
      { label: "الواجهة", value: "I2C" },
    ],
    internalLayers: ["مقياس تسارع MEMS", "جيروسكوب MEMS"],
  },
  neopixel: {
    kind: "neopixel",
    nameAr: "شريط NeoPixel",
    nameEn: "WS2812B NeoPixel",
    category: "output",
    width: 150,
    height: 70,
    pins: [
      { id: "vcc", label: "5V", description: "تغذية 5V", x: 24, y: 54, type: "power", voltage: 5 },
      { id: "din", label: "DIN", description: "دخل البيانات", x: 70, y: 54, type: "signal" },
      { id: "gnd", label: "GND", description: "أرضي", x: 116, y: 54, type: "ground", voltage: 0 },
    ],
    xrayTitle: "LED ذكي WS2812B",
    xrayDescription: "LED برقمي مدمج، كل وحدة بتاخد لونها من خط بيانات واحد.",
    xraySpecs: [
      { label: "اللون", value: "RGB 24-bit" },
      { label: "التيار", value: "60mA" },
    ],
    internalLayers: ["LED RGB", "شريحة تحكم مدمجة"],
  },
  fan: {
    kind: "fan",
    nameAr: "مروحة تبريد",
    nameEn: "Cooling Fan 5V",
    category: "output",
    width: 120,
    height: 120,
    pins: [
      { id: "pos", label: "+", description: "موجب 5V", x: 28, y: 104, type: "passive" },
      { id: "neg", label: "−", description: "سالب", x: 78, y: 104, type: "passive" },
    ],
    xrayTitle: "مروحة تبريد 5V",
    xrayDescription: "محرك DC صغير لسحب الهواء الساخن.",
    xraySpecs: [
      { label: "الجهد", value: "5V" },
      { label: "التيار", value: "120mA" },
    ],
    internalLayers: ["محرك DC", "ريش بلاستيك"],
  },

  arduino_nano: {
    kind: "arduino_nano",
    nameAr: "أردوينو نانو",
    nameEn: "Arduino Nano",
    category: "mcu",
    width: 180,
    height: 120,
    pins: [
      { id: "a0", label: "A0", description: "تناظري A0", x: 8, y: 13, type: "signal" },
      { id: "a1", label: "A1", description: "تناظري A1", x: 8, y: 27, type: "signal" },
      { id: "a2", label: "A2", description: "تناظري A2", x: 8, y: 40, type: "signal" },
      { id: "a3", label: "A3", description: "تناظري A3", x: 8, y: 53, type: "signal" },
      { id: "a4", label: "A4", description: "تناظري A4", x: 8, y: 67, type: "signal" },
      { id: "a5", label: "A5", description: "تناظري A5", x: 8, y: 80, type: "signal" },
      { id: "a6", label: "A6", description: "تناظري A6", x: 8, y: 93, type: "signal" },
      { id: "a7", label: "A7", description: "تناظري A7", x: 8, y: 107, type: "signal" },
      { id: "d2", label: "D2", description: "رقمي D2", x: 172, y: 9, type: "signal" },
      { id: "d3", label: "D3", description: "رقمي D3", x: 172, y: 18, type: "signal" },
      { id: "d4", label: "D4", description: "رقمي D4", x: 172, y: 28, type: "signal" },
      { id: "d5", label: "D5", description: "رقمي D5", x: 172, y: 37, type: "signal" },
      { id: "d6", label: "D6", description: "رقمي D6", x: 172, y: 46, type: "signal" },
      { id: "d7", label: "D7", description: "رقمي D7", x: 172, y: 55, type: "signal" },
      { id: "d8", label: "D8", description: "رقمي D8", x: 172, y: 65, type: "signal" },
      { id: "d9", label: "D9", description: "رقمي D9", x: 172, y: 74, type: "signal" },
      { id: "d10", label: "D10", description: "رقمي D10", x: 172, y: 83, type: "signal" },
      { id: "d11", label: "D11", description: "رقمي D11", x: 172, y: 92, type: "signal" },
      { id: "d12", label: "D12", description: "رقمي D12", x: 172, y: 102, type: "signal" },
      { id: "d13", label: "D13", description: "رقمي D13", x: 172, y: 111, type: "signal" },
      { id: "v5", label: "5V", description: "خرج 5 فولت", x: 36, y: 112, type: "power", voltage: 5 },
      { id: "v33", label: "3V3", description: "خرج 3.3 فولت", x: 72, y: 112, type: "power", voltage: 3.3 },
      { id: "gnd", label: "GND", description: "أرضي", x: 108, y: 112, type: "ground", voltage: 0 },
      { id: "vin", label: "VIN", description: "دخل 7-12 فولت", x: 144, y: 112, type: "power", voltage: 9 },
    ],
    xrayTitle: "أردوينو نانو",
    xrayDescription: "لوحة ATmega328P صغيرة بمنفذ USB مصغر.",
    xraySpecs: [{ label: "المتحكم", value: "ATmega328P" }, { label: "المنطق", value: "5 فولت" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  esp8266: {
    kind: "esp8266",
    nameAr: "ESP8266 NodeMCU",
    nameEn: "ESP8266 NodeMCU",
    category: "mcu",
    width: 200,
    height: 140,
    pins: [
      { id: "a0", label: "A0", description: "تناظري A0", x: 8, y: 70, type: "signal" },
      { id: "d0", label: "D0", description: "رقمي D0", x: 192, y: 14, type: "signal" },
      { id: "d1", label: "D1", description: "رقمي D1", x: 192, y: 28, type: "signal" },
      { id: "d2", label: "D2", description: "رقمي D2", x: 192, y: 42, type: "signal" },
      { id: "d3", label: "D3", description: "رقمي D3", x: 192, y: 56, type: "signal" },
      { id: "d4", label: "D4", description: "رقمي D4", x: 192, y: 70, type: "signal" },
      { id: "d5", label: "D5", description: "رقمي D5", x: 192, y: 84, type: "signal" },
      { id: "d6", label: "D6", description: "رقمي D6", x: 192, y: 98, type: "signal" },
      { id: "d7", label: "D7", description: "رقمي D7", x: 192, y: 112, type: "signal" },
      { id: "d8", label: "D8", description: "رقمي D8", x: 192, y: 126, type: "signal" },
      { id: "v33", label: "3V3", description: "خرج 3.3 فولت", x: 50, y: 132, type: "power", voltage: 3.3 },
      { id: "gnd", label: "GND", description: "أرضي", x: 100, y: 132, type: "ground", voltage: 0 },
      { id: "vin", label: "VIN", description: "دخل 5 فولت", x: 150, y: 132, type: "power", voltage: 5 },
    ],
    xrayTitle: "ESP8266 NodeMCU",
    xrayDescription: "لوحة واي فاي بمنطق 3.3 فولت.",
    xraySpecs: [{ label: "المتحكم", value: "ESP8266EX" }, { label: "الواي فاي", value: "802.11 b/g/n" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  pico: {
    kind: "pico",
    nameAr: "راسبيري باي بيكو",
    nameEn: "Raspberry Pi Pico",
    category: "mcu",
    width: 200,
    height: 130,
    pins: [
      { id: "gp0", label: "GP0", description: "رقمي GP0", x: 8, y: 8, type: "signal" },
      { id: "gp1", label: "GP1", description: "رقمي GP1", x: 8, y: 15, type: "signal" },
      { id: "gp2", label: "GP2", description: "رقمي GP2", x: 8, y: 23, type: "signal" },
      { id: "gp3", label: "GP3", description: "رقمي GP3", x: 8, y: 31, type: "signal" },
      { id: "gp4", label: "GP4", description: "رقمي GP4", x: 8, y: 38, type: "signal" },
      { id: "gp5", label: "GP5", description: "رقمي GP5", x: 8, y: 46, type: "signal" },
      { id: "gp6", label: "GP6", description: "رقمي GP6", x: 8, y: 54, type: "signal" },
      { id: "gp7", label: "GP7", description: "رقمي GP7", x: 8, y: 61, type: "signal" },
      { id: "gp8", label: "GP8", description: "رقمي GP8", x: 8, y: 69, type: "signal" },
      { id: "gp9", label: "GP9", description: "رقمي GP9", x: 8, y: 76, type: "signal" },
      { id: "gp10", label: "GP10", description: "رقمي GP10", x: 8, y: 84, type: "signal" },
      { id: "gp11", label: "GP11", description: "رقمي GP11", x: 8, y: 92, type: "signal" },
      { id: "gp12", label: "GP12", description: "رقمي GP12", x: 8, y: 99, type: "signal" },
      { id: "gp13", label: "GP13", description: "رقمي GP13", x: 8, y: 107, type: "signal" },
      { id: "gp14", label: "GP14", description: "رقمي GP14", x: 8, y: 115, type: "signal" },
      { id: "gp15", label: "GP15", description: "رقمي GP15", x: 8, y: 122, type: "signal" },
      { id: "gp16", label: "GP16", description: "رقمي GP16", x: 192, y: 9, type: "signal" },
      { id: "gp17", label: "GP17", description: "رقمي GP17", x: 192, y: 19, type: "signal" },
      { id: "gp18", label: "GP18", description: "رقمي GP18", x: 192, y: 28, type: "signal" },
      { id: "gp19", label: "GP19", description: "رقمي GP19", x: 192, y: 37, type: "signal" },
      { id: "gp20", label: "GP20", description: "رقمي GP20", x: 192, y: 46, type: "signal" },
      { id: "gp21", label: "GP21", description: "رقمي GP21", x: 192, y: 56, type: "signal" },
      { id: "gp22", label: "GP22", description: "رقمي GP22", x: 192, y: 65, type: "signal" },
      { id: "gp23", label: "GP23", description: "رقمي GP23", x: 192, y: 74, type: "signal" },
      { id: "gp24", label: "GP24", description: "رقمي GP24", x: 192, y: 84, type: "signal" },
      { id: "gp25", label: "GP25", description: "رقمي GP25", x: 192, y: 93, type: "signal" },
      { id: "gp26", label: "GP26", description: "رقمي GP26", x: 192, y: 102, type: "signal" },
      { id: "gp27", label: "GP27", description: "رقمي GP27", x: 192, y: 111, type: "signal" },
      { id: "gp28", label: "GP28", description: "رقمي GP28", x: 192, y: 121, type: "signal" },
      { id: "v33", label: "3V3", description: "خرج 3.3 فولت", x: 50, y: 122, type: "power", voltage: 3.3 },
      { id: "gnd", label: "GND", description: "أرضي", x: 100, y: 122, type: "ground", voltage: 0 },
      { id: "vsys", label: "VSYS", description: "دخل 1.8-5.5 فولت", x: 150, y: 122, type: "power", voltage: 5 },
    ],
    xrayTitle: "Raspberry Pi Pico",
    xrayDescription: "لوحة RP2040 بمنطق 3.3 فولت.",
    xraySpecs: [{ label: "المتحكم", value: "RP2040" }, { label: "الذاكرة", value: "264 كيلوبايت" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  dht22: {
    kind: "dht22",
    nameAr: "حساس DHT22",
    nameEn: "DHT22 Sensor",
    category: "sensor",
    width: 100,
    height: 110,
    pins: [
      { id: "vcc", label: "VCC", description: "طاقة", x: 25, y: 100, type: "power" },
      { id: "gnd", label: "GND", description: "أرضي", x: 50, y: 100, type: "ground", voltage: 0 },
      { id: "out", label: "OUT", description: "خرج", x: 75, y: 100, type: "signal" },
    ],
    xrayTitle: "DHT22",
    xrayDescription: "حرارة ورطوبة بدقة أعلى من DHT11.",
    xraySpecs: [{ label: "الحرارة", value: "-40°C - 80°C" }, { label: "الرطوبة", value: "0-100%" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  ir_sensor: {
    kind: "ir_sensor",
    nameAr: "حساس أشعة تحت حمراء",
    nameEn: "IR Obstacle Sensor",
    category: "sensor",
    width: 110,
    height: 90,
    pins: [
      { id: "vcc", label: "VCC", description: "طاقة", x: 28, y: 80, type: "power" },
      { id: "gnd", label: "GND", description: "أرضي", x: 55, y: 80, type: "ground", voltage: 0 },
      { id: "out", label: "OUT", description: "خرج", x: 82, y: 80, type: "signal" },
    ],
    xrayTitle: "IR Obstacle",
    xrayDescription: "يكشف العوائق حتى 20 سم.",
    xraySpecs: [{ label: "المدى", value: "2-20 سم" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  mq2: {
    kind: "mq2",
    nameAr: "حساس غاز MQ-2",
    nameEn: "MQ-2 Gas Sensor",
    category: "sensor",
    width: 120,
    height: 110,
    pins: [
      { id: "vcc", label: "VCC", description: "طاقة 5 فولت", x: 24, y: 100, type: "power", voltage: 5 },
      { id: "gnd", label: "GND", description: "أرضي", x: 48, y: 100, type: "ground", voltage: 0 },
      { id: "aout", label: "AOUT", description: "خرج تناظري", x: 72, y: 100, type: "signal" },
      { id: "dout", label: "DOUT", description: "خرج رقمي", x: 96, y: 100, type: "signal" },
    ],
    xrayTitle: "MQ-2",
    xrayDescription: "حساس غاز ودخان بسخان داخلي.",
    xraySpecs: [{ label: "السخان", value: "5 فولت / 150 مللي أمبير" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  soil_moisture: {
    kind: "soil_moisture",
    nameAr: "حساس رطوبة تربة",
    nameEn: "Soil Moisture Sensor",
    category: "sensor",
    width: 110,
    height: 100,
    pins: [
      { id: "vcc", label: "VCC", description: "طاقة", x: 28, y: 90, type: "power" },
      { id: "gnd", label: "GND", description: "أرضي", x: 55, y: 90, type: "ground", voltage: 0 },
      { id: "aout", label: "AOUT", description: "خرج تناظري", x: 82, y: 90, type: "signal" },
    ],
    xrayTitle: "Soil Moisture",
    xrayDescription: "يقيس رطوبة التربة بمقاومة بين قطبين.",
    xraySpecs: [{ label: "الخرج", value: "تناظري 0-5 فولت" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  bmp280: {
    kind: "bmp280",
    nameAr: "حساس ضغط BMP280",
    nameEn: "BMP280 Sensor",
    category: "sensor",
    width: 100,
    height: 100,
    pins: [
      { id: "vcc", label: "VCC", description: "طاقة 3.3 فولت", x: 20, y: 90, type: "power", voltage: 3.3 },
      { id: "gnd", label: "GND", description: "أرضي", x: 40, y: 90, type: "ground", voltage: 0 },
      { id: "sda", label: "SDA", description: "بيانات I2C", x: 60, y: 90, type: "signal" },
      { id: "scl", label: "SCL", description: "ساعة I2C", x: 80, y: 90, type: "signal" },
    ],
    xrayTitle: "BMP280",
    xrayDescription: "ضغط جوي وحرارة عبر I2C.",
    xraySpecs: [{ label: "الواجهة", value: "I2C / SPI" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  rfid_rc522: {
    kind: "rfid_rc522",
    nameAr: "قارئ RFID RC522",
    nameEn: "RFID RC522",
    category: "sensor",
    width: 140,
    height: 110,
    pins: [
      { id: "v33", label: "3V3", description: "طاقة 3.3 فولت", x: 18, y: 100, type: "power", voltage: 3.3 },
      { id: "gnd", label: "GND", description: "أرضي", x: 35, y: 100, type: "ground", voltage: 0 },
      { id: "sda", label: "SDA", description: "اختيار SPI", x: 52, y: 100, type: "signal" },
      { id: "sck", label: "SCK", description: "ساعة SPI", x: 70, y: 100, type: "signal" },
      { id: "mosi", label: "MOSI", description: "بيانات SPI", x: 88, y: 100, type: "signal" },
      { id: "miso", label: "MISO", description: "بيانات SPI", x: 105, y: 100, type: "signal" },
      { id: "irq", label: "IRQ", description: "مقاطعة", x: 122, y: 100, type: "signal" },
    ],
    xrayTitle: "RFID RC522",
    xrayDescription: "قارئ بطاقات 13.56 ميجاهرتز على SPI.",
    xraySpecs: [{ label: "التردد", value: "13.56 MHz" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  mosfet: {
    kind: "mosfet",
    nameAr: "موسفت N-Channel",
    nameEn: "MOSFET N-Ch",
    category: "control",
    width: 110,
    height: 110,
    pins: [
      { id: "gate", label: "G", description: "بوابة", x: 28, y: 100, type: "signal" },
      { id: "drain", label: "D", description: "مصرف", x: 55, y: 100, type: "passive" },
      { id: "source", label: "S", description: "منبع", x: 82, y: 100, type: "ground", voltage: 0 },
    ],
    xrayTitle: "MOSFET",
    xrayDescription: "مفتاح إلكتروني للحمل الثقيل.",
    xraySpecs: [{ label: "التيار", value: "حتى 10 أمبير مع مشتت" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  lcd_20x4: {
    kind: "lcd_20x4",
    nameAr: "شاشة LCD 20x4",
    nameEn: "LCD 20x4 I2C",
    category: "output",
    width: 220,
    height: 120,
    pins: [
      { id: "vcc", label: "VCC", description: "طاقة 5 فولت", x: 44, y: 110, type: "power", voltage: 5 },
      { id: "gnd", label: "GND", description: "أرضي", x: 88, y: 110, type: "ground", voltage: 0 },
      { id: "sda", label: "SDA", description: "بيانات I2C", x: 132, y: 110, type: "signal" },
      { id: "scl", label: "SCL", description: "ساعة I2C", x: 176, y: 110, type: "signal" },
    ],
    xrayTitle: "LCD 20x4",
    xrayDescription: "شاشة 20 حرف × 4 أسطر على ناقل I2C.",
    xraySpecs: [{ label: "الأحرف", value: "80 حرف" }, { label: "الواجهة", value: "I2C" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  dot_matrix: {
    kind: "dot_matrix",
    nameAr: "مصفوفة نقطية 8×8",
    nameEn: "Dot Matrix 8x8",
    category: "output",
    width: 150,
    height: 150,
    pins: [
      { id: "vcc", label: "VCC", description: "طاقة 5 فولت", x: 25, y: 140, type: "power", voltage: 5 },
      { id: "gnd", label: "GND", description: "أرضي", x: 50, y: 140, type: "ground", voltage: 0 },
      { id: "din", label: "DIN", description: "بيانات SPI", x: 75, y: 140, type: "signal" },
      { id: "cs", label: "CS", description: "اختيار", x: 100, y: 140, type: "signal" },
      { id: "clk", label: "CLK", description: "ساعة SPI", x: 125, y: 140, type: "signal" },
    ],
    xrayTitle: "Dot Matrix 8x8",
    xrayDescription: "مصفوفة LED عبر MAX7219.",
    xraySpecs: [{ label: "المصفوفة", value: "8×8" }, { label: "الواجهة", value: "SPI" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  resistor_array: {
    kind: "resistor_array",
    nameAr: "مصفوفة مقاومات",
    nameEn: "Resistor Array",
    category: "control",
    width: 130,
    height: 80,
    pins: [
      { id: "p1", label: "P1", description: "طرف 1", x: 14, y: 70, type: "passive" },
      { id: "p2", label: "P2", description: "طرف 2", x: 29, y: 70, type: "passive" },
      { id: "p3", label: "P3", description: "طرف 3", x: 43, y: 70, type: "passive" },
      { id: "p4", label: "P4", description: "طرف 4", x: 58, y: 70, type: "passive" },
      { id: "p5", label: "P5", description: "طرف 5", x: 72, y: 70, type: "passive" },
      { id: "p6", label: "P6", description: "طرف 6", x: 87, y: 70, type: "passive" },
      { id: "p7", label: "P7", description: "طرف 7", x: 101, y: 70, type: "passive" },
      { id: "p8", label: "P8", description: "طرف 8", x: 116, y: 70, type: "passive" },
    ],
    xrayTitle: "Resistor Array",
    xrayDescription: "أربع مقاومات 10 كيلو في علبة واحدة.",
    xraySpecs: [{ label: "القيمة", value: "4×10kΩ" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  ic_generic: {
    kind: "ic_generic",
    nameAr: "دائرة متكاملة 8 أطراف",
    nameEn: "IC DIP-8",
    category: "control",
    width: 120,
    height: 100,
    pins: [
      { id: "dip1", label: "1", description: "طرف 1", x: 13, y: 90, type: "passive" },
      { id: "dip2", label: "2", description: "طرف 2", x: 27, y: 90, type: "passive" },
      { id: "dip3", label: "3", description: "طرف 3", x: 40, y: 90, type: "passive" },
      { id: "dip4", label: "4", description: "طرف 4", x: 53, y: 90, type: "passive" },
      { id: "dip5", label: "5", description: "طرف 5", x: 67, y: 90, type: "passive" },
      { id: "dip6", label: "6", description: "طرف 6", x: 80, y: 90, type: "passive" },
      { id: "dip7", label: "7", description: "طرف 7", x: 93, y: 90, type: "passive" },
      { id: "dip8", label: "8", description: "طرف 8", x: 107, y: 90, type: "passive" },
    ],
    xrayTitle: "IC DIP-8",
    xrayDescription: "دائرة متكاملة عامة بثمانية أطراف.",
    xraySpecs: [{ label: "العلبة", value: "DIP-8" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  stepper_motor: {
    kind: "stepper_motor",
    nameAr: "محرك خطوي 28BYJ-48",
    nameEn: "Stepper 28BYJ-48",
    category: "output",
    width: 140,
    height: 140,
    pins: [
      { id: "vcc", label: "COM", description: "مشترك", x: 23, y: 130, type: "power", voltage: 5 },
      { id: "a", label: "A", description: "ملف A", x: 47, y: 130, type: "passive" },
      { id: "b", label: "B", description: "ملف B", x: 70, y: 130, type: "passive" },
      { id: "c", label: "C", description: "ملف C", x: 93, y: 130, type: "passive" },
      { id: "d", label: "D", description: "ملف D", x: 117, y: 130, type: "passive" },
    ],
    xrayTitle: "28BYJ-48",
    xrayDescription: "محرك خطوي أحادي القطب مع صندوق تروس.",
    xraySpecs: [{ label: "الخطوة", value: "5.625°/64" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
  speaker: {
    kind: "speaker",
    nameAr: "مكبر صوت 8 أوم",
    nameEn: "Speaker 8Ω",
    category: "output",
    width: 110,
    height: 110,
    pins: [
      { id: "p1", label: "+", description: "طرف موجب", x: 37, y: 100, type: "passive" },
      { id: "p2", label: "-", description: "طرف سالب", x: 73, y: 100, type: "ground", voltage: 0 },
    ],
    xrayTitle: "Speaker 8Ω",
    xrayDescription: "مكبر صوت صغير 8 أوم 0.5 وات.",
    xraySpecs: [{ label: "المعاوقة", value: "8Ω" }],
    internalLayers: ["لوحة الدائرة", "الدوائر الداخلية"],
  },
};

/**
 * Datasheet link for a part. Parts with a known manufacturer PDF use it;
 * everything else gets a clearly-labelled datasheet search, so the link is
 * always real instead of a guessed URL.
 */
export function datasheetFor(spec: ComponentSpec): { href: string; label: string } {
  if (spec.datasheet) return { href: spec.datasheet, label: "الداتاشيت (PDF)" };
  return {
    href: `https://duckduckgo.com/?q=${encodeURIComponent(`${spec.nameEn} datasheet pdf`)}`,
    label: "ابحث عن الداتاشيت",
  };
}
