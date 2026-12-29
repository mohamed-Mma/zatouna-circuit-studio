// ==========================================
// Netlist builder — from the canvas to nodes and branches.
// Wires and internal shorts become galvanically joined nets,
// each component model contributes elements, and the result is
// split into islands that are solved independently.
// ==========================================
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "../data/catalog";
import { COMPONENT_MODELS } from "./models";
import { findHole, type BoardKind, type BoardPlacement } from "./breadboard";
import type { Netlist, NetlistElement, NetlistNode } from "./types";

class UnionFind {
  private parent = new Map<string, string>();

  add(key: string) {
    if (!this.parent.has(key)) this.parent.set(key, key);
  }

  find(key: string): string {
    this.add(key);
    let root = key;
    while (this.parent.get(root) !== root) root = this.parent.get(root)!;
    let cur = key;
    while (this.parent.get(cur) !== root) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }

  groups(): Map<string, string[]> {
    const out = new Map<string, string[]>();
    for (const key of this.parent.keys()) {
      const root = this.find(key);
      const list = out.get(root) ?? [];
      list.push(key);
      out.set(root, list);
    }
    return out;
  }
}

export const terminalKey = (compId: string, pinId: string) => `${compId}:${pinId}`;

/** A breadboard in the project: which holes each pin sits in, and any jumpers between holes. */
export interface BoardWiring {
  boardCompId: string;
  kind: BoardKind;
  placements: BoardPlacement[];
  /** jumper wires between two holes on the same board */
  jumpers?: { id: string; fromHole: string; toHole: string }[];
}

export function buildNetlist(
  components: PlacedComponent[],
  wires: Wire[],
  boards: BoardWiring[] = []
): Netlist {
  const uf = new UnionFind();
  const orphans: { compId: string; pinId: string }[] = [];

  // 1. every real pin of every placed component is a terminal
  const pinType = new Map<string, string>();
  for (const c of components) {
    const spec = COMPONENT_CATALOG[c.kind];
    if (!spec) continue;
    for (const pin of spec.pins) {
      const key = terminalKey(c.id, pin.id);
      uf.add(key);
      pinType.set(key, pin.type);
    }
  }

  // 2. wires join terminals
  for (const w of wires) {
    const a = terminalKey(w.fromCompId, w.fromPinId);
    const b = terminalKey(w.toCompId, w.toPinId);
    if (!pinType.has(a) || !pinType.has(b)) {
      if (!pinType.has(a)) orphans.push({ compId: w.fromCompId, pinId: w.fromPinId });
      if (!pinType.has(b)) orphans.push({ compId: w.toCompId, pinId: w.toPinId });
      continue;
    }
    uf.union(a, b);
  }

  // 2b. breadboards: pins in the same hole group are joined, jumpers join groups
  const groupTerminal = new Map<string, string>();
  for (const board of boards) {
    const groupOf = (holeId: string) => findHole(board.kind, holeId)?.group;
    for (const p of board.placements) {
      const group = groupOf(p.holeId);
      const key = terminalKey(p.compId, p.pinId);
      if (!group || !pinType.has(key)) continue;
      const gk = `${board.boardCompId}:${group}`;
      const first = groupTerminal.get(gk);
      if (first) uf.union(first, key);
      else groupTerminal.set(gk, key);
    }
    for (const jumper of board.jumpers ?? []) {
      const a = groupOf(jumper.fromHole);
      const b = groupOf(jumper.toHole);
      if (!a || !b) continue;
      const ka = `${board.boardCompId}:${a}`;
      const kb = `${board.boardCompId}:${b}`;
      if (groupTerminal.has(ka) && groupTerminal.has(kb)) {
        uf.union(groupTerminal.get(ka)!, groupTerminal.get(kb)!);
      } else if (groupTerminal.has(ka)) {
        groupTerminal.set(kb, groupTerminal.get(ka)!);
      } else if (groupTerminal.has(kb)) {
        groupTerminal.set(ka, groupTerminal.get(kb)!);
      }
    }
  }

  // 3. internal shorts (breadboard rails, closed contacts)
  for (const c of components) {
    const model = COMPONENT_MODELS[c.kind];
    if (!model?.shorts) continue;
    for (const [a, b] of model.shorts(c)) {
      const ka = terminalKey(c.id, a);
      const kb = terminalKey(c.id, b);
      if (pinType.has(ka) && pinType.has(kb)) uf.union(ka, kb);
    }
  }

  // 4. nets -> node ids
  const nodeIdByRoot = new Map<string, number>();
  const nodes: NetlistNode[] = [];
  const groups = uf.groups();
  for (const [root, keys] of groups) {
    const id = nodes.length;
    nodeIdByRoot.set(root, id);
    const terminals = keys.map((k) => {
      const [compId, ...rest] = k.split(":");
      return { compId, pinId: rest.join(":") };
    });
    const groundCount = terminals.filter((t) => pinType.get(terminalKey(t.compId, t.pinId)) === "ground").length;
    const name =
      terminals.length > 0
        ? `${terminals[0].compId}.${terminals[0].pinId}${terminals.length > 1 ? `+${terminals.length - 1}` : ""}`
        : `net${id}`;
    nodes.push({ id, island: -1, isGround: groundCount > 0, name, terminals });
  }

  const nodeOf = (compId: string, pinId: string): number | null => {
    const root = uf.find(terminalKey(compId, pinId));
    return nodeIdByRoot.get(root) ?? null;
  };

  // 5. elements from the component registry
  const elements: NetlistElement[] = [];
  let internalSeq = 0;
  const addInternalNode = (compId: string, pinId: string): number => {
    const id = nodes.length;
    nodes.push({
      id,
      island: -1,
      isGround: false,
      name: `${compId}.${pinId}#${internalSeq++}`,
      terminals: [],
    });
    return id;
  };

  for (const c of components) {
    const model = COMPONENT_MODELS[c.kind];
    if (!model) continue;
    for (const spec of model.elements(c)) {
      const a = nodeOf(c.id, spec.a);
      const b = nodeOf(c.id, spec.b);
      if (a === null || b === null) continue;
      // a source whose terminals are shorted still drives current through its
      // internal resistance, which is how a short circuit is detected
      const shortedSource = a === b && spec.kind === "vsource" && !!spec.seriesR;
      if (a === b && !shortedSource) continue;

      if (spec.kind === "vsource" && spec.seriesR && spec.seriesR > 0) {
        const mid = addInternalNode(c.id, spec.a);
        elements.push({
          id: `${c.id}:src:${elements.length}`,
          kind: "vsource",
          a,
          b: mid,
          value: spec.value,
          compId: c.id,
          pinA: spec.a,
          pinB: spec.b,
          label: spec.label,
          role: spec.role,
        });
        elements.push({
          id: `${c.id}:esr:${elements.length}`,
          kind: "resistor",
          a: mid,
          b,
          value: spec.seriesR,
          compId: c.id,
          pinA: spec.a,
          pinB: spec.b,
          label: `${spec.label ?? "source"} internal`,
          role: "conductor",
        });
      } else {
        elements.push({
          id: `${c.id}:${spec.kind}:${elements.length}`,
          kind: spec.kind,
          a,
          b,
          value: spec.value,
          compId: c.id,
          pinA: spec.a,
          pinB: spec.b,
          label: spec.label,
          role: spec.role,
          vf: spec.vf,
          rs: spec.rs,
        });
      }
    }
  }

  // 6. islands: nodes joined by any element
  const islandUf = new UnionFind();
  for (const n of nodes) islandUf.add(`n${n.id}`);
  for (const e of elements) islandUf.union(`n${e.a}`, `n${e.b}`);
  const islandGroups = islandUf.groups();
  const islands: number[][] = [];
  const floatingIslands: number[] = [];
  const islandIdByRoot = new Map<string, number>();

  for (const [root, keys] of islandGroups) {
    const ids = keys.map((k) => Number(k.slice(1)));
    const idx = islands.length;
    islandIdByRoot.set(root, idx);
    for (const id of ids) nodes[id].island = idx;

    const grounded = ids.filter((id) => nodes[id].isGround);
    if (grounded.length === 0) {
      // only flag islands that actually carry elements
      const carries = elements.some((e) => ids.includes(e.a) || ids.includes(e.b));
      if (carries) floatingIslands.push(idx);
    }
    islands.push(ids);
  }

  return { nodes, elements, islands, floatingIslands, orphans };
}
