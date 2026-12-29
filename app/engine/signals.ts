// ==========================================
// Signals — digital, analog, PWM and frequency helpers.
// Used by the transient source driver, the logic analyzer
// and the frequency counter.
// ==========================================

export type WaveformType = "dc" | "sine" | "square" | "pulse" | "triangle" | "step";

export interface Waveform {
  type: WaveformType;
  /** peak amplitude above the offset, volts */
  amplitude: number;
  /** DC offset, volts */
  offset: number;
  /** hertz */
  frequency: number;
  /** 0..1, used by square and pulse */
  duty: number;
  /** radians */
  phase: number;
  /** seconds until the waveform starts, for step and pulse */
  delay: number;
}

export const defaultWaveform = (over: Partial<Waveform> = {}): Waveform => ({
  type: "dc",
  amplitude: 0,
  offset: 0,
  frequency: 1000,
  duty: 0.5,
  phase: 0,
  delay: 0,
  ...over,
});

const TAU = Math.PI * 2;

/** Value of a waveform at time t (seconds). */
export function waveformValue(w: Waveform, t: number): number {
  if (t < w.delay) {
    return w.type === "pulse" ? w.offset : w.type === "step" ? w.offset : w.offset;
  }
  const local = t - w.delay;
  const period = w.frequency > 0 ? 1 / w.frequency : Infinity;
  const phaseT = local + (w.phase / TAU) * (Number.isFinite(period) ? period : 0);

  switch (w.type) {
    case "dc":
      return w.offset + w.amplitude;
    case "step":
      return w.offset + w.amplitude;
    case "sine":
      return w.offset + w.amplitude * Math.sin((TAU * phaseT) / period);
    case "square": {
      const frac = period > 0 ? (phaseT % period) / period : 0;
      return w.offset + (frac < w.duty ? w.amplitude : 0);
    }
    case "pulse": {
      const frac = period > 0 ? (phaseT % period) / period : 0;
      return w.offset + (frac < w.duty ? w.amplitude : 0);
    }
    case "triangle": {
      const frac = period > 0 ? (phaseT % period) / period : 0;
      return w.offset + w.amplitude * (frac < 0.5 ? frac * 2 : 2 - frac * 2);
    }
    default:
      return w.offset;
  }
}

/** Mean of a PWM signal. */
export function pwmAverage(highVolts: number, duty: number): number {
  const d = Math.min(1, Math.max(0, duty));
  return highVolts * d;
}

/** Duty cycle that produces a target average from a given high level. */
export function dutyForAverage(highVolts: number, target: number): number {
  if (highVolts === 0) return 0;
  return Math.min(1, Math.max(0, target / highVolts));
}

/** Duty cycle of a sampled square wave. */
export function measuredDuty(samples: number[], threshold = 0): number {
  if (samples.length === 0) return 0;
  const high = samples.filter((v) => v > threshold).length;
  return high / samples.length;
}

/** Frequency in Hz from a sampled waveform, by counting rising crossings. */
export function measureFrequency(samples: number[], dt: number, threshold = 0): number {
  if (samples.length < 3 || dt <= 0) return 0;
  let crossings = 0;
  let firstCross = -1;
  let lastCross = -1;
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1] - threshold;
    const cur = samples[i] - threshold;
    if (prev <= 0 && cur > 0) {
      if (firstCross < 0) firstCross = i;
      lastCross = i;
      crossings++;
    }
  }
  if (crossings < 2 || lastCross <= firstCross) return 0;
  const cycles = crossings - 1;
  const seconds = (lastCross - firstCross) * dt;
  return seconds > 0 ? cycles / seconds : 0;
}

/** Digital logic levels from an analog series. */
export function toLogicLevels(samples: number[], threshold = 2.5): number[] {
  return samples.map((v) => (v > threshold ? 1 : 0));
}

/** Peak-to-peak and RMS of a sampled signal. */
export function acStats(samples: number[]): { vpp: number; vrms: number; vdc: number } {
  if (samples.length === 0) return { vpp: 0, vrms: 0, vdc: 0 };
  const min = Math.min(...samples);
  const max = Math.max(...samples);
  const vdc = samples.reduce((a, b) => a + b, 0) / samples.length;
  const vrms = Math.sqrt(samples.reduce((a, b) => a + b * b, 0) / samples.length);
  return { vpp: max - min, vrms, vdc };
}

/** Arduino-style analog reading of a voltage. */
export function analogRead(volts: number, reference = 5, bits = 10): number {
  const max = 2 ** bits - 1;
  const clamped = Math.min(reference, Math.max(0, volts));
  return Math.round((clamped / reference) * max);
}

/** Arduino-style PWM value (0-255) for a duty cycle. */
export function pwmFromDuty(duty: number): number {
  return Math.round(Math.min(1, Math.max(0, duty)) * 255);
}
