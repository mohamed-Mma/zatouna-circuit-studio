// ==========================================
// Code Generator 2.0 — مولد الأكواد
// Reads the wiring, assigns GPIOs per board, and emits an
// Arduino sketch with libraries, constants, setup, loop and
// helper functions, plus warnings for pins that cannot do the job.
// ==========================================
import { COMPONENT_CATALOG, type ComponentKind, type PlacedComponent, type Wire } from "../data/catalog";

export type BoardKind = "uno" | "mega" | "nano" | "esp32" | "esp8266" | "pico";

export interface BoardProfile {
  id: BoardKind;
  name: string;
  componentKinds: ComponentKind[];
  logicVolts: number;
  digital: string[];
  pwm: string[];
  analog: string[];
  i2c: { sda: string; scl: string };
  uart: { tx: string; rx: string };
}

const range = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}`);

export const BOARD_PROFILES: Record<BoardKind, BoardProfile> = {
  uno: {
    id: "uno",
    name: "Arduino Uno",
    componentKinds: ["arduino_uno"],
    logicVolts: 5,
    digital: [...range("d", 2, 13)],
    pwm: ["d9", "d10", "d11"],
    analog: ["a0", "a4", "a5"],
    i2c: { sda: "a4", scl: "a5" },
    uart: { tx: "d1", rx: "d0" },
  },
  mega: {
    id: "mega",
    name: "Arduino Mega 2560",
    componentKinds: ["arduino_mega"],
    logicVolts: 5,
    digital: [...range("d", 2, 13)],
    pwm: ["d9", "d10", "d11"],
    analog: ["a0", "a1", "a2"],
    i2c: { sda: "sda20", scl: "scl21" },
    uart: { tx: "tx1", rx: "rx1" },
  },
  nano: {
    id: "nano",
    name: "Arduino Nano",
    componentKinds: [],
    logicVolts: 5,
    digital: [...range("d", 2, 13)],
    pwm: ["d9", "d10", "d11"],
    analog: ["a0", "a4", "a5"],
    i2c: { sda: "a4", scl: "a5" },
    uart: { tx: "d1", rx: "d0" },
  },
  esp32: {
    id: "esp32",
    name: "ESP32 DevKit",
    componentKinds: ["esp32", "esp32_cam"],
    logicVolts: 3.3,
    digital: ["d2", "d21", "d22", "d34"],
    pwm: ["d2"],
    analog: ["d34"],
    i2c: { sda: "d21", scl: "d22" },
    uart: { tx: "tx", rx: "rx" },
  },
  esp8266: {
    id: "esp8266",
    name: "ESP8266 NodeMCU",
    componentKinds: [],
    logicVolts: 3.3,
    digital: ["d2"],
    pwm: ["d2"],
    analog: ["a0"],
    i2c: { sda: "d2", scl: "d2" },
    uart: { tx: "tx", rx: "rx" },
  },
  pico: {
    id: "pico",
    name: "Raspberry Pi Pico",
    componentKinds: [],
    logicVolts: 3.3,
    digital: ["d2"],
    pwm: ["d2"],
    analog: ["a0"],
    i2c: { sda: "d2", scl: "d2" },
    uart: { tx: "tx", rx: "rx" },
  },
};

export interface CodeWarning {
  code: "pin-not-pwm" | "pin-not-analog" | "pin-not-i2c" | "no-board" | "unsupported-part" | "voltage-mismatch";
  message: string;
  compId?: string;
  pinId?: string;
}

export interface PinAssignment {
  compId: string;
  kind: ComponentKind;
  role: string;
  pinId: string;
  codePin: string;
}

export interface GeneratedCode {
  board: BoardKind | null;
  code: string;
  libraries: string[];
  warnings: CodeWarning[];
  pinMap: PinAssignment[];
  functions: string[];
  files: { name: string; content: string }[];
}

const pinToCode = (pinId: string): string => {
  const match = /^d(\d+)$/.exec(pinId);
  if (match) return match[1];
  const analog = /^a(\d+)$/.exec(pinId);
  if (analog) return `A${analog[1]}`;
  if (pinId === "sda20") return "20";
  if (pinId === "scl21") return "21";
  if (pinId === "d2") return "2";
  if (pinId === "d21") return "21";
  if (pinId === "d22") return "22";
  if (pinId === "d34") return "34";
  return pinId.toUpperCase();
};

/** Neighbours of a pin, optionally looking one hop through a series resistor. */
function neighbours(components: PlacedComponent[], wires: Wire[], compId: string, pinId: string) {
  return wires.flatMap((w) => {
    if (w.fromCompId === compId && w.fromPinId === pinId) return [{ compId: w.toCompId, pinId: w.toPinId }];
    if (w.toCompId === compId && w.toPinId === pinId) return [{ compId: w.fromCompId, pinId: w.fromPinId }];
    return [];
  });
}

function boardPinFor(
  components: PlacedComponent[],
  wires: Wire[],
  board: PlacedComponent,
  compId: string,
  pinId: string
): string | null {
  const direct = neighbours(components, wires, compId, pinId);
  const viaPassive = direct.flatMap((n) => {
    const other = components.find((c) => c.id === n.compId);
    if (!other) return [];
    if (!other.kind.startsWith("resistor_")) return [];
    const nextPin = n.pinId === "p1" ? "p2" : "p1";
    return neighbours(components, wires, other.id, nextPin);
  });
  const hit = [...direct, ...viaPassive].find((n) => n.compId === board.id && /^[da]\d+$|^d(2|21|22|34)$|^(sda20|scl21)$/.test(n.pinId));
  return hit ? hit.pinId : null;
}

export function generateCode(
  components: PlacedComponent[],
  wires: Wire[],
  opts: { board?: BoardKind } = {}
): GeneratedCode {
  const warnings: CodeWarning[] = [];
  const pinMap: PinAssignment[] = [];
  const libraries = new Set<string>();
  const functions: string[] = [];

  let boardComp = components.find((c) => ["arduino_uno", "arduino_mega", "esp32", "esp32_cam"].includes(c.kind));
  let boardKind: BoardKind | null = opts.board ?? null;
  if (!boardKind && boardComp) {
    boardKind = Object.values(BOARD_PROFILES).find((p) => p.componentKinds.includes(boardComp!.kind))?.id ?? "uno";
  }
  if (!boardKind) boardKind = "uno";

  if (!boardComp && !opts.board) {
    warnings.push({ code: "no-board", message: "مفيش بوردة في المشروع — الكود مولّد لبوردة Arduino Uno افتراضية." });
    boardComp = { id: "__virtual_board", kind: "arduino_uno", x: 0, y: 0, isOn: true, sliderValue: 50 };
  }
  const profile = BOARD_PROFILES[boardKind];

  const top: string[] = [];
  const globals: string[] = [];
  const setup: string[] = [];
  const loop: string[] = [];

  const assign = (comp: PlacedComponent, role: string, pinId: string, codePin: string): PinAssignment => {
    const entry = { compId: comp.id, kind: comp.kind, role, pinId, codePin };
    pinMap.push(entry);
    return entry;
  };

  const signalPin = (comp: PlacedComponent, pinId: string): string | null => {
    if (!boardComp) return null;
    return boardPinFor(components, wires, boardComp, comp.id, pinId);
  };

  const constName = (comp: PlacedComponent, suffix = "") => {
    const index = components.indexOf(comp);
    return `${comp.kind.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_${index}${suffix}`;
  };

  let counter = 0;
  for (const comp of components) {
    if (boardComp && comp.id === boardComp.id) continue;
    if (["resistor_220", "resistor_1k", "resistor_10k", "capacitor", "inductor", "diode", "zener_diode", "breadboard"].includes(comp.kind)) continue;

    const kind = comp.kind;
    const isLed = kind.startsWith("led_");
    const outPin = isLed ? signalPin(comp, "anode") : null;

    if (isLed && outPin) {
      const name = constName(comp, "_PIN");
      top.push(`const uint8_t ${name} = ${pinToCode(outPin)}; // ${COMPONENT_CATALOG[kind].nameEn}`);
      assign(comp, "digital-output", outPin, pinToCode(outPin));
      setup.push(`pinMode(${name}, OUTPUT);`);
      loop.push(`digitalWrite(${name}, HIGH);`, "delay(500);", `digitalWrite(${name}, LOW);`, "delay(500);");
      continue;
    }

    if (kind === "buzzer" || kind === "relay_5v") {
      const pin = signalPin(comp, kind === "buzzer" ? "pos" : "in");
      if (pin) {
        const name = constName(comp, "_PIN");
        top.push(`const uint8_t ${name} = ${pinToCode(pin)}; // ${COMPONENT_CATALOG[kind].nameEn}`);
        assign(comp, "digital-output", pin, pinToCode(pin));
        setup.push(`pinMode(${name}, OUTPUT);`);
        loop.push(`digitalWrite(${name}, HIGH);`, "delay(200);", `digitalWrite(${name}, LOW);`, "delay(800);");
        continue;
      }
    }

    if (kind === "push_button") {
      const pin = signalPin(comp, "p1a") ?? signalPin(comp, "p2a") ?? signalPin(comp, "p1b");
      if (pin) {
        const name = constName(comp, "_PIN");
        top.push(`const uint8_t ${name} = ${pinToCode(pin)}; // زر ضغط`);
        assign(comp, "digital-input", pin, pinToCode(pin));
        setup.push(`pinMode(${name}, INPUT_PULLUP);`);
        loop.push(`if (digitalRead(${name}) == LOW) {`, '  Serial.println("pressed");', "}", "delay(50);");
        continue;
      }
    }

    if (kind === "potentiometer" || kind === "ldr") {
      const pin = kind === "ldr" ? signalPin(comp, "p1") ?? signalPin(comp, "p2") : signalPin(comp, "wiper");
      if (pin) {
        const name = constName(comp, "_PIN");
        top.push(`const uint8_t ${name} = ${pinToCode(pin)}; // ${COMPONENT_CATALOG[kind].nameEn}`);
        assign(comp, "analog-input", pin, pinToCode(pin));
        if (!profile.analog.includes(pin)) {
          warnings.push({
            code: "pin-not-analog",
            message: `${COMPONENT_CATALOG[kind].nameAr}: ${pin.toUpperCase()} مش مدخل تناظري على ${profile.name}.`,
            compId: comp.id,
            pinId: pin,
          });
        }
        loop.push(`Serial.println(analogRead(${name}));`, "delay(200);");
        continue;
      }
    }

    if (kind === "ultrasonic") {
      const trig = signalPin(comp, "trig");
      const echo = signalPin(comp, "echo");
      if (trig && echo) {
        const trigName = constName(comp, "_TRIG");
        const echoName = constName(comp, "_ECHO");
        top.push(`const uint8_t ${trigName} = ${pinToCode(trig)};`, `const uint8_t ${echoName} = ${pinToCode(echo)};`);
        assign(comp, "digital-output", trig, pinToCode(trig));
        assign(comp, "digital-input", echo, pinToCode(echo));
        setup.push(`pinMode(${trigName}, OUTPUT);`, `pinMode(${echoName}, INPUT);`);
        functions.push("readDistanceCm");
        loop.push(
          `Serial.print("distance: ");`,
          `Serial.print(readDistanceCm());`,
          `Serial.println(" cm");`,
          "delay(200);"
        );
        continue;
      }
    }

    if (kind === "servo_motor") {
      const pin = signalPin(comp, "sig");
      if (pin) {
        libraries.add(profile.logicVolts < 5 ? "ESP32Servo" : "Servo");
        const name = constName(comp);
        globals.push(`Servo ${name};`);
        top.push(`const uint8_t ${name}_PIN = ${pinToCode(pin)};`);
        assign(comp, "pwm-output", pin, pinToCode(pin));
        if (!profile.pwm.includes(pin)) {
          warnings.push({
            code: "pin-not-pwm",
            message: `السيرفو محتاج طرف PWM و${pin.toUpperCase()} مش PWM على ${profile.name}.`,
            compId: comp.id,
            pinId: pin,
          });
        }
        setup.push(`${name}.attach(${name}_PIN);`);
        loop.push(`${name}.write(${Math.round(comp.sliderValue * 1.8)});`, "delay(500);");
        continue;
      }
    }

    if (kind === "hc05") {
      const tx = signalPin(comp, "txd");
      const rx = signalPin(comp, "rxd");
      if (tx && rx) {
        const serial = boardKind === "mega" ? "Serial1" : boardKind === "esp32" ? "Serial2" : "Serial";
        assign(comp, "uart-tx", tx, pinToCode(tx));
        assign(comp, "uart-rx", rx, pinToCode(rx));
        if (serial === "Serial") {
          warnings.push({
            code: "unsupported-part",
            message: "HC-05 على Serial0 بيشارك منفذ الـ USB — استخدم SoftwareSerial على Uno/Nano.",
            compId: comp.id,
          });
          libraries.add("SoftwareSerial");
          globals.push(`SoftwareSerial bt(${pinToCode(rx)}, ${pinToCode(tx)}); // RX, TX`);
          setup.push("bt.begin(9600);");
          loop.push("if (bt.available()) Serial.write(bt.read());");
        } else {
          setup.push(`${serial}.begin(9600);`);
          loop.push(`if (${serial}.available()) Serial.write(${serial}.read());`);
        }
        continue;
      }
    }

    if (kind === "tft_face") {
      const cs = signalPin(comp, "cs");
      const mosi = signalPin(comp, "mosi");
      const sck = signalPin(comp, "sck");
      if (cs) {
        libraries.add("SPI");
        libraries.add("Adafruit_GFX");
        assign(comp, "spi-cs", cs, pinToCode(cs));
        if (mosi) assign(comp, "spi-mosi", mosi, pinToCode(mosi));
        if (sck) assign(comp, "spi-sck", sck, pinToCode(sck));
        top.push(`const uint8_t TFT_CS = ${pinToCode(cs)};`);
        setup.push("SPI.begin();", "pinMode(TFT_CS, OUTPUT);");
        loop.push("digitalWrite(TFT_CS, LOW);", "SPI.transfer(0x00);", "digitalWrite(TFT_CS, HIGH);", "delay(100);");
        continue;
      }
    }

    if (kind === "lcd_i2c" || kind === "lcd_16x2" || kind === "oled_096" || kind === "mpu6050") {
      const sda = signalPin(comp, "sda");
      const scl = signalPin(comp, "scl");
      libraries.add("Wire");
      if (sda && scl) {
        assign(comp, "i2c-sda", sda, pinToCode(sda));
        assign(comp, "i2c-scl", scl, pinToCode(scl));
        if (sda !== profile.i2c.sda || scl !== profile.i2c.scl) {
          warnings.push({
            code: "pin-not-i2c",
            message: `I2C على ${profile.name} بيتوقع SDA=${profile.i2c.sda.toUpperCase()} و SCL=${profile.i2c.scl.toUpperCase()}.`,
            compId: comp.id,
          });
        }
        setup.push("Wire.begin();");
        if (kind === "mpu6050") {
          libraries.add("Adafruit_MPU6050");
          globals.push("Adafruit_MPU6050 imu;");
          setup.push("imu.begin();");
          loop.push("sensors_event_t a, g, temp;", "imu.getEvent(&a, &g, &temp);", 'Serial.println(a.acceleration.x);', "delay(200);");
        } else if (kind === "oled_096") {
          libraries.add("Adafruit_SSD1306");
          libraries.add("Adafruit_GFX");
          globals.push("Adafruit_SSD1306 display(128, 64, &Wire, -1);");
          setup.push("display.begin(SSD1306_SWITCHCAPVCC, 0x3C);", "display.clearDisplay();", "display.setTextSize(1);", "display.setTextColor(SSD1306_WHITE);");
          loop.push('display.clearDisplay();', 'display.setCursor(0, 0);', 'display.println("Zatouna");', "display.display();", "delay(500);");
        } else {
          libraries.add("LiquidCrystal_I2C");
          globals.push("LiquidCrystal_I2C lcd(0x27, 16, 2);");
          setup.push("lcd.init();", "lcd.backlight();");
          loop.push('lcd.setCursor(0, 0);', 'lcd.print("Zatouna");', "delay(500);");
        }
        continue;
      }
    }

    if (kind === "dht11") {
      const pin = signalPin(comp, "data");
      if (pin) {
        libraries.add("DHT");
        const name = constName(comp);
        globals.push(`DHT ${name}(${pinToCode(pin)}, DHT11);`);
        assign(comp, "digital-io", pin, pinToCode(pin));
        setup.push(`${name}.begin();`);
        loop.push(
          `${name}_read();`
        );
        functions.push("readDht11");
        continue;
      }
    }

    if (kind === "neopixel") {
      const pin = signalPin(comp, "din");
      if (pin) {
        libraries.add("Adafruit_NeoPixel");
        const name = constName(comp);
        globals.push(`Adafruit_NeoPixel ${name}(8, ${pinToCode(pin)}, NEO_GRB + NEO_KHZ800);`);
        assign(comp, "digital-output", pin, pinToCode(pin));
        setup.push(`${name}.begin();`, `${name}.show();`);
        loop.push(`${name}.setPixelColor(0, ${name}.Color(0, 128, 255));`, `${name}.show();`, "delay(500);");
        continue;
      }
    }

    if (kind === "l298n") {
      const in1 = signalPin(comp, "in1");
      const in2 = signalPin(comp, "in2");
      if (in1 && in2) {
        const name = constName(comp);
        top.push(`const uint8_t ${name}_IN1 = ${pinToCode(in1)};`, `const uint8_t ${name}_IN2 = ${pinToCode(in2)};`);
        assign(comp, "digital-output", in1, pinToCode(in1));
        assign(comp, "digital-output", in2, pinToCode(in2));
        setup.push(`pinMode(${name}_IN1, OUTPUT);`, `pinMode(${name}_IN2, OUTPUT);`);
        loop.push(
          `digitalWrite(${name}_IN1, HIGH);`,
          `digitalWrite(${name}_IN2, LOW);`,
          "delay(1000);",
          `digitalWrite(${name}_IN1, LOW);`,
          `digitalWrite(${name}_IN2, LOW);`,
          "delay(500);"
        );
        continue;
      }
    }

    if (kind === "fan") {
      const pin = signalPin(comp, "pos");
      if (pin) {
        const name = constName(comp, "_PIN");
        top.push(`const uint8_t ${name} = ${pinToCode(pin)}; // مروحة`);
        assign(comp, "digital-output", pin, pinToCode(pin));
        setup.push(`pinMode(${name}, OUTPUT);`);
        loop.push(`digitalWrite(${name}, HIGH);`, "delay(2000);", `digitalWrite(${name}, LOW);`, "delay(2000);");
        continue;
      }
    }

    if (["pir", "seven_segment", "rgb_led", "transistor_npn", "opamp", "voltage_regulator"].includes(kind)) {
      warnings.push({
        code: "unsupported-part",
        message: `${COMPONENT_CATALOG[kind].nameAr}: محتاج كود مخصص — المولد سايب مكانه تعليق.`,
        compId: comp.id,
      });
      globals.push(`// ${COMPONENT_CATALOG[kind].nameEn}: add your own code here`);
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      counter++;
    }
  }

  const includes = [...libraries].map((lib) => `#include <${lib}.h>`);
  if (libraries.has("ESP32Servo")) includes.push("#include <ESP32Servo.h>");

  const helper: string[] = [];
  if (functions.includes("readDistanceCm")) {
    helper.push(`// reads the HC-SR04 and returns centimetres
long readDistanceCm() {
  digitalWrite(${pinMap.find((p) => p.role === "digital-output" && p.kind === "ultrasonic")?.codePin ?? "TRIG"}, LOW);
  delayMicroseconds(2);
  digitalWrite(${pinMap.find((p) => p.role === "digital-output" && p.kind === "ultrasonic")?.codePin ?? "TRIG"}, HIGH);
  delayMicroseconds(10);
  digitalWrite(${pinMap.find((p) => p.role === "digital-output" && p.kind === "ultrasonic")?.codePin ?? "TRIG"}, LOW);
  long duration = pulseIn(${pinMap.find((p) => p.role === "digital-input" && p.kind === "ultrasonic")?.codePin ?? "ECHO"}, HIGH, 30000);
  return duration / 58;
}`);
  }
  if (functions.includes("readDht11")) {
    const dht = globals.find((g) => g.startsWith("DHT "));
    const name = dht ? dht.split(" ")[1].replace(";", "") : "dht";
    helper.push(`// reads temperature and humidity from the DHT11
void ${name}_read() {
  float t = ${name}.readTemperature();
  float h = ${name}.readHumidity();
  if (isnan(t) || isnan(h)) { Serial.println("DHT read failed"); return; }
  Serial.print("temp: "); Serial.print(t);
  Serial.print(" C  humidity: "); Serial.print(h); Serial.println(" %");
  delay(2000);
}`);
  }

  const body = (lines: string[]) => (lines.length ? lines.map((l) => `  ${l}`).join("\n") : "  // empty");
  const sketchName = "zatouna_sketch";
  const code = [
    `// ${profile.name} — generated by Zatouna Circuit Studio 2.0`,
    `// ${pinMap.length} pin assignment(s) from the wiring on the canvas`,
    ...(includes.length ? ["", ...includes] : []),
    "",
    ...top,
    ...(globals.length ? ["", ...globals] : []),
    "",
    "void setup() {",
    "  Serial.begin(9600);",
    body(setup),
    "}",
    "",
    "void loop() {",
    body(loop.length ? loop : ["// wire an output or a sensor to the board to get a loop"]),
    "}",
    ...(helper.length ? ["", ...helper] : []),
    "",
  ].join("\n");

  return {
    board: boardKind,
    code,
    libraries: [...libraries],
    warnings,
    pinMap,
    functions,
    files: [{ name: `${sketchName}.ino`, content: code }],
  };
}
