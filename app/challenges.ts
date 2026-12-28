import type { ComponentKind, PlacedComponent, Wire } from "./catalog";
import { runCircuitSimulation } from "./simulation";

export interface Challenge {
  title: string;
  parts: ComponentKind[];
  solved: (components: PlacedComponent[], wires: Wire[]) => boolean;
}

const litLeds = (c: PlacedComponent[], w: Wire[]) => {
  const sim = runCircuitSimulation(c, w, true);
  return c.filter((x) => x.kind.startsWith("led_") && sim[x.id].powered);
};

export const CHALLENGES: Challenge[] = [
  {
    title: "نوّر الليد من غير ما يتحرق",
    parts: ["battery_9v", "resistor_220", "led_red"],
    solved: (c, w) => litLeds(c, w).length > 0,
  },
  {
    title: "نوّر ليدين على التوالي",
    parts: ["battery_9v", "resistor_220", "led_red", "led_green"],
    solved: (c, w) => {
      const ids = litLeds(c, w).map((x) => x.id);
      return w.some(
        (x) => ids.includes(x.fromCompId) && ids.includes(x.toCompId) && [x.fromPinId, x.toPinId].sort().join() === "anode,cathode"
      );
    },
  },
  {
    title: "اتحكم في الليد بمفتاح",
    parts: ["battery_9v", "switch_spdt", "resistor_220", "led_red"],
    solved: (c, w) => {
      const flipped = c.map((x) => (x.kind === "switch_spdt" ? { ...x, isOn: !x.isOn } : x));
      return c.some((x) => x.kind === "switch_spdt") && litLeds(c, w).length !== litLeds(flipped, w).length;
    },
  },
  {
    title: "شغّل حساس المسافة بالأردوينو",
    parts: ["arduino_uno", "ultrasonic"],
    solved: (c, w) => {
      const sim = runCircuitSimulation(c, w, true);
      return c.some(
        (s) =>
          s.kind === "ultrasonic" &&
          sim[s.id].powered &&
          ["trig", "echo"].every((pin) =>
            w.some(
              (x) =>
                (x.fromCompId === s.id && x.fromPinId === pin && /^d\d+$/.test(x.toPinId)) ||
                (x.toCompId === s.id && x.toPinId === pin && /^d\d+$/.test(x.fromPinId))
            )
          )
      );
    },
  },
];
