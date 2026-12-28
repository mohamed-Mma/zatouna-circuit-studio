import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "./catalog";

const BOARDS = ["arduino_uno", "arduino_mega", "esp32"];

// بيولد كود مبدئي من الأسلاك المتوصلة بأطراف البوردة (مباشرة أو عن طريق مقاومة)
export function arduinoCode(components: PlacedComponent[], wires: Wire[]) {
  const board = components.find((c) => BOARDS.includes(c.kind));
  if (!board) return "// ضيف Arduino أو ESP32 الأول";

  const neighbors = (comp: string, pin: string) =>
    wires.flatMap((w) => {
      if (w.fromCompId === comp && w.fromPinId === pin) return [{ comp: w.toCompId, pin: w.toPinId }];
      if (w.toCompId === comp && w.toPinId === pin) return [{ comp: w.fromCompId, pin: w.fromPinId }];
      return [];
    });

  // رقم طرف البوردة المتوصل بطرف القطعة
  const boardPin = (comp: string, pin: string): string | null => {
    const direct = neighbors(comp, pin);
    const viaResistor = direct.flatMap((n) =>
      components.find((c) => c.id === n.comp)?.kind.startsWith("resistor_") ? neighbors(n.comp, n.pin === "p1" ? "p2" : "p1") : []
    );
    const hit = [...direct, ...viaResistor].find((n) => n.comp === board.id && /^[da]\d+$/.test(n.pin));
    if (!hit) return null;
    return hit.pin.startsWith("a") ? hit.pin.toUpperCase() : hit.pin.slice(1);
  };

  const top: string[] = [];
  const setup: string[] = ["Serial.begin(9600);"];
  const loop: string[] = [];

  components.forEach((c, i) => {
    const name = `${c.kind}_${i}`;
    const pin = (id: string) => boardPin(c.id, id);
    const declare = (value: string, mode: string, suffix = "") => {
      top.push(`const int ${name}${suffix} = ${value};`);
      setup.push(`pinMode(${name}${suffix}, ${mode});`);
    };
    const out = c.kind.startsWith("led_") ? pin("anode") : c.kind === "buzzer" ? pin("pos") : c.kind === "relay_5v" ? pin("in") : null;

    if (out) {
      declare(out, "OUTPUT");
      loop.push(`digitalWrite(${name}, HIGH);`, "delay(500);", `digitalWrite(${name}, LOW);`, "delay(500);");
    } else if (c.kind === "ultrasonic" && pin("trig") && pin("echo")) {
      declare(pin("trig")!, "OUTPUT", "_trig");
      declare(pin("echo")!, "INPUT", "_echo");
      loop.push(
        `digitalWrite(${name}_trig, LOW);`, "delayMicroseconds(2);",
        `digitalWrite(${name}_trig, HIGH);`, "delayMicroseconds(10);",
        `digitalWrite(${name}_trig, LOW);`,
        `Serial.println(pulseIn(${name}_echo, HIGH) / 58); // cm`, "delay(200);"
      );
    } else if (c.kind === "servo_motor" && pin("sig")) {
      const lib = board.kind === "esp32" ? "ESP32Servo" : "Servo";
      if (!top.includes(`#include <${lib}.h>`)) top.unshift(`#include <${lib}.h>`);
      top.push(`Servo ${name};`);
      setup.push(`${name}.attach(${pin("sig")});`);
      loop.push(`${name}.write(${Math.round(c.sliderValue * 1.8)});`, "delay(500);");
    } else if (c.kind === "push_button") {
      const p = pin("p1a") ?? pin("p1b") ?? pin("p2a") ?? pin("p2b");
      if (!p) return;
      declare(p, "INPUT_PULLUP"); // الطرف التاني للزرار يروح GND
      loop.push(`Serial.println(digitalRead(${name}) == LOW ? "pressed" : "released");`, "delay(100);");
    } else if (c.kind === "potentiometer" || c.kind === "ldr") {
      const p = c.kind === "ldr" ? (pin("p1") ?? pin("p2")) : pin("wiper");
      if (!p) return;
      declare(p, "INPUT");
      loop.push(`Serial.println(analogRead(${name}));`, "delay(200);");
    } else if (c.id !== board.id && !c.kind.startsWith("resistor_") && COMPONENT_CATALOG[c.kind].pins.some((x) => pin(x.id))) {
      top.push(`// ${COMPONENT_CATALOG[c.kind].nameEn}: محتاجة مكتبة أو كود خاص بيها`);
    }
  });

  if (!loop.length) loop.push("// وصل LED أو حساس بأطراف البوردة علشان يتولد كود");
  const body = (lines: string[]) => lines.map((l) => `  ${l}`).join("\n");
  return `${top.join("\n")}\n\nvoid setup() {\n${body(setup)}\n}\n\nvoid loop() {\n${body(loop)}\n}\n`;
}
