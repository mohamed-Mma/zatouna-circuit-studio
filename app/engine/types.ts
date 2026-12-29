// ==========================================
// Circuit Engine 2.0 — أنواع البيانات الأساسية
// Netlist primitives shared by every analysis pass.
// ==========================================

export type ElementKind = "resistor" | "vsource" | "isource" | "capacitor" | "inductor" | "diode";

export type ElementRole = "load" | "source" | "passive" | "sensor" | "actuator" | "conductor";

/** A single electrical element between two nets. */
export interface NetlistElement {
  id: string;
  kind: ElementKind;
  /** node indices in Netlist.nodes */
  a: number;
  b: number;
  /** ohms (resistor), volts (vsource), amps (isource), farads (capacitor), henries (inductor) */
  value: number;
  compId: string;
  pinA?: string;
  pinB?: string;
  label?: string;
  role: ElementRole;
  /** forward voltage for a diode */
  vf?: number;
  /** dynamic series resistance for a diode */
  rs?: number;
}

export interface NetlistNode {
  id: number;
  /** island (galvanically connected group) this node belongs to */
  island: number;
  isGround: boolean;
  name: string;
  terminals: { compId: string; pinId: string }[];
}

export interface Netlist {
  nodes: NetlistNode[];
  elements: NetlistElement[];
  /** node ids per island */
  islands: number[][];
  /** islands with no ground reference — they cannot be solved */
  floatingIslands: number[];
  /** terminals that could not be mapped (unknown pins, dangling wires) */
  orphans: { compId: string; pinId: string }[];
}

export interface BranchResult {
  elementId: string;
  compId: string;
  kind: ElementKind;
  label: string;
  /** volts across the element, a relative to b */
  voltage: number;
  /** amps, positive flowing a -> b */
  current: number;
  /** watts dissipated by the element (always >= 0) */
  power: number;
  /** watts delivered by the element when it is a source */
  supplied: number;
}

export interface NodeResult {
  nodeId: number;
  name: string;
  voltage: number;
  island: number;
  isGround: boolean;
}

export type SolveFailure =
  | "no-ground"
  | "singular"
  | "no-elements"
  | "not-converged"
  | "numeric";

export interface DcAnalysis {
  ok: boolean;
  failure?: SolveFailure;
  /** human readable diagnosis of a failed solve */
  reason?: string;
  nodeVoltages: Record<number, number>;
  nodes: NodeResult[];
  branches: BranchResult[];
  /** watts per component (dissipated) */
  componentPower: Record<string, number>;
  /** watts per component delivered as a source */
  componentSupplied: Record<string, number>;
  /** amps per component element, keyed `${compId}:${elementId}` */
  componentCurrent: Record<string, number>;
  floatingIslands: number[];
  iterations: number;
}

export interface EquivalentResistance {
  ok: boolean;
  ohms: number | null;
  reason?: string;
}
