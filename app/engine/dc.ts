// ==========================================
// DC operating point — Modified Nodal Analysis.
// Solves G·v = i with branch currents for voltage
// sources, so KCL holds at every node and KVL holds
// around every loop by construction.
// ==========================================
import { solveLinear, zeros } from "./linalg";
import type { BranchResult, DcAnalysis, Netlist, NetlistElement, NodeResult, SolveFailure } from "./types";

const MIN_R = 1e-6;
const MAX_DIODE_ITERATIONS = 60;

interface IslandSolution {
  voltages: Map<number, number>;
  branchCurrents: Map<string, number>;
  ok: boolean;
  failure?: SolveFailure;
  reason?: string;
  iterations: number;
}

function solveIsland(netlist: Netlist, island: number[]): IslandSolution {
  const nodeSet = new Set(island);
  const elements = netlist.elements.filter((e) => nodeSet.has(e.a) || nodeSet.has(e.b));
  const groundNode = island.find((id) => netlist.nodes[id].isGround);

  // isolated pins that carry no element are not a circuit at all
  if (elements.length === 0) {
    return {
      voltages: new Map(island.map((id) => [id, 0])),
      branchCurrents: new Map(),
      ok: true,
      iterations: 0,
    };
  }

  if (groundNode === undefined) {
    return {
      voltages: new Map(island.map((id) => [id, 0])),
      branchCurrents: new Map(),
      ok: false,
      failure: "no-ground",
      reason: "no ground reference in this island",
      iterations: 0,
    };
  }

  const unknownNodes = island.filter((id) => id !== groundNode);
  const nodeRow = new Map<number, number>();
  unknownNodes.forEach((id, i) => nodeRow.set(id, i));

  const vsources = elements.filter((e) => e.kind === "vsource");
  const branchRow = new Map<string, number>();
  vsources.forEach((e, i) => branchRow.set(e.id, unknownNodes.length + i));

  const size = unknownNodes.length + vsources.length;
  const diodes = elements.filter((e) => e.kind === "diode");
  const diodeOn = new Map<string, boolean>(diodes.map((d) => [d.id, false]));

  let iterations = 0;
  let solution: number[] = new Array(size).fill(0);

  for (let iter = 0; iter < MAX_DIODE_ITERATIONS; iter++) {
    iterations = iter + 1;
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
      // current i flows from a to b through the source
      const ra = nodeRow.get(a);
      const rb = nodeRow.get(bb);
      if (ra !== undefined) b[ra] -= i;
      if (rb !== undefined) b[rb] += i;
    };

    for (const e of elements) {
      switch (e.kind) {
        case "resistor": {
          stampG(e.a, e.b, 1 / Math.max(e.value, MIN_R));
          break;
        }
        case "inductor": {
          // DC steady state: an inductor is a short
          stampG(e.a, e.b, 1 / MIN_R);
          break;
        }
        case "capacitor": {
          // DC steady state: a capacitor is an open circuit
          break;
        }
        case "isource": {
          stampI(e.a, e.b, e.value);
          break;
        }
        case "diode": {
          if (!diodeOn.get(e.id)) break;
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
          b[row] = e.value;
          break;
        }
      }
    }

    const result = solveLinear(A, b);
    if (!result.ok) {
      return {
        voltages: new Map(island.map((id) => [id, 0])),
        branchCurrents: new Map(),
        ok: false,
        failure: result.reason === "singular" ? "singular" : "numeric",
        reason:
          result.reason === "singular"
            ? "the circuit has no unique solution (parallel ideal sources, floating node, or a source with no return path)"
            : "the solver produced a non-finite value",
        iterations,
      };
    }

    solution = result.x;
    const voltageOf = (id: number) => (id === groundNode ? 0 : solution[nodeRow.get(id)!]);

    let changed = false;
    for (const d of diodes) {
      const vak = voltageOf(d.a) - voltageOf(d.b);
      const on = diodeOn.get(d.id)!;
      if (!on && vak > (d.vf ?? 0) + 1e-9) {
        diodeOn.set(d.id, true);
        changed = true;
      } else if (on) {
        const g = 1 / Math.max(d.rs ?? 12, MIN_R);
        const current = g * (vak - (d.vf ?? 0));
        if (current < -1e-12) {
          diodeOn.set(d.id, false);
          changed = true;
        }
      }
    }
    if (!changed) break;
    if (iter === MAX_DIODE_ITERATIONS - 1) {
      return {
        voltages: new Map(island.map((id) => [id, voltageOf(id)])),
        branchCurrents: new Map(),
        ok: false,
        failure: "not-converged",
        reason: "diode state did not converge",
        iterations,
      };
    }
  }

  const voltages = new Map<number, number>();
  for (const id of island) voltages.set(id, id === groundNode ? 0 : solution[nodeRow.get(id)!]);

  const branchCurrents = new Map<string, number>();
  for (const e of elements) {
    const va = voltages.get(e.a) ?? 0;
    const vb = voltages.get(e.b) ?? 0;
    let current = 0;
    if (e.kind === "resistor") current = (va - vb) / Math.max(e.value, MIN_R);
    else if (e.kind === "inductor") current = (va - vb) / MIN_R;
    else if (e.kind === "vsource") current = solution[branchRow.get(e.id)!];
    else if (e.kind === "isource") current = e.value;
    else if (e.kind === "diode" && diodeOn.get(e.id)) {
      current = (va - vb - (e.vf ?? 0)) / Math.max(e.rs ?? 12, MIN_R);
    }
    branchCurrents.set(e.id, current);
  }

  return { voltages, branchCurrents, ok: true, iterations };
}

export function solveDc(netlist: Netlist): DcAnalysis {
  const nodeVoltages: Record<number, number> = {};
  const branches: BranchResult[] = [];
  const componentPower: Record<string, number> = {};
  const componentSupplied: Record<string, number> = {};
  const componentCurrent: Record<string, number> = {};
  let failure: SolveFailure | undefined;
  let reason: string | undefined;
  let iterations = 0;

  for (let island = 0; island < netlist.islands.length; island++) {
    const ids = netlist.islands[island];
    const solved = solveIsland(netlist, ids);
    iterations += solved.iterations;
    if (!solved.ok) {
      failure = solved.failure ?? failure;
      reason = solved.reason ?? reason;
    }
    for (const id of ids) nodeVoltages[id] = solved.voltages.get(id) ?? 0;

    const nodeSet = new Set(ids);
    for (const e of netlist.elements) {
      if (!nodeSet.has(e.a) && !nodeSet.has(e.b)) continue;
      const va = solved.voltages.get(e.a) ?? 0;
      const vb = solved.voltages.get(e.b) ?? 0;
      const current = solved.branchCurrents.get(e.id) ?? 0;
      const voltage = va - vb;
      const power = Math.abs(voltage * current);
      const supplied = e.kind === "vsource" || e.kind === "isource" ? Math.max(0, -voltage * current) : 0;

      branches.push({
        elementId: e.id,
        compId: e.compId,
        kind: e.kind,
        label: e.label ?? e.kind,
        voltage,
        current,
        power,
        supplied,
      });

      componentPower[e.compId] = (componentPower[e.compId] ?? 0) + (supplied > 0 ? 0 : power);
      componentSupplied[e.compId] = (componentSupplied[e.compId] ?? 0) + supplied;
      componentCurrent[`${e.compId}:${e.id}`] = current;
    }
  }

  const nodes: NodeResult[] = netlist.nodes.map((n) => ({
    nodeId: n.id,
    name: n.name,
    voltage: nodeVoltages[n.id] ?? 0,
    island: n.island,
    isGround: n.isGround,
  }));

  return {
    ok: !failure,
    failure,
    reason,
    nodeVoltages,
    nodes,
    branches,
    componentPower,
    componentSupplied,
    componentCurrent,
    floatingIslands: netlist.floatingIslands,
    iterations,
  };
}

/** Convenience: the elements owned by one component. */
export function elementsOf(netlist: Netlist, compId: string): NetlistElement[] {
  return netlist.elements.filter((e) => e.compId === compId);
}

// ==========================================
// Equivalent resistance — R between two nets with every
// independent source turned off (voltage sources shorted,
// current sources opened), measured with a 1A test current.
// ==========================================
export function equivalentResistance(
  netlist: Netlist,
  nodeA: number,
  nodeB: number
): { ok: boolean; ohms: number | null; reason?: string } {
  if (nodeA === nodeB) return { ok: true, ohms: 0 };
  const islandA = netlist.nodes[nodeA]?.island;
  const islandB = netlist.nodes[nodeB]?.island;
  if (islandA === undefined || islandA !== islandB) {
    return { ok: false, ohms: null, reason: "the two points are not galvanically connected" };
  }

  const nodeSet = new Set(netlist.islands[islandA]);
  const passive: NetlistElement[] = [];
  for (const e of netlist.elements) {
    if (!nodeSet.has(e.a) || !nodeSet.has(e.b)) continue;
    if (e.kind === "vsource") {
      passive.push({ ...e, kind: "resistor", value: 1e-6, label: `${e.label ?? "source"} (shorted)` });
    } else if (e.kind === "isource" || e.kind === "capacitor") {
      continue;
    } else {
      passive.push(e);
    }
  }
  passive.push({
    id: "__test__",
    kind: "isource",
    a: nodeB,
    b: nodeA,
    value: 1,
    compId: "__test__",
    role: "source",
    label: "1A test source",
  });

  // measure against nodeB as the reference of a private netlist copy
  const probe: Netlist = {
    nodes: netlist.nodes.map((n) => ({ ...n, isGround: n.id === nodeB })),
    elements: passive,
    islands: [netlist.islands[islandA]],
    floatingIslands: [],
    orphans: [],
  };
  const solved = solveDc(probe);
  if (!solved.ok) return { ok: false, ohms: null, reason: solved.reason ?? "unsolvable" };
  const volts = solved.nodeVoltages[nodeA] ?? 0;
  return { ok: true, ohms: Math.abs(volts) };
}

/** Voltage across one element, keyed by element id. */
export function branchOf(netlist: Netlist, compId: string, pinA?: string, pinB?: string): BranchResult | undefined {
  const el = netlist.elements.find((e) => e.compId === compId && (!pinA || e.pinA === pinA) && (!pinB || e.pinB === pinB));
  return el ? undefined : undefined;
}
