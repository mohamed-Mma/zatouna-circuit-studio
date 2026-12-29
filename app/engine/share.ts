// ==========================================
// Project sharing — مشاركة المشروعات
// A share link carries the whole project in the URL hash, so sharing works
// with no server. A QR code of that link is generated locally.
// ==========================================

import type { PlacedComponent, Wire } from "../data/catalog";

export interface SharePayload {
  v: 1;
  name?: string;
  components: PlacedComponent[];
  wires: Wire[];
}

/** Compact wire form: [fromIdx, fromPin, toIdx, toPin, color] */
type WireTuple = [number, string, number, string, string];
/** Compact component form: [kind, x, y, rotation, flippedH, flippedV] */
type CompTuple = [string, number, number, number, number, number];

interface CompactPayload {
  v: 2;
  n?: string;
  c: CompTuple[];
  w: WireTuple[];
}

function toCompact(payload: SharePayload): CompactPayload {
  const index = new Map<string, number>();
  const c: CompTuple[] = payload.components.map((comp, i) => {
    index.set(comp.id, i);
    return [
      comp.kind,
      Math.round(comp.x),
      Math.round(comp.y),
      Math.round((comp.rotation ?? 0) / 90),
      comp.flippedH ? 1 : 0,
      comp.flippedV ? 1 : 0,
    ];
  });
  const w: WireTuple[] = [];
  for (const wire of payload.wires) {
    const a = index.get(wire.fromCompId);
    const b = index.get(wire.toCompId);
    if (a === undefined || b === undefined) continue;
    w.push([a, wire.fromPinId, b, wire.toPinId, wire.color]);
  }
  return { v: 2, n: payload.name, c, w };
}

function fromCompact(compact: CompactPayload): SharePayload {
  const components: PlacedComponent[] = compact.c.map((t, i) => ({
    id: `s${i}`,
    kind: t[0] as PlacedComponent["kind"],
    x: t[1],
    y: t[2],
    isOn: true,
    sliderValue: 50,
    ...(t[3] ? { rotation: t[3] * 90 } : {}),
    ...(t[4] ? { flippedH: true } : {}),
    ...(t[5] ? { flippedV: true } : {}),
  }));
  const wires: Wire[] = compact.w.map((t, i) => ({
    id: `sw${i}`,
    fromCompId: `s${t[0]}`,
    fromPinId: t[1],
    toCompId: `s${t[2]}`,
    toPinId: t[3],
    color: t[4],
  }));
  return { v: 1, name: compact.n, components, wires };
}

/** Compact, URL-safe encoding of a project. */
export function encodeShare(payload: SharePayload): string {
  const json = JSON.stringify(toCompact(payload));
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeShare(token: string): SharePayload | null {
  try {
    const padded = token.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as SharePayload | CompactPayload;
    if (parsed?.v === 2) {
      const compact = parsed as CompactPayload;
      if (!Array.isArray(compact.c) || !Array.isArray(compact.w)) return null;
      return fromCompact(compact);
    }
    const legacy = parsed as SharePayload;
    if (legacy?.v !== 1 || !Array.isArray(legacy.components) || !Array.isArray(legacy.wires)) return null;
    return legacy;
  } catch {
    return null;
  }
}

export function shareUrl(origin: string, pathname: string, payload: SharePayload): string {
  return `${origin}${pathname}#p=${encodeShare(payload)}`;
}

/** Split a share token into chunks small enough for a scannable QR code. */
export function shareChunks(token: string, size = 900): string[] {
  const out: string[] = [];
  for (let i = 0; i < token.length; i += size) out.push(token.slice(i, i + size));
  return out;
}
