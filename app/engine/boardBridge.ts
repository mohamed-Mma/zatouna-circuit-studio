// ==========================================
// Board bridge — ربط الكود بمحرك الدوائر
// Implements the runtime's BoardIO against a solved circuit:
// outputs are tracked as pin states, inputs read the node voltages
// the engine computed, so a sketch reacts to the wiring.
// ==========================================
import type { CircuitAnalysis } from "./index";
import { voltageAtPin } from "./index";
import type { BoardIO } from "./arduinoRuntime";
import type { PlacedComponent } from "../data/catalog";

const BOARD_PIN_IDS: Record<number, string> = {
  2: "d2",
  3: "d3",
  4: "d4",
  5: "d5",
  6: "d6",
  7: "d7",
  8: "d8",
  9: "d9",
  10: "d10",
  11: "d11",
  12: "d12",
  13: "d13",
  14: "a0",
  15: "a1",
  16: "a2",
  17: "a3",
  18: "a4",
  19: "a5",
  20: "sda20",
  21: "scl21",
  34: "d34",
};

export interface BridgeState {
  pinModes: Record<number, "INPUT" | "OUTPUT" | "INPUT_PULLUP">;
  outputs: Record<number, number>;
  pwm: Record<number, number>;
  lastDelayMs: number;
}

export function createBoardIO(
  analysis: CircuitAnalysis,
  board: PlacedComponent | null,
  options: { referenceVolts?: number } = {}
): { io: BoardIO; state: BridgeState } {
  const state: BridgeState = { pinModes: {}, outputs: {}, pwm: {}, lastDelayMs: 0 };
  const reference = options.referenceVolts ?? 5;

  const pinVoltage = (pin: number): number | null => {
    if (!board) return null;
    const pinId = BOARD_PIN_IDS[pin];
    if (!pinId) return null;
    return voltageAtPin(analysis.netlist, analysis.dc, board.id, pinId);
  };

  const io: BoardIO = {
    pinMode: (pin, mode) => {
      state.pinModes[pin] = mode;
    },
    digitalWrite: (pin, value) => {
      state.outputs[pin] = value;
    },
    digitalRead: (pin) => {
      const volts = pinVoltage(pin);
      if (volts === null) return state.outputs[pin] ?? 0;
      return volts > reference / 2 ? 1 : 0;
    },
    analogRead: (pin) => {
      const volts = pinVoltage(pin);
      if (volts === null) return 0;
      const clamped = Math.max(0, Math.min(reference, volts));
      return Math.round((clamped / reference) * 1023);
    },
    analogWrite: (pin, value) => {
      state.pwm[pin] = value;
      state.outputs[pin] = value > 127 ? 1 : 0;
    },
    delay: (ms) => {
      state.lastDelayMs = ms;
    },
    millis: () => 0,
    micros: () => 0,
    pulseIn: () => 0,
    tone: () => {},
  };

  return { io, state };
}
