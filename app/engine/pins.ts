// ==========================================
// Electrical Pin System — نظام الأطراف الكهربائية
// Every pin gets a domain, a direction, a voltage range and a
// current limit. Connections are checked before they are drawn,
// so an incompatible wire is reported instead of silently accepted.
// ==========================================
import { COMPONENT_CATALOG, type ComponentKind, type PinDef, type PlacedComponent, type Wire } from "../data/catalog";

export type PinDomain =
  | "power"
  | "ground"
  | "digital"
  | "analog"
  | "pwm"
  | "i2c"
  | "spi"
  | "uart"
  | "passive";

export type PinDirection = "in" | "out" | "io" | "none";

export interface PinCapability {
  domain: PinDomain;
  direction: PinDirection;
  /** acceptable voltage range at this pin */
  vMin: number;
  vMax: number;
  /** current limit in mA */
  iMaxMa: number;
  /** nominal logic level */
  logicLevel: number;
  protocol?: "i2c_sda" | "i2c_scl" | "spi_mosi" | "spi_miso" | "spi_sck" | "spi_cs" | "uart_tx" | "uart_rx";
  /** true when the pin can drive a real analog output (DAC) rather than PWM only */
  analogOut?: boolean;
}

export interface PinRef {
  compId: string;
  kind: ComponentKind;
  pin: PinDef;
  cap: PinCapability;
}

export interface PinIssue {
  code: string;
  severity: "error" | "warning" | "info";
  message: string;
  suggestion: string;
  a: PinRef;
  b: PinRef;
}

const cap = (c: Partial<PinCapability> & Pick<PinCapability, "domain">): PinCapability => ({
  direction: c.domain === "ground" ? "none" : c.domain === "passive" ? "io" : "io",
  vMin: 0,
  vMax: 5.5,
  iMaxMa: 40,
  logicLevel: 5,
  ...c,
});

const MCU_PIN_SETS: Record<string, (pin: PinDef, kind: ComponentKind) => PinCapability | null> = {
  arduino_uno: (pin) => {
    const id = pin.id;
    if (id.startsWith("gnd")) return cap({ domain: "ground", vMax: 0, iMaxMa: 200 });
    if (id === "v5") return cap({ domain: "power", direction: "out", vMax: 5.25, iMaxMa: 500, logicLevel: 5 });
    if (id === "v33") return cap({ domain: "power", direction: "out", vMax: 3.35, iMaxMa: 50, logicLevel: 3.3 });
    if (id === "vin") return cap({ domain: "power", direction: "in", vMin: 7, vMax: 12, iMaxMa: 1000 });
    if (id === "a4") return cap({ domain: "analog", direction: "in", vMax: 5, protocol: "i2c_sda" });
    if (id === "a5") return cap({ domain: "analog", direction: "in", vMax: 5, protocol: "i2c_scl" });
    if (id.startsWith("a")) return cap({ domain: "analog", direction: "in", vMax: 5 });
    if (id === "d11") return cap({ domain: "spi", protocol: "spi_mosi", vMax: 5, iMaxMa: 40 });
    if (id === "d12") return cap({ domain: "spi", protocol: "spi_miso", vMax: 5, iMaxMa: 40 });
    if (id === "d13") return cap({ domain: "spi", protocol: "spi_sck", vMax: 5, iMaxMa: 40 });
    if (id === "d10") return cap({ domain: "spi", protocol: "spi_cs", vMax: 5, iMaxMa: 40 });
    if (["d9", "d6", "d5", "d3"].includes(id)) return cap({ domain: "pwm", direction: "out", vMax: 5, iMaxMa: 40 });
    if (id.startsWith("d")) return cap({ domain: "digital", vMax: 5, iMaxMa: 40 });
    return null;
  },
  arduino_mega: (pin) => {
    const id = pin.id;
    if (id.startsWith("gnd")) return cap({ domain: "ground", vMax: 0, iMaxMa: 200 });
    if (id === "v5") return cap({ domain: "power", direction: "out", vMax: 5.25, iMaxMa: 800 });
    if (id === "v33") return cap({ domain: "power", direction: "out", vMax: 3.35, iMaxMa: 50, logicLevel: 3.3 });
    if (id === "vin") return cap({ domain: "power", direction: "in", vMin: 7, vMax: 12, iMaxMa: 1000 });
    if (id === "tx1") return cap({ domain: "uart", direction: "out", protocol: "uart_tx" });
    if (id === "rx1") return cap({ domain: "uart", direction: "in", protocol: "uart_rx" });
    if (id === "sda20") return cap({ domain: "i2c", protocol: "i2c_sda" });
    if (id === "scl21") return cap({ domain: "i2c", protocol: "i2c_scl" });
    if (id === "d51") return cap({ domain: "spi", protocol: "spi_mosi", vMax: 5 });
    if (id === "d50") return cap({ domain: "spi", protocol: "spi_miso", vMax: 5 });
    if (id === "d52") return cap({ domain: "spi", protocol: "spi_sck", vMax: 5 });
    if (id === "d53") return cap({ domain: "spi", protocol: "spi_cs", vMax: 5 });
    if (id.startsWith("a")) return cap({ domain: "analog", direction: "in", vMax: 5 });
    if (["d11", "d10", "d9"].includes(id)) return cap({ domain: "pwm", direction: "out", vMax: 5 });
    if (id.startsWith("d")) return cap({ domain: "digital", vMax: 5 });
    return null;
  },
  esp32: (pin) => {
    const id = pin.id;
    if (id.startsWith("gnd")) return cap({ domain: "ground", vMax: 0, iMaxMa: 200, logicLevel: 3.3 });
    if (id === "v33") return cap({ domain: "power", direction: "out", vMax: 3.35, iMaxMa: 500, logicLevel: 3.3 });
    if (id === "vin") return cap({ domain: "power", direction: "in", vMin: 4.5, vMax: 5.5, iMaxMa: 500, logicLevel: 3.3 });
    if (id === "d21") return cap({ domain: "i2c", protocol: "i2c_sda", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d22") return cap({ domain: "i2c", protocol: "i2c_scl", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d34") return cap({ domain: "analog", direction: "in", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d23") return cap({ domain: "spi", protocol: "spi_mosi", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d19") return cap({ domain: "spi", protocol: "spi_miso", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d18") return cap({ domain: "spi", protocol: "spi_sck", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d5") return cap({ domain: "spi", protocol: "spi_cs", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d25" || id === "d26")
      return cap({ domain: "analog", direction: "out", vMax: 3.3, logicLevel: 3.3, analogOut: true });
    if (id.startsWith("d")) return cap({ domain: "pwm", direction: "out", vMax: 3.6, iMaxMa: 12, logicLevel: 3.3 });
    return null;
  },
  arduino_nano: (pin) => {
    const id = pin.id;
    if (id === "gnd") return cap({ domain: "ground", vMax: 0, iMaxMa: 200 });
    if (id === "v5") return cap({ domain: "power", direction: "out", vMax: 5.25, iMaxMa: 500, logicLevel: 5 });
    if (id === "v33") return cap({ domain: "power", direction: "out", vMax: 3.35, iMaxMa: 50, logicLevel: 3.3 });
    if (id === "vin") return cap({ domain: "power", direction: "in", vMin: 7, vMax: 12, iMaxMa: 1000 });
    if (id === "a4") return cap({ domain: "analog", direction: "in", vMax: 5, protocol: "i2c_sda" });
    if (id === "a5") return cap({ domain: "analog", direction: "in", vMax: 5, protocol: "i2c_scl" });
    if (id.startsWith("a")) return cap({ domain: "analog", direction: "in", vMax: 5 });
    if (id === "d11") return cap({ domain: "spi", protocol: "spi_mosi", vMax: 5, iMaxMa: 40 });
    if (id === "d12") return cap({ domain: "spi", protocol: "spi_miso", vMax: 5, iMaxMa: 40 });
    if (id === "d13") return cap({ domain: "spi", protocol: "spi_sck", vMax: 5, iMaxMa: 40 });
    if (id === "d10") return cap({ domain: "spi", protocol: "spi_cs", vMax: 5, iMaxMa: 40 });
    if (["d9", "d6", "d5", "d3"].includes(id)) return cap({ domain: "pwm", direction: "out", vMax: 5, iMaxMa: 40 });
    if (id.startsWith("d")) return cap({ domain: "digital", vMax: 5, iMaxMa: 40 });
    return null;
  },
  esp8266: (pin) => {
    const id = pin.id;
    if (id === "gnd") return cap({ domain: "ground", vMax: 0, logicLevel: 3.3 });
    if (id === "v33") return cap({ domain: "power", direction: "out", vMax: 3.45, iMaxMa: 500, logicLevel: 3.3 });
    if (id === "vin") return cap({ domain: "power", direction: "in", vMin: 4.5, vMax: 5.5, iMaxMa: 500, logicLevel: 3.3 });
    if (id === "a1") return cap({ domain: "analog", direction: "in", vMax: 3.3, logicLevel: 3.3 });
    if (id === "d5") return cap({ domain: "spi", protocol: "spi_sck", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d6") return cap({ domain: "spi", protocol: "spi_miso", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d7") return cap({ domain: "spi", protocol: "spi_mosi", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d8") return cap({ domain: "spi", protocol: "spi_cs", vMax: 3.6, logicLevel: 3.3 });
    if (id === "d1" || id === "d2") return cap({ domain: "i2c", protocol: id === "d1" ? "i2c_scl" : "i2c_sda", vMax: 3.6, logicLevel: 3.3 });
    if (id.startsWith("d")) return cap({ domain: "pwm", direction: "out", vMax: 3.6, iMaxMa: 12, logicLevel: 3.3 });
    return null;
  },
  pico: (pin) => {
    const id = pin.id;
    if (id === "gnd") return cap({ domain: "ground", vMax: 0, logicLevel: 3.3 });
    if (id === "v33") return cap({ domain: "power", direction: "out", vMax: 3.3, iMaxMa: 300, logicLevel: 3.3 });
    if (id === "vsys") return cap({ domain: "power", direction: "in", vMin: 1.8, vMax: 5.5, iMaxMa: 500, logicLevel: 3.3 });
    if (id === "gp26" || id === "gp27" || id === "gp28")
      return cap({ domain: "analog", direction: "in", vMax: 3.3, logicLevel: 3.3 });
    if (id === "gp19") return cap({ domain: "spi", protocol: "spi_mosi", vMax: 3.3, logicLevel: 3.3 });
    if (id === "gp16") return cap({ domain: "spi", protocol: "spi_miso", vMax: 3.3, logicLevel: 3.3 });
    if (id === "gp18") return cap({ domain: "spi", protocol: "spi_sck", vMax: 3.3, logicLevel: 3.3 });
    if (id === "gp17") return cap({ domain: "spi", protocol: "spi_cs", vMax: 3.3, logicLevel: 3.3 });
    if (id === "gp4" || id === "gp5") return cap({ domain: "i2c", protocol: id === "gp4" ? "i2c_sda" : "i2c_scl", vMax: 3.3, logicLevel: 3.3 });
    if (id.startsWith("gp")) return cap({ domain: "pwm", direction: "out", vMax: 3.3, iMaxMa: 12, logicLevel: 3.3 });
    return null;
  },
  esp32_cam: (pin) => {
    const id = pin.id;
    if (id === "v5") return cap({ domain: "power", direction: "in", vMin: 4.5, vMax: 5.5, iMaxMa: 300 });
    if (id === "gnd") return cap({ domain: "ground", vMax: 0, logicLevel: 3.3 });
    if (id === "rx") return cap({ domain: "uart", direction: "in", protocol: "uart_rx", vMax: 3.6, logicLevel: 3.3 });
    if (id === "tx") return cap({ domain: "uart", direction: "out", protocol: "uart_tx", vMax: 3.6, logicLevel: 3.3 });
    return null;
  },
};

const MODULE_PINS: Partial<Record<ComponentKind, (pin: PinDef) => PinCapability | null>> = {
  ultrasonic: (pin) => {
    if (pin.id === "vcc") return cap({ domain: "power", direction: "in", vMin: 4.5, vMax: 5.5, iMaxMa: 20 });
    if (pin.id === "gnd") return cap({ domain: "ground", vMax: 0 });
    if (pin.id === "trig") return cap({ domain: "digital", direction: "in", vMax: 5.5 });
    if (pin.id === "echo") return cap({ domain: "digital", direction: "out", vMax: 5.5 });
    return null;
  },
  hc05: (pin) => {
    if (pin.id === "vcc") return cap({ domain: "power", direction: "in", vMin: 3.6, vMax: 6, iMaxMa: 50 });
    if (pin.id === "gnd") return cap({ domain: "ground", vMax: 0 });
    if (pin.id === "txd") return cap({ domain: "uart", direction: "out", protocol: "uart_tx", vMax: 5.5, logicLevel: 3.3 });
    if (pin.id === "rxd") return cap({ domain: "uart", direction: "in", protocol: "uart_rx", vMax: 5.5, logicLevel: 3.3 });
    return null;
  },
  lcd_i2c: (pin) => {
    if (pin.id === "vcc") return cap({ domain: "power", direction: "in", vMin: 4.5, vMax: 5.5, iMaxMa: 100 });
    if (pin.id === "gnd") return cap({ domain: "ground", vMax: 0 });
    if (pin.id === "sda") return cap({ domain: "i2c", protocol: "i2c_sda", vMax: 5.5 });
    if (pin.id === "scl") return cap({ domain: "i2c", protocol: "i2c_scl", vMax: 5.5 });
    return null;
  },
  tft_face: (pin) => {
    if (pin.id === "vcc") return cap({ domain: "power", direction: "in", vMin: 4.5, vMax: 5.5, iMaxMa: 150 });
    if (pin.id === "gnd") return cap({ domain: "ground", vMax: 0 });
    if (pin.id === "cs") return cap({ domain: "spi", direction: "in", protocol: "spi_cs", vMax: 5.5 });
    return null;
  },
  relay_5v: (pin) => {
    if (pin.id === "vcc") return cap({ domain: "power", direction: "in", vMin: 4.5, vMax: 5.5, iMaxMa: 90 });
    if (pin.id === "gnd") return cap({ domain: "ground", vMax: 0 });
    if (pin.id === "in") return cap({ domain: "digital", direction: "in", vMax: 5.5 });
    return cap({ domain: "passive", vMax: 250, iMaxMa: 10000 });
  },
  servo_motor: (pin) => {
    if (pin.id === "vcc") return cap({ domain: "power", direction: "in", vMin: 4.8, vMax: 6, iMaxMa: 650 });
    if (pin.id === "gnd") return cap({ domain: "ground", vMax: 0 });
    if (pin.id === "sig") return cap({ domain: "pwm", direction: "in", vMax: 5.5 });
    return null;
  },
  dht11: (pin) => {
    if (pin.id === "vcc") return cap({ domain: "power", direction: "in", vMin: 3, vMax: 5.5, iMaxMa: 5 });
    if (pin.id === "gnd") return cap({ domain: "ground", vMax: 0 });
    if (pin.id === "data") return cap({ domain: "digital", vMax: 5.5 });
    return null;
  },
  l298n: (pin) => {
    if (pin.id === "v12") return cap({ domain: "power", direction: "in", vMin: 5, vMax: 35, iMaxMa: 4000 });
    if (pin.id === "gnd") return cap({ domain: "ground", vMax: 0, iMaxMa: 4000 });
    if (pin.id === "v5") return cap({ domain: "power", direction: "out", vMax: 5.25, iMaxMa: 500 });
    if (pin.id.startsWith("in")) return cap({ domain: "digital", direction: "in", vMax: 5.5 });
    if (pin.id.startsWith("out")) return cap({ domain: "power", direction: "out", vMax: 35, iMaxMa: 2000 });
    return null;
  },
  breadboard: (pin) => {
    if (pin.id.startsWith("tp") || pin.id.startsWith("tn")) return cap({ domain: "passive", vMax: 36, iMaxMa: 2000 });
    return cap({ domain: "passive", vMax: 36, iMaxMa: 1000 });
  },
};

/** Resolve the electrical capability of one pin. */
export function pinCapability(kind: ComponentKind, pin: PinDef): PinCapability {
  const mcu = MCU_PIN_SETS[kind];
  if (mcu) {
    const c = mcu(pin, kind);
    if (c) return c;
  }
  const mod = MODULE_PINS[kind];
  if (mod) {
    const c = mod(pin);
    if (c) return c;
  }
  // generic fallback from the catalog pin type
  if (pin.type === "power") {
    return cap({ domain: "power", direction: "out", vMax: pin.voltage ?? 5, logicLevel: pin.voltage ?? 5 });
  }
  if (pin.type === "ground") return cap({ domain: "ground", vMax: 0, logicLevel: 0 });
  if (pin.type === "signal") return cap({ domain: "digital", vMax: 5.5 });
  return cap({ domain: "passive", vMax: 36, iMaxMa: 1000 });
}

/** Pins that can produce an analog output: a real DAC, or PWM as the usual stand-in. */
export function analogOutputPins(kind: ComponentKind): { pinId: string; dac: boolean }[] {
  const spec = COMPONENT_CATALOG[kind];
  if (!spec) return [];
  const out: { pinId: string; dac: boolean }[] = [];
  for (const pin of spec.pins) {
    const c = pinCapability(kind, pin);
    if (c.analogOut) out.push({ pinId: pin.id, dac: true });
    else if (c.domain === "pwm" && (c.direction === "out" || c.direction === "io")) out.push({ pinId: pin.id, dac: false });
  }
  return out;
}

/** Pins that carry SPI, with the role each one plays. */
export function spiPins(kind: ComponentKind): { pinId: string; role: "mosi" | "miso" | "sck" | "cs" }[] {
  const spec = COMPONENT_CATALOG[kind];
  if (!spec) return [];
  const roleOf = (protocol?: string) =>
    protocol === "spi_mosi" ? "mosi" : protocol === "spi_miso" ? "miso" : protocol === "spi_sck" ? "sck" : protocol === "spi_cs" ? "cs" : null;
  const out: { pinId: string; role: "mosi" | "miso" | "sck" | "cs" }[] = [];
  for (const pin of spec.pins) {
    const role = roleOf(pinCapability(kind, pin).protocol);
    if (role) out.push({ pinId: pin.id, role });
  }
  return out;
}

export function pinRef(comp: PlacedComponent, pinId: string): PinRef | null {
  const spec = COMPONENT_CATALOG[comp.kind];
  const pin = spec?.pins.find((p) => p.id === pinId);
  if (!pin) return null;
  return { compId: comp.id, kind: comp.kind, pin, cap: pinCapability(comp.kind, pin) };
}

const isOutput = (c: PinCapability) => c.direction === "out" || c.direction === "io";

/** A pin that carries a bus protocol is compared as that bus, not as its base domain. */
function family(c: PinCapability): PinDomain {
  if (c.protocol?.startsWith("i2c")) return "i2c";
  if (c.protocol?.startsWith("uart")) return "uart";
  if (c.protocol?.startsWith("spi")) return "spi";
  if (c.domain === "pwm") return "digital";
  return c.domain;
}
const isInput = (c: PinCapability) => c.direction === "in" || c.direction === "io";

/** Check one proposed connection. Returns null when it is electrically fine. */
export function checkConnection(a: PinRef, b: PinRef): PinIssue | null {
  const A = a.cap;
  const B = b.cap;
  const mk = (code: string, severity: PinIssue["severity"], message: string, suggestion: string): PinIssue => ({
    code,
    severity,
    message,
    suggestion,
    a,
    b,
  });

  // ground to ground is always fine
  if (A.domain === "ground" && B.domain === "ground") return null;

  if ((A.domain === "power" && B.domain === "ground") || (A.domain === "ground" && B.domain === "power")) {
    return mk(
      "short-power-ground",
      "error",
      "توصيل مباشر بين طرف طاقة وطرف أرضي (قصر كهربائي).",
      "افصل السلك، ولو عايز تقيس التيار استخدم مقاومة أو حمل في المسار."
    );
  }

  if (A.domain === "power" && B.domain === "power") {
    const bothOut = isOutput(A) && isOutput(B);
    if (bothOut && Math.abs(A.logicLevel - B.logicLevel) > 0.2) {
      return mk(
        "power-conflict",
        "error",
        `مخرجات طاقة بجهدين مختلفين (${A.logicLevel}V و ${B.logicLevel}V).`,
        "غذي كل جزء من مصدر واحد، أو استخدم منظم جهد بدل ربط المخرجين."
      );
    }
    const src = A.logicLevel >= B.logicLevel ? A : B;
    const dst = src === A ? B : A;
    if (isInput(dst) && src.logicLevel > dst.vMax + 1e-9) {
      return mk(
        "power-overvoltage",
        "error",
        `الطرف المستقبل يتحمل حتى ${dst.vMax}V والطرف الآخر يقدم ${src.logicLevel}V.`,
        "استخدم منظم جهد أو مقسم جهد قبل الطرف."
      );
    }
    return null;
  }

  if (A.domain === "power" && ["digital", "analog", "pwm", "i2c", "uart", "spi"].includes(B.domain)) {
    return mk(
      "power-to-signal",
      "error",
      "طرف طاقة متوصل بطرف إشارة.",
      "وصّل الطاقة على VCC/GND فقط، والإشارة على طرف رقمي أو تناظري."
    );
  }
  if (B.domain === "power" && ["digital", "analog", "pwm", "i2c", "uart", "spi"].includes(A.domain)) {
    return mk(
      "power-to-signal",
      "error",
      "طرف إشارة متوصل بطرف طاقة.",
      "وصّل الطاقة على VCC/GND فقط، والإشارة على طرف رقمي أو تناظري."
    );
  }

  if (A.domain === "ground" && B.domain !== "ground" && B.domain !== "passive") {
    return mk("ground-to-signal", "warning", "طرف أرضي متوصل بطرف إشارة.", "تأكد إنك مش بتأرّض خط الإشارة بالغلط.");
  }
  if (B.domain === "ground" && A.domain !== "ground" && A.domain !== "passive") {
    return mk("ground-to-signal", "warning", "طرف إشارة متوصل بطرف أرضي.", "تأكد إنك مش بتأرّض خط الإشارة بالغلط.");
  }

  // voltage tolerance of the receiving pin wins over every other signal rule
  const driver = A.direction === "out" ? A : B.direction === "out" ? B : null;
  const receiver = driver === A ? B : A;
  if (driver && receiver && family(receiver) !== "passive" && receiver.domain !== "ground" && driver.logicLevel > receiver.vMax + 1e-9) {
    return mk(
      "overvoltage-pin",
      "error",
      `إشارة ${driver.logicLevel}V على طرف يتحمل ${receiver.vMax}V.`,
      "استخدم level shifter أو مقسم جهد، وإلا الطرف هيتلف."
    );
  }

  // two drivers on one net
  if (isOutput(A) && isOutput(B) && family(A) === family(B) && ["digital", "analog"].includes(family(A))) {
    return mk(
      "output-conflict",
      "error",
      "مخرجان رقميان متوصلان مع بعض.",
      "كل مخرج يروح لمدخل منفصل؛ ربط مخرجين ببعض يعمل تضارب وتلف."
    );
  }

  // UART must cross
  if (family(A) === "uart" && family(B) === "uart") {
    if (A.protocol === B.protocol) {
      return mk("uart-swap", "error", "TX متوصل بـ TX (أو RX بـ RX).", "وصّل TX بـ RX و RX بـ TX.");
    }
    if (A.logicLevel > B.vMax + 1e-9 || B.logicLevel > A.vMax + 1e-9) {
      return mk("uart-level", "warning", "مستوى الجهد المنطقي مختلف بين الطرفين.", "استخدم level shifter أو مقسم جهد.");
    }
    return null;
  }

  if (family(A) === "i2c" && family(B) === "i2c") {
    if (A.protocol !== B.protocol) {
      return mk("i2c-swap", "error", "SDA متوصل بـ SCL.", "وصّل SDA بـ SDA و SCL بـ SCL.");
    }
    if (A.vMax < B.logicLevel || B.vMax < A.logicLevel) {
      return mk("i2c-level", "warning", "الجهد المنطقي مختلف على ناقل I2C.", "استخدم level shifter.");
    }
    return null;
  }

  // voltage tolerance of the receiving pin
  const source = isOutput(A) ? A : isOutput(B) ? B : null;
  const sink = source === A ? B : A;
  if (source && sink && sink.domain !== "passive" && sink.domain !== "ground" && source.logicLevel > sink.vMax + 1e-9) {
    return mk(
      "overvoltage-pin",
      "error",
      `إشارة ${source.logicLevel}V على طرف يتحمل ${sink.vMax}V.`,
      "استخدم level shifter أو مقسم جهد، وإلا الطرف هيتلف."
    );
  }
  if (source && sink && sink.domain !== "passive" && sink.domain !== "ground" && source.logicLevel > sink.logicLevel + 0.6) {
    return mk(
      "level-mismatch",
      "warning",
      `مستوى ${source.logicLevel}V على مدخل ${sink.logicLevel}V.`,
      "غالبًا هيشتغل، لكن الأفضل level shifter."
    );
  }

  if (A.domain === "analog" && B.domain === "pwm") {
    return mk("pwm-to-analog", "info", "خرج PWM على مدخل تناظري.", "PWM هيتقري كجهد متوسط؛ لو محتاج تناظري حقيقي استخدم فلتر RC.");
  }

  return null;
}

/** Check every wire in the project. */
export function analyzeConnections(components: PlacedComponent[], wires: Wire[]): PinIssue[] {
  const byId = new Map(components.map((c) => [c.id, c]));
  const issues: PinIssue[] = [];
  const seen = new Set<string>();
  for (const w of wires) {
    const ca = byId.get(w.fromCompId);
    const cb = byId.get(w.toCompId);
    if (!ca || !cb) continue;
    const a = pinRef(ca, w.fromPinId);
    const b = pinRef(cb, w.toPinId);
    if (!a || !b) continue;
    const issue = checkConnection(a, b);
    if (!issue) continue;
    const key = [issue.code, a.compId, a.pin.id, b.compId, b.pin.id].sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    issues.push(issue);
  }
  return issues;
}

/** Human readable summary of a pin, used by the pin info panel. */
export function describePin(kind: ComponentKind, pin: PinDef): string {
  const c = pinCapability(kind, pin);
  const dir = c.direction === "in" ? "مدخل" : c.direction === "out" ? "مخرج" : c.direction === "io" ? "ثنائي الاتجاه" : "مرجع";
  const range = c.domain === "ground" ? "0V" : `${c.vMin}–${c.vMax}V`;
  return `${dir} • ${c.domain.toUpperCase()} • ${range} • حد التيار ${c.iMaxMa}mA`;
}
