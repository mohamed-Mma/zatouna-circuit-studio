import type { ComponentKind, PlacedComponent, Wire, SimResult } from "./catalog";
import { COMPONENT_CATALOG } from "./catalog";
// ==========================================
// 4. محرك المحاكاة الفيزيائية اللحظية
// ==========================================
export function runCircuitSimulation(
  components: PlacedComponent[],
  wires: Wire[],
  isRunning: boolean
): Record<string, SimResult> {
  const results: Record<string, SimResult> = {};
  components.forEach((c) => {
    results[c.id] = {
      powered: false,
      voltage: 0,
      currentMa: 0,
      burned: false,
      statusText: isRunning ? "دائرة مفتوحة (تأكد من توصيل VCC و GND)" : "المحاكاة متوقفة",
    };
  });

  if (!isRunning) return results;

  type Edge = { to: string; r: number; drop: number; dir?: "fwd" | "back" };
  const adj: Record<string, Edge[]> = {};
  const push = (a: string, e: Edge) => (adj[a] ??= []).push(e);
  const addEdge = (a: string, b: string, r: number) => {
    push(a, { to: b, r, drop: 0 });
    push(b, { to: a, r, drop: 0 });
  };
  wires.forEach((w) => {
    addEdge(`${w.fromCompId}:${w.fromPinId}`, `${w.toCompId}:${w.toPinId}`, 0.01);
  });

  components.forEach((c) => {
    if (c.kind === "resistor_220") addEdge(`${c.id}:p1`, `${c.id}:p2`, 220);
    else if (c.kind === "resistor_1k") addEdge(`${c.id}:p1`, `${c.id}:p2`, 1000);
    else if (c.kind === "resistor_10k") addEdge(`${c.id}:p1`, `${c.id}:p2`, 10000);
    else if (c.kind === "ldr") {
      const r = Math.max(400, ((100 - c.sliderValue) / 100) * 50000);
      addEdge(`${c.id}:p1`, `${c.id}:p2`, r);
    } else if (c.kind === "potentiometer") {
      const r1 = Math.max(5, ((100 - c.sliderValue) / 100) * 1000);
      const r2 = Math.max(5, (c.sliderValue / 100) * 1000);
      addEdge(`${c.id}:p1`, `${c.id}:wiper`, r1);
      addEdge(`${c.id}:wiper`, `${c.id}:p3`, r2);
    } else if (c.kind === "switch_spdt") {
      if (c.isOn) addEdge(`${c.id}:common`, `${c.id}:p2`, 0.05);
      else addEdge(`${c.id}:common`, `${c.id}:p1`, 0.05);
    } else if (c.kind === "push_button") {
      addEdge(`${c.id}:p1a`, `${c.id}:p1b`, 0.01);
      addEdge(`${c.id}:p2a`, `${c.id}:p2b`, 0.01);
      if (c.isOn) addEdge(`${c.id}:p1a`, `${c.id}:p2a`, 0.05);
    } else if (c.kind === "breadboard") {
      addEdge(`${c.id}:tp1`, `${c.id}:tp2`, 0.01);
      addEdge(`${c.id}:tp2`, `${c.id}:tp3`, 0.01);
      addEdge(`${c.id}:tn1`, `${c.id}:tn2`, 0.01);
      addEdge(`${c.id}:tn2`, `${c.id}:tn3`, 0.01);
    }
  });


  // كل مصدر ليه أطراف موجب وأرضي خاصة بيه، والأرضيات بتاعته متوصلة ببعض من جواه
  const SOURCES = ["battery_9v", "battery_18650", "battery_pack_blue", "arduino_uno", "arduino_mega", "esp32"];
  const sources = components.filter((c) => SOURCES.includes(c.kind)).map((c) => {
    const pins = COMPONENT_CATALOG[c.kind].pins;
    const plus = new Map(pins.filter((p) => p.type === "power").map((p) => [`${c.id}:${p.id}`, p.voltage ?? 0]));
    const minus = new Map(pins.filter((p) => p.type === "ground").map((p) => [`${c.id}:${p.id}`, 0]));
    const [first, ...rest] = [...minus.keys()];
    rest.forEach((n) => addEdge(first, n, 0));
    return { id: c.id, plus, minus };
  });
  components.filter((c) => c.kind.startsWith("led_")).forEach((c) => {
    const drop = c.kind === "led_blue" ? 3 : 2;
    push(`${c.id}:anode`, { to: `${c.id}:cathode`, r: 1, drop, dir: "fwd" });
    push(`${c.id}:cathode`, { to: `${c.id}:anode`, r: 1, drop, dir: "back" });
  });

  const search = (start: string, targets: Map<string, number>, dir?: "fwd" | "back") => {
    const seen: Record<string, { r: number; drop: number }> = { [start]: { r: 0, drop: 0 } };
    const queue = [start];
    let best: { resistance: number; drop: number; voltage: number } | null = null;
    while (queue.length) {
      const curr = queue.shift()!;
      const d = seen[curr];
      const v = targets.get(curr);
      if (v !== undefined && (!best || d.r < best.resistance)) best = { resistance: d.r, drop: d.drop, voltage: v };
      for (const e of adj[curr] || []) {
        if (e.dir && e.dir !== dir) continue;
        const r = d.r + e.r;
        if (!seen[e.to] || r < seen[e.to].r) {
          seen[e.to] = { r, drop: d.drop + e.drop };
          queue.push(e.to);
        }
      }
    }
    return best;
  };

  // دايرة مقفولة = الموجب والأرضي راجعين لنفس المصدر
  const loop = (plusNode: string, minusNode: string) => {
    for (const s of sources) {
      const p = search(plusNode, s.plus, "back");
      const g = search(minusNode, s.minus, "fwd");
      if (p && g) return [p, g] as const;
    }
    return [null, null] as const;
  };

  const activeDrivers = new Map<string, number>();
  components.forEach((c) => {
    if (c.kind === "l298n") {
      const [p] = loop(`${c.id}:v12`, `${c.id}:gnd`);
      if (p) {
        activeDrivers.set(c.id, p.voltage);
        results[c.id] = {
          powered: true,
          voltage: p.voltage,
          currentMa: 45,
          burned: false,
          statusText: `نشط (${p.voltage}V) — جاهز لتشغيل المحركات`,
        };
      }
    }
  });

  components.forEach((c) => {
    if (
      c.kind === "battery_9v" ||
      c.kind === "battery_18650" ||
      c.kind === "battery_pack_blue" ||
      c.kind === "arduino_uno" ||
      c.kind === "arduino_mega" ||
      c.kind === "esp32"
    ) {
      results[c.id] = {
        powered: true,
        voltage:
          c.kind === "battery_pack_blue"
            ? 12
            : c.kind === "battery_9v"
            ? 9
            : c.kind === "battery_18650"
            ? 7.4
            : c.kind === "esp32"
            ? 3.3
            : 5,
        currentMa: 0,
        burned: false,
        statusText: "مصدر طاقة نشط",
      };
      return;
    }

    if (c.kind === "breadboard") {
      results[c.id] = { powered: true, voltage: 0, currentMa: 0, burned: false, statusText: "لوحة تجارب نشطة" };
      return;
    }

    if (c.kind === "esp32_cam") {
      const [p, g] = loop(`${c.id}:v5`, `${c.id}:gnd`);
      if (p && g !== null) {
        results[c.id] = {
          powered: true,
          voltage: p.voltage,
          currentMa: 180,
          burned: false,
          statusText: "بث فيديو حي نشط (OV2640 Live)",
        };
      }
    } else if (c.kind === "tft_face") {
      const [p, g] = loop(`${c.id}:vcc`, `${c.id}:gnd`);
      if (p && g !== null) {
        results[c.id] = {
          powered: true,
          voltage: p.voltage,
          currentMa: 65,
          burned: false,
          statusText: "شاشة الوجه التفاعلية نشطة",
        };
      }
    } else if (c.kind === "hc05") {
      const [p, g] = loop(`${c.id}:vcc`, `${c.id}:gnd`);
      if (p && g !== null) {
        results[c.id] = {
          powered: true,
          voltage: p.voltage,
          currentMa: 35,
          burned: false,
          statusText: "متصل وجاهز للأوامر (UART)",
        };
      }
    } else if (c.kind === "led_red" || c.kind === "led_green" || c.kind === "led_blue") {
      const [p, g] = loop(`${c.id}:anode`, `${c.id}:cathode`);
      if (p && g !== null) {
        const totalR = p.resistance + g.resistance;
        const vDrop = c.kind === "led_blue" ? 3.0 : 2.0;
        const effectiveV = Math.max(0, p.voltage - vDrop - p.drop - g.drop);
        const currentMa = totalR < 1 ? 950 : (effectiveV / totalR) * 1000;
        const burned = currentMa > 42;
        if (effectiveV <= 0) {
          results[c.id].statusText = "الجهد مش كفاية";
          return;
        }
        results[c.id] = {
          powered: !burned,
          voltage: p.voltage,
          currentMa: Math.round(currentMa * 10) / 10,
          burned,
          statusText: burned ? "احترق! تيار زائد بدون مقاومة" : `مضيء بأمان (${Math.round(currentMa)} mA)`,
        };
      }
    } else if (c.kind === "rgb_led") {
      const found = ["r", "g", "b"].map((pin) => loop(`${c.id}:${pin}`, `${c.id}:gnd`)).find(([p]) => p);
      const [activeP, g] = found ?? [null, null];
      if (activeP && g) {
        const totalR = activeP.resistance + g.resistance;
        const currentMa = totalR < 1 ? 850 : ((activeP.voltage - 2) / totalR) * 1000;
        const burned = currentMa > 45;
        results[c.id] = {
          powered: !burned,
          voltage: activeP.voltage,
          currentMa: Math.round(currentMa),
          burned,
          statusText: burned ? "تيار زائد!" : "مضيء بنجاح",
        };
      }
    } else if (c.kind === "dc_motor") {
      const [p, g] = loop(`${c.id}:pos`, `${c.id}:neg`);
      const connectedDriverWire = wires.find(
        (w) =>
          (w.fromCompId === c.id && activeDrivers.has(w.toCompId)) ||
          (w.toCompId === c.id && activeDrivers.has(w.fromCompId))
      );
      if (connectedDriverWire) {
        const drvId = activeDrivers.has(connectedDriverWire.fromCompId)
          ? connectedDriverWire.fromCompId
          : connectedDriverWire.toCompId;
        const drvV = activeDrivers.get(drvId) || 12;
        results[c.id] = {
          powered: true,
          voltage: drvV,
          currentMa: 180,
          burned: false,
          statusText: `يدور عبر L298N (${drvV}V)`,
        };
      } else if (p && g !== null) {
        const totalR = p.resistance + g.resistance + 30;
        const currentMa = (p.voltage / totalR) * 1000;
        results[c.id] = {
          powered: true,
          voltage: Math.round(p.voltage * (30 / totalR) * 10) / 10,
          currentMa: Math.round(currentMa),
          burned: false,
          statusText: `يدور بسرعة ${Math.min(100, Math.round((currentMa / 250) * 100))}%`,
        };
      }
    } else if (c.kind === "buzzer") {
      const [p, g] = loop(`${c.id}:pos`, `${c.id}:neg`);
      if (p && g !== null) {
        results[c.id] = { powered: true, voltage: p.voltage, currentMa: 25, burned: false, statusText: "صفارة إنذار نشطة" };
      }
    } else if (c.kind === "servo_motor") {
      const [p, g] = loop(`${c.id}:vcc`, `${c.id}:gnd`);
      if (p && g !== null) {
        const deg = Math.round(c.sliderValue * 1.8);
        results[c.id] = {
          powered: true,
          voltage: p.voltage,
          currentMa: 80,
          burned: false,
          statusText: `الزاوية: ${deg}°`,
          extraValue: `${deg}°`,
        };
      }
    } else if (c.kind === "ultrasonic") {
      const [p, g] = loop(`${c.id}:vcc`, `${c.id}:gnd`);
      if (p && g !== null) {
        const cm = Math.round(c.sliderValue * 3.8 + 3);
        results[c.id] = {
          powered: true,
          voltage: p.voltage,
          currentMa: 15,
          burned: false,
          statusText: `المسافة: ${cm} cm`,
          extraValue: `${cm} cm`,
        };
      }
    } else if (c.kind === "lcd_i2c") {
      const [p, g] = loop(`${c.id}:vcc`, `${c.id}:gnd`);
      if (p && g !== null) {
        results[c.id] = {
          powered: true,
          voltage: p.voltage,
          currentMa: 30,
          burned: false,
          statusText: "الشاشة مضيئة",
          extraValue: "ZATOUNA OK",
        };
      }
    } else if (c.kind === "relay_5v") {
      const [p, g] = loop(`${c.id}:vcc`, `${c.id}:gnd`);
      if (p && g !== null) {
        results[c.id] = { powered: true, voltage: p.voltage, currentMa: 70, burned: false, statusText: "الريلاي نشط" };
      }
    } else if (c.kind === "dht11") {
      const [p, g] = loop(`${c.id}:vcc`, `${c.id}:gnd`);
      if (p && g !== null) {
        const temp = Math.round(15 + c.sliderValue * 0.35);
        const hum = Math.round(30 + c.sliderValue * 0.6);
        results[c.id] = {
          powered: true,
          voltage: p.voltage,
          currentMa: 5,
          burned: false,
          statusText: `الحرارة: ${temp}°C | الرطوبة: ${hum}%`,
        };
      }
    }
  });

  const MAX: Partial<Record<ComponentKind, number>> = { ultrasonic: 5.5, lcd_i2c: 5.5, tft_face: 5.5, dht11: 5.5, esp32_cam: 5.5, relay_5v: 5.5, hc05: 6, servo_motor: 6 };
  components.forEach((c) => {
    const res = results[c.id];
    const max = MAX[c.kind];
    if (max && res.voltage > max) results[c.id] = { ...res, powered: false, burned: true, statusText: `اتحرقت! ${res.voltage}V وأقصى جهد ${max}V` };
    if (/^(resistor|switch|push|potentiometer|ldr)/.test(c.kind)) {
      const ids = COMPONENT_CATALOG[c.kind].pins.map((p) => `${c.id}:${p.id}`);
      if (ids.some((a) => ids.some((b) => a !== b && loop(a, b)[0]))) results[c.id] = { ...res, powered: true, statusText: "جزء من دايرة مقفولة" };
    }
  });
  sources.forEach((s) => {
    if ([...s.plus.keys()].some((n) => (search(n, s.minus)?.resistance ?? 9) < 1))
      results[s.id] = { ...results[s.id], powered: false, burned: true, statusText: "قصر! الموجب متوصل بالسالب" };
  });

  return results;
}
