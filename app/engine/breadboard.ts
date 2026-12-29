// ==========================================
// Breadboard 2.0 — لوحة التجارب
// Real hole geometry and connectivity for 400 and 830 point
// boards: columns of five split by the centre gap, plus four
// power rails. The netlist builder consumes `boardShorts`.
// ==========================================

export type BoardKind = "breadboard_400" | "breadboard_830";

export type HoleRow = "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j";
export const ROWS: HoleRow[] = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];

export interface Hole {
  id: string;
  /** holes sharing a group are electrically joined */
  group: string;
  kind: "tie" | "rail";
  col: number;
  row: HoleRow | "rail";
  rail?: "plus" | "minus";
  side?: "top" | "bottom";
}

export interface BoardSpec {
  kind: BoardKind;
  columns: number;
  railHoles: number;
  totalHoles: number;
  label: string;
}

export const BOARD_SPECS: Record<BoardKind, BoardSpec> = {
  breadboard_400: { kind: "breadboard_400", columns: 30, railHoles: 25, totalHoles: 400, label: "400 نقطة" },
  breadboard_830: { kind: "breadboard_830", columns: 63, railHoles: 50, totalHoles: 830, label: "830 نقطة" },
};

const tieId = (col: number, row: HoleRow) => `h${col}${row}`;
const railId = (side: "top" | "bottom", rail: "plus" | "minus", index: number) =>
  `r${side === "top" ? "t" : "b"}${rail === "plus" ? "p" : "n"}${index}`;

/** Every hole on a board, tie points first then rails. */
export function boardHoles(kind: BoardKind): Hole[] {
  const spec = BOARD_SPECS[kind];
  const holes: Hole[] = [];
  for (let col = 1; col <= spec.columns; col++) {
    for (const row of ROWS) {
      holes.push({
        id: tieId(col, row),
        group: `col${col}${row <= "e" ? "top" : "bottom"}`,
        kind: "tie",
        col,
        row,
      });
    }
  }
  for (const side of ["top", "bottom"] as const) {
    for (const rail of ["plus", "minus"] as const) {
      for (let i = 1; i <= spec.railHoles; i++) {
        holes.push({
          id: railId(side, rail, i),
          group: `rail${side}${rail}`,
          kind: "rail",
          col: i,
          row: "rail",
          rail,
          side,
        });
      }
    }
  }
  return holes;
}

/** group id -> hole ids */
export function holeGroups(kind: BoardKind): Record<string, string[]> {
  const groups: Record<string, string[]> = {};
  for (const hole of boardHoles(kind)) (groups[hole.group] ??= []).push(hole.id);
  return groups;
}

export function findHole(kind: BoardKind, holeId: string): Hole | undefined {
  return boardHoles(kind).find((h) => h.id === holeId);
}

/** All holes electrically joined to this one (including itself). */
export function connectedGroup(kind: BoardKind, holeId: string): string[] {
  const hole = findHole(kind, holeId);
  if (!hole) return [];
  return holeGroups(kind)[hole.group] ?? [];
}

export function areConnected(kind: BoardKind, a: string, b: string): boolean {
  if (a === b) return true;
  const holeA = findHole(kind, a);
  const holeB = findHole(kind, b);
  if (!holeA || !holeB) return false;
  return holeA.group === holeB.group;
}

/** Power and ground rails, as hole id lists. */
export function railHoles(kind: BoardKind): { plus: string[]; minus: string[]; top: string[]; bottom: string[] } {
  const holes = boardHoles(kind);
  return {
    plus: holes.filter((h) => h.rail === "plus").map((h) => h.id),
    minus: holes.filter((h) => h.rail === "minus").map((h) => h.id),
    top: holes.filter((h) => h.side === "top").map((h) => h.id),
    bottom: holes.filter((h) => h.side === "bottom").map((h) => h.id),
  };
}

/**
 * Zero-ohm connections inside the board, as [from, to] pin id pairs.
 * Each group is chained so the union-find in the netlist builder joins
 * the whole row or rail with a single pass.
 */
export function boardShorts(kind: BoardKind): [string, string][] {
  const shorts: [string, string][] = [];
  for (const holes of Object.values(holeGroups(kind))) {
    for (let i = 1; i < holes.length; i++) shorts.push([holes[i - 1], holes[i]]);
  }
  return shorts;
}

/** Where a component pin sits when it is plugged into the board. */
export interface BoardPlacement {
  compId: string;
  pinId: string;
  holeId: string;
}

/** Two pins plugged into the same electrical group are connected. */
export function pinsConnectedThroughBoard(
  kind: BoardKind,
  placements: BoardPlacement[],
  compA: string,
  pinA: string,
  compB: string,
  pinB: string
): boolean {
  const a = placements.find((p) => p.compId === compA && p.pinId === pinA);
  const b = placements.find((p) => p.compId === compB && p.pinId === pinB);
  if (!a || !b) return false;
  return areConnected(kind, a.holeId, b.holeId);
}

/** A row of holes that already carries both a power and a ground pin is a short. */
export function findShortedRows(kind: BoardKind, placements: BoardPlacement[]): { group: string; holes: string[] }[] {
  const byGroup = new Map<string, BoardPlacement[]>();
  for (const p of placements) {
    const hole = findHole(kind, p.holeId);
    if (!hole) continue;
    const list = byGroup.get(hole.group) ?? [];
    list.push(p);
    byGroup.set(hole.group, list);
  }
  const shorts: { group: string; holes: string[] }[] = [];
  for (const [group, list] of byGroup) {
    const hasPower = list.some((p) => /^(vcc|v5|v33|vin|pos|v12|vout|\+)$/i.test(p.pinId));
    const hasGround = list.some((p) => /^(gnd|neg|-|−)$/i.test(p.pinId));
    if (hasPower && hasGround) shorts.push({ group, holes: list.map((p) => p.holeId) });
  }
  return shorts;
}

/** Total number of holes, used by the UI and by tests. */
export function holeCount(kind: BoardKind): number {
  return boardHoles(kind).length;
}

/**
 * Snap a part onto a board: each pin takes the nearest free hole, preferring a
 * single row so the part reads as plugged in rather than scattered.
 */
/** Physical position of a hole on the board in millimetres (2.54 mm pitch). */
export const HOLE_PITCH = 2.54;
const ROW_INDEX: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 6, g: 7, h: 8, i: 9, j: 10 };

export function holePosition(hole: Hole): { x: number; y: number } {
  if (hole.kind === "rail") {
    const top = hole.side === "top";
    const plus = hole.rail === "plus";
    const y = top ? (plus ? -2 : -1) * HOLE_PITCH : (plus ? 15 : 16) * HOLE_PITCH;
    return { x: (hole.col - 1) * HOLE_PITCH, y };
  }
  const row = ROW_INDEX[String(hole.row)] ?? 0;
  return { x: (hole.col - 1) * HOLE_PITCH, y: (3 + row) * HOLE_PITCH };
}

export function autoPlace(
  kind: BoardKind,
  comp: { id: string; kind: string; x: number; y: number },
  pinOffsets: { pinId: string; dx: number; dy: number }[],
  takenHoles: string[] = []
): BoardPlacement[] {
  const holes = boardHoles(kind).filter((h) => !takenHoles.includes(h.id));
  if (holes.length === 0 || pinOffsets.length === 0) return [];
  const taken = new Set<string>();
  const out: BoardPlacement[] = [];
  for (const pin of pinOffsets) {
    const targetX = comp.x + pin.dx;
    const targetY = comp.y + pin.dy;
    let best: Hole | undefined;
    let bestDist = Infinity;
    for (const hole of holes) {
      if (taken.has(hole.id)) continue;
      const pos = holePosition(hole);
      const d = Math.hypot(pos.x - targetX, pos.y - targetY);
      if (d < bestDist) {
        bestDist = d;
        best = hole;
      }
    }
    if (best) {
      taken.add(best.id);
      out.push({ compId: comp.id, pinId: pin.pinId, holeId: best.id });
    }
  }
  return out;
}

/** Which holes are free on a board given the current placements. */
export function freeHoles(kind: BoardKind, placements: BoardPlacement[]): Hole[] {
  const used = new Set(placements.map((p) => p.holeId));
  return boardHoles(kind).filter((h) => !used.has(h.id));
}

/** Power-rail holes, used by the UI to highlight the rails. */
export function powerRailHoles(kind: BoardKind): Hole[] {
  return boardHoles(kind).filter((h) => h.rail === "plus" || h.rail === "minus");
}
