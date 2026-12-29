// ==========================================
// Canvas operations — عمليات المحرر
// Pure functions over the placed components so the editor
// behaviour is testable without a browser.
// ==========================================
import { COMPONENT_CATALOG, type PlacedComponent, type Wire } from "../data/catalog";

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function boundsOf(components: PlacedComponent[]): Bounds | null {
  if (components.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of components) {
    const spec = COMPONENT_CATALOG[c.kind];
    const w = spec?.width ?? 100;
    const h = spec?.height ?? 100;
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x + w);
    maxY = Math.max(maxY, c.y + h);
  }
  return { minX, minY, maxX, maxY };
}

/** Rotate a component by 90° steps; width and height swap on odd turns. */
export function rotateComponent(c: PlacedComponent, quarterTurns = 1): PlacedComponent {
  const spec = COMPONENT_CATALOG[c.kind];
  const w = spec?.width ?? 100;
  const h = spec?.height ?? 100;
  const turns = ((c.rotation ?? 0) + quarterTurns * 90) % 360;
  const odd = turns % 180 !== 0;
  return {
    ...c,
    rotation: turns,
    x: odd ? c.x + (w - h) / 2 : c.x,
    y: odd ? c.y + (h - w) / 2 : c.y,
  };
}

export function flipComponent(c: PlacedComponent, axis: "h" | "v"): PlacedComponent {
  return {
    ...c,
    flippedH: axis === "h" ? !c.flippedH : c.flippedH,
    flippedV: axis === "v" ? !c.flippedV : c.flippedV,
  };
}

export type AlignMode = "left" | "right" | "centerX" | "top" | "bottom" | "centerY";

/** Align the selection to its own bounding box. */
export function alignComponents(components: PlacedComponent[], ids: string[], mode: AlignMode): PlacedComponent[] {
  const selected = components.filter((c) => ids.includes(c.id));
  const box = boundsOf(selected);
  if (!box) return components;
  return components.map((c) => {
    if (!ids.includes(c.id)) return c;
    const spec = COMPONENT_CATALOG[c.kind];
    const w = spec?.width ?? 100;
    const h = spec?.height ?? 100;
    switch (mode) {
      case "left":
        return { ...c, x: box.minX };
      case "right":
        return { ...c, x: box.maxX - w };
      case "centerX":
        return { ...c, x: box.minX + (box.maxX - box.minX - w) / 2 };
      case "top":
        return { ...c, y: box.minY };
      case "bottom":
        return { ...c, y: box.maxY - h };
      case "centerY":
        return { ...c, y: box.minY + (box.maxY - box.minY - h) / 2 };
      default:
        return c;
    }
  });
}

/** Spread the selection evenly between the two outermost items. */
export function distributeComponents(
  components: PlacedComponent[],
  ids: string[],
  axis: "x" | "y"
): PlacedComponent[] {
  const selected = components
    .filter((c) => ids.includes(c.id))
    .sort((a, b) => (axis === "x" ? a.x - b.x : a.y - b.y));
  if (selected.length < 3) return components;

  const first = selected[0];
  const last = selected[selected.length - 1];
  const span = axis === "x" ? last.x - first.x : last.y - first.y;
  const step = span / (selected.length - 1);

  const positions = new Map<string, number>();
  selected.forEach((c, i) => positions.set(c.id, (axis === "x" ? first.x : first.y) + step * i));

  return components.map((c) => {
    const pos = positions.get(c.id);
    if (pos === undefined) return c;
    return axis === "x" ? { ...c, x: Math.round(pos) } : { ...c, y: Math.round(pos) };
  });
}

export interface Clipboard {
  components: PlacedComponent[];
  wires: Wire[];
}

/** Copy the selection, keeping only wires fully inside it. */
export function copySelection(
  components: PlacedComponent[],
  wires: Wire[],
  ids: string[]
): Clipboard {
  const picked = components.filter((c) => ids.includes(c.id)).map((c) => ({ ...c }));
  const inside = wires
    .filter((w) => ids.includes(w.fromCompId) && ids.includes(w.toCompId))
    .map((w) => ({ ...w }));
  return { components: picked, wires: inside };
}

let pasteCounter = 0;

/** Paste a clipboard with new ids, offset so it does not sit on the original. */
export function pasteClipboard(clip: Clipboard, offset = 24): { components: PlacedComponent[]; wires: Wire[] } {
  const stamp = `${Date.now().toString(36)}${pasteCounter++}`;
  const idMap = new Map<string, string>();
  const components = clip.components.map((c) => {
    const id = `${c.id}_copy${stamp}`;
    idMap.set(c.id, id);
    return { ...c, id, x: c.x + offset, y: c.y + offset };
  });
  const wires = clip.wires.map((w) => ({
    ...w,
    id: `${w.id}_copy${stamp}`,
    fromCompId: idMap.get(w.fromCompId) ?? w.fromCompId,
    toCompId: idMap.get(w.toCompId) ?? w.toCompId,
  }));
  return { components, wires };
}

/** Snap a coordinate to the grid. */
export function snap(value: number, grid = 10): number {
  return Math.round(value / grid) * grid;
}

/** Guide lines that line up with other components' edges and centres. */
export interface Guide {
  axis: "x" | "y";
  position: number;
  kind: "edge" | "center";
}

export function smartGuides(
  components: PlacedComponent[],
  moving: PlacedComponent,
  tolerance = 6
): Guide[] {
  const guides: Guide[] = [];
  const spec = COMPONENT_CATALOG[moving.kind];
  const w = spec?.width ?? 100;
  const h = spec?.height ?? 100;
  const targets = [moving.x, moving.x + w / 2, moving.x + w];
  const targetsY = [moving.y, moving.y + h / 2, moving.y + h];

  for (const other of components) {
    if (other.id === moving.id) continue;
    const os = COMPONENT_CATALOG[other.kind];
    const ow = os?.width ?? 100;
    const oh = os?.height ?? 100;
    for (const [i, tx] of targets.entries()) {
      for (const [j, ox] of [other.x, other.x + ow / 2, other.x + ow].entries()) {
        if (Math.abs(tx - ox) <= tolerance) {
          guides.push({ axis: "x", position: ox, kind: i === 1 || j === 1 ? "center" : "edge" });
        }
      }
    }
    for (const [i, ty] of targetsY.entries()) {
      for (const [j, oy] of [other.y, other.y + h / 2, other.y + oh].entries()) {
        if (Math.abs(ty - oy) <= tolerance) {
          guides.push({ axis: "y", position: oy, kind: i === 1 || j === 1 ? "center" : "edge" });
        }
      }
    }
  }
  // de-duplicate identical guides
  const seen = new Set<string>();
  return guides.filter((g) => {
    const key = `${g.axis}:${g.position}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Group id helper: components sharing a groupId move and delete together. */
export function groupSelection(components: PlacedComponent[], ids: string[], groupId: string): PlacedComponent[] {
  return components.map((c) => (ids.includes(c.id) ? { ...c, groupId } : c));
}

export function ungroup(components: PlacedComponent[], ids: string[]): PlacedComponent[] {
  return components.map((c) => {
    if (!ids.includes(c.id)) return c;
    const next = { ...c };
    delete next.groupId;
    return next;
  });
}

/** Expand a selection to whole groups. */
export function expandToGroups(components: PlacedComponent[], ids: string[]): string[] {
  const groups = new Set(
    components.filter((c) => ids.includes(c.id) && c.groupId).map((c) => c.groupId as string)
  );
  const out = new Set(ids);
  for (const c of components) if (c.groupId && groups.has(c.groupId)) out.add(c.id);
  return [...out];
}

/** Auto layout: a tidy grid ordered by category then name. */
export function autoLayout(components: PlacedComponent[], columns = 4, gapX = 40, gapY = 40): PlacedComponent[] {
  const order = [...components].sort((a, b) => {
    const ca = COMPONENT_CATALOG[a.kind]?.category ?? "";
    const cb = COMPONENT_CATALOG[b.kind]?.category ?? "";
    return ca === cb ? a.kind.localeCompare(b.kind) : ca.localeCompare(cb);
  });
  let x = 40;
  let y = 40;
  let col = 0;
  let rowHeight = 0;
  const placed = new Map<string, { x: number; y: number }>();
  for (const c of order) {
    const spec = COMPONENT_CATALOG[c.kind];
    const w = spec?.width ?? 100;
    const h = spec?.height ?? 100;
    placed.set(c.id, { x, y });
    rowHeight = Math.max(rowHeight, h);
    col++;
    if (col >= columns) {
      col = 0;
      x = 40;
      y += rowHeight + gapY;
      rowHeight = 0;
    } else {
      x += w + gapX;
    }
  }
  return components.map((c) => ({ ...c, ...(placed.get(c.id) ?? {}) }));
}

/**
 * Where a pin sits on the canvas once the part is rotated and flipped.
 * Rotation is clockwise in quarter turns, flips are about the part's centre.
 */
export function pinWorldPosition(
  comp: PlacedComponent,
  pin: { x: number; y: number },
  size: { width: number; height: number }
): { x: number; y: number } {
  let dx = pin.x - size.width / 2;
  let dy = pin.y - size.height / 2;
  if (comp.flippedH) dx = -dx;
  if (comp.flippedV) dy = -dy;
  const turns = (((comp.rotation ?? 0) / 90) % 4 + 4) % 4;
  for (let i = 0; i < turns; i++) {
    const nx = -dy;
    const ny = dx;
    dx = nx;
    dy = ny;
  }
  return { x: comp.x + size.width / 2 + dx, y: comp.y + size.height / 2 + dy };
}

/** Components that can be dragged: not locked and not hidden. */
export function isDraggable(comp: PlacedComponent): boolean {
  return !comp.locked && !comp.hidden;
}

/** Bring the given ids to the front (drawn last) or send them to the back. */
export function reorderComponents(components: PlacedComponent[], ids: string[], mode: "front" | "back"): PlacedComponent[] {
  const chosen = components.filter((c) => ids.includes(c.id));
  const rest = components.filter((c) => !ids.includes(c.id));
  return mode === "front" ? [...rest, ...chosen] : [...chosen, ...rest];
}

/** Bounding box of the whole project, used by the mini map and auto layout. */
export function projectBounds(components: PlacedComponent[], specs: (c: PlacedComponent) => { width: number; height: number }): Bounds | null {
  if (components.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of components) {
    const size = specs(c);
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x + size.width);
    maxY = Math.max(maxY, c.y + size.height);
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Smart wire routing: pick an orthogonal path between two pins that crosses the
 * fewest part outlines. Candidates are the two L shapes, the Z shapes through
 * the midpoint, and the direct line, so a wire never runs through a board when
 * a cheap detour exists.
 */
export function routeWire(
  from: { x: number; y: number },
  to: { x: number; y: number },
  obstacles: { x: number; y: number; width: number; height: number }[] = []
): { x: number; y: number }[] {
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;
  const candidates: { x: number; y: number }[][] = [
    [from, { x: to.x, y: from.y }, to],
    [from, { x: from.x, y: to.y }, to],
    [from, { x: midX, y: from.y }, { x: midX, y: to.y }, to],
    [from, { x: from.x, y: midY }, { x: to.x, y: midY }, to],
  ];

  const crosses = (a: { x: number; y: number }, b: { x: number; y: number }, box: { x: number; y: number; width: number; height: number }) => {
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    const minY = Math.min(a.y, b.y);
    const maxY = Math.max(a.y, b.y);
    return maxX > box.x && minX < box.x + box.width && maxY > box.y && minY < box.y + box.height;
  };

  let best = candidates[0];
  let bestScore = Infinity;
  for (const path of candidates) {
    let score = 0;
    for (let i = 0; i < path.length - 1; i++) {
      for (const box of obstacles) if (crosses(path[i], path[i + 1], box)) score += 1;
      score += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y) * 0.0005;
    }
    if (score < bestScore) {
      bestScore = score;
      best = path;
    }
  }
  return best;
}
