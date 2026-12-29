import { describe, expect, it } from "vitest";
import { canEdit, checkPassword, colorForPeer, describeRole, inviteLink, logActivity, mergeById, mergeProjects, nextConnectionState, passwordHash, prunePresence, randomRoomCode, retryDelay, roomCodeFromLink, updatePresence, type ActivityEntry, applyPatch, splitPatch, mergeDeferred } from "../../app/engine/collab";
import type { PlacedComponent } from "../../app/data/catalog";

describe("roles", () => {
  it("gives the host and editors write access, viewers read only", () => {
    expect(canEdit("host")).toBe(true);
    expect(canEdit("editor")).toBe(true);
    expect(canEdit("viewer")).toBe(false);
    expect(describeRole("viewer")).toBe("مشاهد");
  });
});

describe("presence", () => {
  it("adds a peer with a stable colour", () => {
    const peers = updatePresence({}, { peerId: "peer-1", name: "سارة" }, 1000);
    expect(peers["peer-1"].name).toBe("سارة");
    expect(peers["peer-1"].online).toBe(true);
    expect(peers["peer-1"].color).toBe(colorForPeer("peer-1"));
  });

  it("keeps the colour and updates the cursor", () => {
    let peers = updatePresence({}, { peerId: "p", name: "أ" }, 1000);
    peers = updatePresence(peers, { peerId: "p", cursor: { x: 10, y: 20 } }, 2000);
    expect(peers["p"].cursor).toEqual({ x: 10, y: 20 });
    expect(peers["p"].name).toBe("أ");
  });

  it("marks silent peers offline", () => {
    const peers = updatePresence({}, { peerId: "p", name: "أ" }, 1000);
    const pruned = prunePresence(peers, 30000, 20000);
    expect(pruned["p"].online).toBe(false);
  });
});

describe("activity history", () => {
  it("appends entries and keeps the newest", () => {
    let log: ActivityEntry[] = [];
    log = logActivity(log, { peerId: "p", name: "أ", kind: "join", detail: "دخل" }, 1000, 3);
    log = logActivity(log, { peerId: "p", name: "أ", kind: "move", detail: "حرّك LED" }, 2000, 3);
    log = logActivity(log, { peerId: "p", name: "أ", kind: "wire", detail: "وصّل سلك" }, 3000, 3);
    log = logActivity(log, { peerId: "p", name: "أ", kind: "chat", detail: "أهلا" }, 4000, 3);
    expect(log).toHaveLength(3);
    expect(log[2].kind).toBe("chat");
  });
});

describe("conflict resolution", () => {
  const a: PlacedComponent = { id: "c1", kind: "led_red", x: 0, y: 0, isOn: true, sliderValue: 50 };
  const b: PlacedComponent = { id: "c1", kind: "led_red", x: 100, y: 0, isOn: true, sliderValue: 50 };

  it("keeps the newest write", () => {
    const { merged, conflicts } = mergeById(
      [{ value: a, at: 100, by: "peer-a" }],
      [{ value: b, at: 200, by: "peer-b" }]
    );
    expect(merged[0].value.x).toBe(100);
    expect(conflicts).toBe(1);
  });

  it("breaks ties deterministically on peer id", () => {
    const first = mergeById([{ value: a, at: 100, by: "peer-a" }], [{ value: b, at: 100, by: "peer-b" }]);
    const second = mergeById([{ value: b, at: 100, by: "peer-b" }], [{ value: a, at: 100, by: "peer-a" }]);
    expect(first.merged[0].value.x).toBe(second.merged[0].value.x);
  });

  it("merges whole projects by id", () => {
    const result = mergeProjects(
      { components: [a], wires: [], at: 100, by: "a" },
      { components: [b, { ...a, id: "c2" }], wires: [], at: 200, by: "b" }
    );
    expect(result.components).toHaveLength(2);
  });
});

describe("room codes, invites and passwords", () => {
  it("generates a six character code", () => {
    const code = randomRoomCode();
    expect(code).toHaveLength(6);
    expect(code).toMatch(/^[A-Z0-9]+$/);
  });

  it("builds and parses invite links", () => {
    const link = inviteLink("ABC123", "https://example.com", "/studio/");
    expect(link).toContain("#room=ABC123");
    expect(roomCodeFromLink(link)).toBe("ABC123");
    expect(roomCodeFromLink("https://example.com")).toBeNull();
  });

  it("checks the room password against the code", () => {
    const hash = passwordHash("secret", "ABC123");
    expect(checkPassword("secret", "ABC123", hash)).toBe(true);
    expect(checkPassword("wrong", "ABC123", hash)).toBe(false);
    expect(checkPassword("secret", "OTHER1", hash)).toBe(false);
  });
});

describe("connection state", () => {
  it("moves through connect, drop and retry", () => {
    expect(nextConnectionState("offline", "open")).toBe("connected");
    expect(nextConnectionState("connected", "close")).toBe("reconnecting");
    expect(nextConnectionState("reconnecting", "retry")).toBe("connecting");
    expect(nextConnectionState("connected", "error")).toBe("error");
  });

  it("backs off exponentially with a cap", () => {
    expect(retryDelay(1)).toBe(1000);
    expect(retryDelay(3)).toBe(4000);
    expect(retryDelay(20)).toBe(30000);
  });
});

describe("live patch conflicts", () => {
  type Comp = { id: string; x: number };

  it("applies a patch and honours the skip id", () => {
    const list: Comp[] = [{ id: "a", x: 1 }, { id: "b", x: 2 }];
    const out = applyPatch(list, { up: [{ id: "a", x: 10 }, { id: "b", x: 20 }], del: [] }, "a");
    expect(out.find((c) => c.id === "a")?.x).toBe(1);
    expect(out.find((c) => c.id === "b")?.x).toBe(20);
  });

  it("splits a patch around the id being dragged", () => {
    const patch = { up: [{ id: "a", x: 5 }, { id: "b", x: 6 }], del: ["c"] };
    const { now, later } = splitPatch(patch, ["a"]);
    expect(now.up.map((u) => u.id)).toEqual(["b"]);
    expect(now.del).toEqual(["c"]);
    expect(later.up.map((u) => u.id)).toEqual(["a"]);
    expect(later.del).toEqual([]);
  });

  it("applies everything immediately when nothing is locked", () => {
    const patch = { up: [{ id: "a", x: 5 }], del: ["z"] };
    const { now, later } = splitPatch(patch, []);
    expect(now).toBe(patch);
    expect(later.up).toEqual([]);
  });

  it("queues deferred edits with the newest value winning", () => {
    const first = { up: [{ id: "a", x: 1 }], del: [] };
    const second = { up: [{ id: "a", x: 2 }, { id: "b", x: 3 }], del: ["c"] };
    const merged = mergeDeferred(first, second);
    expect(merged.up.find((u) => u.id === "a")?.x).toBe(2);
    expect(merged.up.map((u) => u.id).sort()).toEqual(["a", "b"]);
    expect(merged.del).toEqual(["c"]);
  });

  it("returns the incoming patch when nothing was pending", () => {
    const incoming = { up: [{ id: "a", x: 1 }], del: [] };
    expect(mergeDeferred(null, incoming)).toBe(incoming);
  });
});

describe("two peers converge", () => {
  type Comp = { id: string; x: number };

  it("ends on the same list after exchanging patches in either order", () => {
    const peerA: Comp[] = [{ id: "a", x: 0 }, { id: "b", x: 0 }];
    const peerB: Comp[] = [{ id: "a", x: 0 }, { id: "b", x: 0 }];

    const fromA = { up: [{ id: "a", x: 10 }], del: [] as string[] };
    const fromB = { up: [{ id: "b", x: 20 }], del: [] as string[] };

    const aAfter = applyPatch(applyPatch(peerA, fromA), fromB);
    const bAfter = applyPatch(applyPatch(peerB, fromB), fromA);

    expect(aAfter).toEqual(bAfter);
    expect(aAfter.find((c) => c.id === "a")?.x).toBe(10);
    expect(aAfter.find((c) => c.id === "b")?.x).toBe(20);
  });

  it("keeps both peers identical when the same id is edited at once", () => {
    const start: Comp[] = [{ id: "a", x: 0 }];
    const first = { up: [{ id: "a", x: 1 }], del: [] as string[] };
    const second = { up: [{ id: "a", x: 2 }], del: [] as string[] };
    // the host serialises the order, so both sides apply first then second
    const one = applyPatch(applyPatch(start, first), second);
    const two = applyPatch(applyPatch([{ id: "a", x: 0 }], first), second);
    expect(one).toEqual(two);
    expect(one[0].x).toBe(2);
  });

  it("handles a delete that races an edit", () => {
    const list: Comp[] = [{ id: "a", x: 0 }, { id: "b", x: 0 }];
    const del = { up: [], del: ["a"] };
    const edit = { up: [{ id: "a", x: 5 }], del: [] as string[] };
    const out = applyPatch(applyPatch(list, del), edit);
    // the edit re-adds the row, which is the last-write-wins rule for patches
    expect(out.find((c) => c.id === "a")?.x).toBe(5);
  });
});
