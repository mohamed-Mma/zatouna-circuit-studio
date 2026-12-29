// ==========================================
// Image import — استيراد صور الدوائر
// Pin points recorded on an imported schematic image, and wire reconstruction
// from those points. Pure functions so the behaviour is testable.
// ==========================================

import type { Wire } from "../data/catalog";

export interface PinPoint {
  compId: string;
  pinId: string;
  /** normalised image coordinates, 0..1000 */
  x: number;
  y: number;
}

/**
 * Turn mapped pin points into wires: any two points on different parts that sit
 * within `threshold` image units become a wire, skipping pairs already wired.
 */
export function reconstructWires(
  points: PinPoint[],
  wires: Wire[],
  threshold = 60,
  color = "#22d3ee"
): Wire[] {
  const created: Wire[] = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const a = points[i];
      const b = points[j];
      if (a.compId === b.compId) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > threshold) continue;
      const exists = [...wires, ...created].some(
        (w) =>
          (w.fromCompId === a.compId && w.fromPinId === a.pinId && w.toCompId === b.compId && w.toPinId === b.pinId) ||
          (w.fromCompId === b.compId && w.fromPinId === b.pinId && w.toCompId === a.compId && w.toPinId === a.pinId)
      );
      if (exists) continue;
      created.push({
        id: `rw${i}-${j}-${created.length}`,
        fromCompId: a.compId,
        fromPinId: a.pinId,
        toCompId: b.compId,
        toPinId: b.pinId,
        color,
      });
    }
  }
  return created;
}

/** Which pins still have no point on the image. */
export function unmappedPins(
  points: PinPoint[],
  pins: { compId: string; pinId: string }[]
): { compId: string; pinId: string }[] {
  const mapped = new Set(points.map((p) => `${p.compId}::${p.pinId}`));
  return pins.filter((p) => !mapped.has(`${p.compId}::${p.pinId}`));
}
