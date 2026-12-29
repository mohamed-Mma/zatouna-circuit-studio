// ==========================================
// Time-domain simulation — المحاكاة الزمنية
// Backward-Euler companion models for capacitors and
// inductors, stepped over a timeline, with recorded
// samples for graphs and instruments.
// ==========================================
import { solveLinear, zeros } from "./linalg";
import { solveDc } from "./dc";
import type { Netlist, NetlistElement } from "./types";

export interface TransientOptions {
  /** total simulated time in seconds */
  duration: number;
  /** time step in seconds */
  dt: number;
  /** keep every nth step in the samples (default 1) */
  sampleEvery?: number;
  /** per-element source value over time, overriding the netlist value */
  sourceValue?: (element: NetlistElement, t: number) => number | undefined;
  /** stop early when this returns true */
  shouldStop?: () => boolean;
  /** initial capacitor voltages, element id -> volts (defaults to the DC operating point) */
  initialCapVoltage?: Record<string, number>;
  /** initial inductor currents, element id -> amps (defaults to the DC operating point) */
  initialIndCurrent?: Record<string, number>;
}

export interface TransientSample {
  t: number;
  /** node id -> volts */
  voltages: Record<number, number>;
  /** element id -> amps */
  currents: Record<string, number>;
}

export interface TransientResult {
  ok: boolean;
  reason?: string;
  samples: TransientSample[];
  steps: number;
  dt: number;
  /** spacing between recorded samples (dt × sampleEvery) */
  sampleDt: number;
  duration: number;
  /** capacitor voltage over time, element id -> series */
  capacitorVoltages: Record<string, number[]>;
  /** inductor current over time */
  inductorCurrents: Record<string, number[]>;
  /** component dissipation over time */
  componentPower: Record<string, number[]>;
}

const MIN_R = 1e-6;
const DIODE_ITERATIONS = 6;

interface State {
  capVoltage: Map<string, number>;
  indCurrent: Map<string, number>;
  diodeOn: Map<string, boolean>;
}

function initialState(netlist: Netlist, opts?: TransientOptions): State {
  const dc = solveDc(netlist);
  const capVoltage = new Map<string, number>();
  const indCurrent = new Map<string, number>();
  for (const e of netlist.elements) {
    const va = dc.nodeVoltages[e.a] ?? 0;
    const vb = dc.nodeVoltages[e.b] ?? 0;
    if (e.kind === "capacitor") capVoltage.set(e.id, opts?.initialCapVoltage?.[e.id] ?? va - vb);
    if (e.kind === "inductor") {
      const current = dc.branches.find((b) => b.elementId === e.id)?.current ?? 0;
      indCurrent.set(e.id, opts?.initialIndCurrent?.[e.id] ?? current);
    }
  }
  return { capVoltage, indCurrent, diodeOn: new Map() };
}

/** Solve one time step for one island with companion models. */
function stepIsland(
  netlist: Netlist,
  island: number[],
  t: number,
  dt: number,
  state: State,
  opts: TransientOptions
): { voltages: Map<number, number>; currents: Map<string, number>; ok: boolean; reason?: string } {
  const nodeSet = new Set(island);
  const elements = netlist.elements.filter((e) => nodeSet.has(e.a) || nodeSet.has(e.b));
  const groundNode = island.find((id) => netlist.nodes[id].isGround);
  const voltages = new Map<number, number>(island.map((id) => [id, 0]));
  if (groundNode === undefined || elements.length === 0) {
    return { voltages, currents: new Map(), ok: true };
  }

  const unknownNodes = island.filter((id) => id !== groundNode);
  const nodeRow = new Map<number, number>();
  unknownNodes.forEach((id, i) => nodeRow.set(id, i));
  const vsources = elements.filter((e) => e.kind === "vsource");
  const branchRow = new Map<string, number>();
  vsources.forEach((e, i) => branchRow.set(e.id, unknownNodes.length + i));
  const size = unknownNodes.length + vsources.length;

  const diodes = elements.filter((e) => e.kind === "diode");
  for (const d of diodes) if (!state.diodeOn.has(d.id)) state.diodeOn.set(d.id, false);

  let solution: number[] = new Array(size).fill(0);

  for (let iter = 0; iter < DIODE_ITERATIONS; iter++) {
    const A = zeros(size, size);
    const b = new Array<number>(size).fill(0);

    const stampG = (a: number, bb: number, g: number) => {
      const ra = nodeRow.get(a);
      const rb = nodeRow.get(bb);
      if (ra !== undefined) A[ra][ra] += g;
      if (rb !== undefined) A[rb][rb] += g;
      if (ra !== undefined && rb !== undefined) {
        A[ra][rb] -= g;
        A[rb][ra] -= g;
      }
    };
    const stampI = (a: number, bb: number, i: number) => {
      const ra = nodeRow.get(a);
      const rb = nodeRow.get(bb);
      if (ra !== undefined) b[ra] -= i;
      if (rb !== undefined) b[rb] += i;
    };

    for (const e of elements) {
      switch (e.kind) {
        case "resistor":
          stampG(e.a, e.b, 1 / Math.max(e.value, MIN_R));
          break;
        case "capacitor": {
          const g = e.value / dt;
          const vPrev = state.capVoltage.get(e.id) ?? 0;
          stampG(e.a, e.b, g);
          stampI(e.b, e.a, g * vPrev);
          break;
        }
        case "inductor": {
          const g = dt / Math.max(e.value, 1e-12);
          const iPrev = state.indCurrent.get(e.id) ?? 0;
          stampG(e.a, e.b, g);
          stampI(e.a, e.b, iPrev);
          break;
        }
        case "isource": {
          const value = opts.sourceValue?.(e, t) ?? e.value;
          stampI(e.a, e.b, value);
          break;
        }
        case "diode": {
          if (!state.diodeOn.get(e.id)) break;
          const g = 1 / Math.max(e.rs ?? 12, MIN_R);
          stampG(e.a, e.b, g);
          const offset = g * (e.vf ?? 0);
          const ra = nodeRow.get(e.a);
          const rb = nodeRow.get(e.b);
          if (ra !== undefined) b[ra] += offset;
          if (rb !== undefined) b[rb] -= offset;
          break;
        }
        case "vsource": {
          const row = branchRow.get(e.id)!;
          const ra = nodeRow.get(e.a);
          const rb = nodeRow.get(e.b);
          if (ra !== undefined) {
            A[ra][row] += 1;
            A[row][ra] += 1;
          }
          if (rb !== undefined) {
            A[rb][row] -= 1;
            A[row][rb] -= 1;
          }
          b[row] = opts.sourceValue?.(e, t) ?? e.value;
          break;
        }
      }
    }

    const solved = solveLinear(A, b);
    if (!solved.ok) return { voltages, currents: new Map(), ok: false, reason: "singular" };
    solution = solved.x;

    const voltageOf = (id: number) => (id === groundNode ? 0 : solution[nodeRow.get(id)!]);
    let changed = false;
    for (const d of diodes) {
      const vak = voltageOf(d.a) - voltageOf(d.b);
      const on = state.diodeOn.get(d.id)!;
      if (!on && vak > (d.vf ?? 0) + 1e-9) {
        state.diodeOn.set(d.id, true);
        changed = true;
      } else if (on) {
        const g = 1 / Math.max(d.rs ?? 12, MIN_R);
        if (g * (vak - (d.vf ?? 0)) < -1e-12) {
          state.diodeOn.set(d.id, false);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  for (const id of island) voltages.set(id, id === groundNode ? 0 : solution[nodeRow.get(id)!]);

  const currents = new Map<string, number>();
  for (const e of elements) {
    const va = voltages.get(e.a) ?? 0;
    const vb = voltages.get(e.b) ?? 0;
    let current = 0;
    if (e.kind === "resistor") current = (va - vb) / Math.max(e.value, MIN_R);
    else if (e.kind === "vsource") current = solution[branchRow.get(e.id)!];
    else if (e.kind === "isource") current = opts.sourceValue?.(e, t) ?? e.value;
    else if (e.kind === "capacitor") current = (e.value / dt) * (va - vb - (state.capVoltage.get(e.id) ?? 0));
    else if (e.kind === "inductor") current = (dt / Math.max(e.value, 1e-12)) * (va - vb) + (state.indCurrent.get(e.id) ?? 0);
    else if (e.kind === "diode" && state.diodeOn.get(e.id)) {
      current = (va - vb - (e.vf ?? 0)) / Math.max(e.rs ?? 12, MIN_R);
    }
    currents.set(e.id, current);
  }

  // update the reactive state with the values that belong to this step
  for (const e of elements) {
    if (e.kind === "capacitor") state.capVoltage.set(e.id, (voltages.get(e.a) ?? 0) - (voltages.get(e.b) ?? 0));
    if (e.kind === "inductor") state.indCurrent.set(e.id, currents.get(e.id) ?? 0);
  }

  return { voltages, currents, ok: true };
}

export function simulateTransient(netlist: Netlist, opts: TransientOptions): TransientResult {
  const dt = Math.max(opts.dt, 1e-9);
  const steps = Math.max(1, Math.min(200000, Math.round(opts.duration / dt)));
  const sampleEvery = Math.max(1, opts.sampleEvery ?? 1);
  const state = initialState(netlist, opts);
  const samples: TransientSample[] = [];
  const capacitorVoltages: Record<string, number[]> = {};
  const inductorCurrents: Record<string, number[]> = {};
  const componentPower: Record<string, number[]> = {};

  let failed: string | undefined;

  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    if (opts.shouldStop?.()) break;

    const voltages: Record<number, number> = {};
    const currents: Record<string, number> = {};
    for (const island of netlist.islands) {
      const result = stepIsland(netlist, island, t, dt, state, opts);
      if (!result.ok) failed = result.reason ?? "singular";
      for (const [id, v] of result.voltages) voltages[id] = v;
      for (const [id, c] of result.currents) currents[id] = c;
    }

    for (const e of netlist.elements) {
      const p = Math.abs((voltages[e.a] ?? 0) - (voltages[e.b] ?? 0)) * Math.abs(currents[e.id] ?? 0);
      (componentPower[e.compId] ??= []).push(p);
    }

    if (i % sampleEvery === 0) {
      samples.push({ t, voltages, currents });
      for (const e of netlist.elements) {
        if (e.kind === "capacitor") (capacitorVoltages[e.id] ??= []).push(state.capVoltage.get(e.id) ?? 0);
        if (e.kind === "inductor") (inductorCurrents[e.id] ??= []).push(state.indCurrent.get(e.id) ?? 0);
      }
    }
  }

  return {
    ok: !failed,
    reason: failed,
    samples,
    steps,
    dt,
    sampleDt: dt * sampleEvery,
    duration: steps * dt,
    capacitorVoltages,
    inductorCurrents,
    componentPower,
  };
}

/** Energy in joules delivered to a component over the simulated window. */
export function energyFromPower(series: number[], dt: number): number {
  return series.reduce((sum, p) => sum + p * dt, 0);
}

/** Peak-to-peak, mean and RMS of a recorded series. */
export function seriesStats(series: number[]): { min: number; max: number; mean: number; rms: number } {
  if (series.length === 0) return { min: 0, max: 0, mean: 0, rms: 0 };
  const min = Math.min(...series);
  const max = Math.max(...series);
  const mean = series.reduce((a, b) => a + b, 0) / series.length;
  const rms = Math.sqrt(series.reduce((a, b) => a + b * b, 0) / series.length);
  return { min, max, mean, rms };
}
