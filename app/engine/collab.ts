// ==========================================
// Collaboration — التعاون الجماعي
// Roles, presence, activity history, conflict resolution and room
// codes for the PeerJS room. Pure logic, so it is testable without
// a network.
// ==========================================
import type { PlacedComponent, Wire } from "../data/catalog";

export type Role = "host" | "editor" | "viewer";

export const ROLE_PERMISSIONS: Record<Role, { move: boolean; wire: boolean; chat: boolean; kick: boolean }> = {
  host: { move: true, wire: true, chat: true, kick: true },
  editor: { move: true, wire: true, chat: true, kick: false },
  viewer: { move: false, wire: false, chat: true, kick: false },
};

export const canEdit = (role: Role): boolean => ROLE_PERMISSIONS[role].move;

export interface PeerPresence {
  peerId: string;
  name: string;
  role: Role;
  color: string;
  cursor?: { x: number; y: number };
  selection?: string[];
  lastSeen: number;
  online: boolean;
}

const COLORS = ["#22d3ee", "#f59e0b", "#a78bfa", "#34d399", "#f472b6", "#60a5fa"];

export function colorForPeer(peerId: string): string {
  let hash = 0;
  for (let i = 0; i < peerId.length; i++) hash = (hash * 31 + peerId.charCodeAt(i)) >>> 0;
  return COLORS[hash % COLORS.length];
}

/** Track peers and mark the ones that stopped sending heartbeats. */
export function updatePresence(
  peers: Record<string, PeerPresence>,
  update: { peerId: string; name?: string; role?: Role; cursor?: { x: number; y: number }; selection?: string[] },
  now = Date.now()
): Record<string, PeerPresence> {
  const existing = peers[update.peerId];
  return {
    ...peers,
    [update.peerId]: {
      peerId: update.peerId,
      name: update.name ?? existing?.name ?? update.peerId.slice(0, 6),
      role: update.role ?? existing?.role ?? "editor",
      color: existing?.color ?? colorForPeer(update.peerId),
      cursor: update.cursor ?? existing?.cursor,
      selection: update.selection ?? existing?.selection,
      lastSeen: now,
      online: true,
    },
  };
}

/** Peers with no heartbeat for longer than `timeoutMs` are shown offline. */
export function prunePresence(
  peers: Record<string, PeerPresence>,
  now = Date.now(),
  timeoutMs = 20000
): Record<string, PeerPresence> {
  const next: Record<string, PeerPresence> = {};
  for (const [id, peer] of Object.entries(peers)) {
    next[id] = { ...peer, online: now - peer.lastSeen < timeoutMs };
  }
  return next;
}

export type ActivityKind = "join" | "leave" | "move" | "wire" | "delete" | "chat" | "role" | "save";

export interface ActivityEntry {
  id: string;
  at: number;
  peerId: string;
  name: string;
  kind: ActivityKind;
  detail: string;
}

export function logActivity(
  log: ActivityEntry[],
  entry: Omit<ActivityEntry, "id" | "at">,
  now = Date.now(),
  limit = 100
): ActivityEntry[] {
  const next = [...log, { ...entry, id: `${now}-${log.length}`, at: now }];
  return next.slice(-limit);
}

/** Last-write-wins merge keyed by id, with a deterministic tiebreak on peer id. */
export interface Stamped<T> {
  value: T;
  at: number;
  by: string;
}

export function mergeById<T extends { id: string }>(
  local: Stamped<T>[],
  remote: Stamped<T>[]
): { merged: Stamped<T>[]; conflicts: number } {
  const byId = new Map<string, Stamped<T>>();
  let conflicts = 0;
  for (const item of local) byId.set(item.value.id, item);
  for (const item of remote) {
    const existing = byId.get(item.value.id);
    if (!existing) {
      byId.set(item.value.id, item);
      continue;
    }
    if (item.at > existing.at || (item.at === existing.at && item.by > existing.by)) {
      byId.set(item.value.id, item);
      conflicts++;
    } else if (item.at === existing.at && item.by !== existing.by) {
      conflicts++;
    }
  }
  return { merged: [...byId.values()], conflicts };
}

/** Merge two whole projects by component and wire id. */
export function mergeProjects(
  local: { components: PlacedComponent[]; wires: Wire[]; at: number; by: string },
  remote: { components: PlacedComponent[]; wires: Wire[]; at: number; by: string }
): { components: PlacedComponent[]; wires: Wire[]; conflicts: number } {
  const components = mergeById<PlacedComponent>(
    local.components.map((value) => ({ value, at: local.at, by: local.by })),
    remote.components.map((value) => ({ value, at: remote.at, by: remote.by }))
  );
  const wires = mergeById<Wire>(
    local.wires.map((value) => ({ value, at: local.at, by: local.by })),
    remote.wires.map((value) => ({ value, at: remote.at, by: remote.by }))
  );
  return {
    components: components.merged.map((entry) => entry.value),
    wires: wires.merged.map((entry) => entry.value),
    conflicts: components.conflicts + wires.conflicts,
  };
}

export const ROOM_PREFIX = "zatouna-";

export function roomCodeFromLink(link: string): string | null {
  const match = /[#?&]room=([A-Za-z0-9-]+)/.exec(link);
  return match ? match[1] : null;
}

export function inviteLink(code: string, origin: string, pathname: string): string {
  return `${origin}${pathname}#room=${code}`;
}

/** Weak but useful gate: the room code plus a shared password must match. */
export function passwordHash(password: string, code: string): string {
  const input = `${code}:${password}`;
  let hash = 5381;
  for (let i = 0; i < input.length; i++) hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

export function checkPassword(password: string, code: string, expected: string): boolean {
  return passwordHash(password, code) === expected;
}

export function randomRoomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}

export type ConnectionState = "offline" | "connecting" | "connected" | "reconnecting" | "error";

/** Backoff for reconnection attempts, capped. */
export function retryDelay(attempt: number): number {
  return Math.min(30000, 1000 * 2 ** Math.max(0, attempt - 1));
}

export function nextConnectionState(current: ConnectionState, event: "open" | "close" | "error" | "retry"): ConnectionState {
  if (event === "open") return "connected";
  if (event === "close") return current === "connected" ? "reconnecting" : "offline";
  if (event === "error") return "error";
  if (event === "retry") return "connecting";
  return current;
}

export function describeRole(role: Role): string {
  return role === "host" ? "المضيف" : role === "editor" ? "محرر" : "مشاهد";
}

// ---------- live patch conflicts ----------

export interface LivePatch<T> {
  up: T[];
  del: string[];
}

/** Apply a patch, optionally skipping one id that the local user is still editing. */
export function applyPatch<T extends { id: string }>(list: T[], patch: LivePatch<T>, skip?: string | null): T[] {
  const map = new Map(list.map((item) => [item.id, item]));
  for (const id of patch.del) map.delete(id);
  for (const item of patch.up) {
    if (item.id === skip) continue;
    map.set(item.id, item);
  }
  return [...map.values()];
}

/**
 * Split an incoming patch into what can be applied now and what must wait for a
 * local drag to finish, so a remote edit never fights the pointer mid-gesture.
 */
export function splitPatch<T extends { id: string }>(
  patch: LivePatch<T>,
  lockedIds: string[]
): { now: LivePatch<T>; later: LivePatch<T> } {
  if (lockedIds.length === 0) return { now: patch, later: { up: [], del: [] } };
  const locked = new Set(lockedIds);
  const now: LivePatch<T> = { up: [], del: [] };
  const later: LivePatch<T> = { up: [], del: [] };
  for (const item of patch.up) (locked.has(item.id) ? later.up : now.up).push(item);
  for (const id of patch.del) (locked.has(id) ? later.del : now.del).push(id);
  return { now, later };
}

/** Fold a deferred patch into the queue, keeping the newest value per id. */
export function mergeDeferred<T extends { id: string }>(pending: LivePatch<T> | null, incoming: LivePatch<T>): LivePatch<T> {
  if (!pending) return incoming;
  const up = new Map(pending.up.map((item) => [item.id, item]));
  for (const item of incoming.up) up.set(item.id, item);
  const del = Array.from(new Set([...pending.del, ...incoming.del]));
  return { up: [...up.values()], del };
}
