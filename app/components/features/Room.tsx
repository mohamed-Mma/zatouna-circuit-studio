"use client";

import React, { useEffect, useRef, useState } from "react";
import Icon from "../ui/Icons";
import type Peer from "peerjs";
import type { DataConnection, MediaConnection } from "peerjs";
import QRCode from "qrcode";
import { makeProject, projectStore } from "../../engine/projects";
import type { PlacedComponent, Wire } from "../../data/catalog";
import { applyPatch, describeRole, inviteLink, mergeDeferred, retryDelay, splitPatch, logActivity, nextConnectionState, passwordHash, type ActivityEntry, type ConnectionState, type Role } from "../../engine/collab";

type Item = { id: string };
type Patch = { up: Item[]; del: string[] };
type Project = { components: Item[]; wires: Item[] };
type Chat = { name: string; text: string; at?: number };
type Msg =
  | { t: "hello"; name: string; hash?: string }
  | { t: "role"; peerId: string; role: Role }
  | { t: "deny"; reason: string }
  | { t: "snapshot"; project: Project }
  | { t: "patch"; c: Patch; w: Patch }
  | { t: "chat"; chat: Chat }
  | { t: "cursor"; x: number; y: number; name: string }
  | { t: "media"; mic: boolean; cam: boolean }
  | { t: "call"; on: boolean }
  | { t: "members"; list: Member[] };

type Member = { id: string; name: string; call: boolean };

function Video({ stream, label, muted, micOff, camOff, className = "" }: { stream: MediaStream; label: string; muted?: boolean; micOff?: boolean; camOff?: boolean; className?: string }) {
  return (
    <figure className={`relative overflow-hidden bg-slate-900 ${className}`}>
      <video
        autoPlay
        playsInline
        muted={muted}
        ref={(el) => {
          if (el && el.srcObject !== stream) el.srcObject = stream;
        }}
        className="absolute inset-0 w-full h-full object-cover"
      />
      {stream.getVideoTracks().length === 0 && (
        <div className="absolute inset-0 grid place-items-center">
          <span className="grid place-items-center size-20 max-w-[60%] max-h-[60%] rounded-full bg-slate-700 text-3xl">{label.slice(0, 1)}</span>
        </div>
      )}
      <figcaption className="absolute bottom-1 right-2 text-xs bg-slate-950/70 rounded px-1">{label}{micOff && <span title="مكتوم"> <Icon name="micOff" size={12} /></span>}{camOff && <span title="الكاميرا مقفولة"> <Icon name="videoOff" size={12} /></span>}</figcaption>
    </figure>
  );
}

type Shadow = Map<string, string>;
const toShadow = (list: Item[]): Shadow => new Map(list.map((i) => [i.id, JSON.stringify(i)]));

function diff(shadow: Shadow, list: Item[]): Patch {
  const ids = new Set(list.map((i) => i.id));
  return {
    up: list.filter((i) => shadow.get(i.id) !== JSON.stringify(i)),
    del: [...shadow.keys()].filter((id) => !ids.has(id)),
  };
}

const PREFIX = "zatouna-room-";

export default function Room<C extends Item, W extends Item>({
  components,
  wires,
  setComponents,
  setWires,
  draggingId,
  isValid,
  onRoleChange,
}: {
  components: C[];
  wires: W[];
  setComponents: React.Dispatch<React.SetStateAction<C[]>>;
  setWires: React.Dispatch<React.SetStateAction<W[]>>;
  draggingId: string | null;
  isValid: (component: unknown) => boolean;
  onRoleChange?: (canEdit: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"off" | "connecting" | "on">("off");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<Record<string, MediaStream>>({});
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [mini, setMini] = useState(false);
  const [chat, setChat] = useState<Chat[]>([]);
  const openRef = useRef(false);
  const [draft, setDraft] = useState("");
  const [unread, setUnread] = useState(0);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [roles, setRoles] = useState<Record<string, Role>>({});
  const [conn, setConn] = useState<ConnectionState>("offline");
  const [inviteQr, setInviteQr] = useState<string | null>(null);
  const attempts = useRef(0);
  const deferred = useRef<Patch | null>(null);
  const [cursors, setCursors] = useState<Record<string, { x: number; y: number; name: string; at: number }>>({});
  const [media, setMedia] = useState<Record<string, { mic: boolean; cam: boolean }>>({});
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [micId, setMicId] = useState<string>("");
  const lastCursor = useRef(0);
  const [password, setPassword] = useState("");
  const [myRole, setMyRole] = useState<Role>("editor");
  const passwordRef = useRef("");

  const peer = useRef<Peer | null>(null);
  const conns = useRef(new Map<DataConnection, string>());
  const isHost = useRef(false);
  const [amHost, setAmHost] = useState(false);
  const inCall = useRef(new Set<string>());
  const calls = useRef(new Map<string, MediaConnection>());
  const stream = useRef<MediaStream | null>(null);
  const ready = useRef(false);
  const shadow = useRef<{ c: Shadow; w: Shadow }>({ c: new Map(), w: new Map() });
  const latest = useRef({ components, wires, draggingId, open, name });
  const roster = useRef<Member[]>([]);
  const end = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    latest.current = { components, wires, draggingId, open, name };
  });

  useEffect(() => {
    passwordRef.current = password;
  }, [password]);

  useEffect(() => {
    onRoleChange?.(myRole === "viewer" ? false : true);
  }, [myRole, onRoleChange]);

  const broadcast = (msg: Msg) => conns.current.forEach((_, c) => c.open && c.send(msg));

  // Send only what changed since the last synced state
  useEffect(() => {
    if (!ready.current) return;
    const c = diff(shadow.current.c, components);
    const w = diff(shadow.current.w, wires);
    if (!c.up.length && !c.del.length && !w.up.length && !w.del.length) return;
    shadow.current = { c: toShadow(components), w: toShadow(wires) };
    broadcast({ t: "patch", c, w });
  }, [components, wires]);

  // apply remote edits that arrived while a local drag was in progress
  useEffect(() => {
    if (draggingId) return;
    const pending = deferred.current;
    if (!pending) return;
    deferred.current = null;
    if (pending.up.length === 0 && pending.del.length === 0) return;
    setComponents((prev) => applyPatch(prev as Item[], pending) as C[]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draggingId]);

  // share where my pointer is while the room is live
  useEffect(() => {
    if (status !== "on") return;
    const onMove = (e: PointerEvent) => {
      const now = Date.now();
      if (now - lastCursor.current < 120) return;
      lastCursor.current = now;
      broadcast({ t: "cursor", x: Math.round(e.clientX), y: Math.round(e.clientY), name });
    };
    window.addEventListener("pointermove", onMove);
    const prune = window.setInterval(() => {
      setCursors((prev) => {
        const now = Date.now();
        const next: typeof prev = {};
        let changed = false;
        for (const [id, c] of Object.entries(prev)) {
          if (now - c.at < 5000) next[id] = c;
          else changed = true;
        }
        return changed ? next : prev;
      });
    }, 2000);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.clearInterval(prune);
    };
  }, [status, name]);

  useEffect(() => {
    openRef.current = open;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setUnread(0);
  }, [chat, open]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [chat, open]);

  useEffect(
    () => () => {
      stream.current?.getTracks().forEach((t) => t.stop());
      peer.current?.destroy();
    },
    []
  );

  const track = (call: MediaConnection) => {
    calls.current.set(call.peer, call);
    call.on("stream", (s) => setRemote((r) => ({ ...r, [call.peer]: s })));
    call.on("close", () => {
      calls.current.delete(call.peer);
      setRemote((r) => {
        const next = { ...r };
        delete next[call.peer];
        return next;
      });
    });
  };

  // One call per pair: the smaller peer id dials
  useEffect(() => {
    const p = peer.current;
    calls.current.forEach((call, id) => {
      if (!members.some((m) => m.id === id && m.call)) call.close();
    });
    if (!p || !local) return;
    members.forEach((m) => {
      if (m.call && p.id < m.id && !calls.current.has(m.id)) track(p.call(m.id, local));
    });
  }, [members, local]);

  const stopMedia = () => {
    calls.current.forEach((c) => c.close());
    calls.current.clear();
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setLocal(null);
    setRemote({});
  };

  const announce = (on: boolean) => {
    if (isHost.current) {
      if (on) inCall.current.add(peer.current!.id);
      else inCall.current.delete(peer.current!.id);
      shareMembers();
    } else broadcast({ t: "call", on });
  };

  const listDevices = async () => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices(all.filter((d) => d.kind === "audioinput" || d.kind === "videoinput"));
    } catch {
      setDevices([]);
    }
  };

  const joinCall = async (video: boolean) => {
    const p = peer.current;
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: micId ? { deviceId: { exact: micId } } : true,
        video,
      });
      if (peer.current !== p || stream.current) return s.getTracks().forEach((t) => t.stop());
      stream.current = s;
      setMicOn(true);
      setCamOn(video);
      setError("");
      setLocal(s);
      setMini(false);
      setOpen(false);
      announce(true);
      broadcast({ t: "media", mic: true, cam: video });
    } catch {
      setError("مقدرناش نفتح المايك أو الكاميرا. اسمح بيهم من المتصفح.");
    }
  };

  const endCall = () => {
    stopMedia();
    announce(false);
  };

  const toggle = (kind: "audio" | "video") => {
    const on = kind === "audio" ? !micOn : !camOn;
    stream.current?.getTracks().forEach((t) => {
      if (t.kind === kind) t.enabled = on;
    });
    (kind === "audio" ? setMicOn : setCamOn)(on);
    const nextMic = kind === "audio" ? on : micOn;
    const nextCam = kind === "video" ? on : camOn;
    broadcast({ t: "media", mic: nextMic, cam: nextCam });
  };

  const leave = (message = "") => {
    ready.current = false;
    const p = peer.current;
    peer.current = null;
    conns.current.clear();
    inCall.current.clear();
    roster.current = [];
    stopMedia();
    p?.destroy();
    setStatus("off");
    setMembers([]);
    setError(message);
  };

  const addChat = (m: Chat) => {
    setChat((prev) => [...prev.slice(-199), { ...m, at: m.at ?? Date.now() }]);
    if (!openRef.current) setUnread((n) => n + 1);
    if (!latest.current.open) setUnread((n) => n + 1);
  };

  const shareMembers = () => {
    const entry = (id: string, name: string) => ({ id, name, call: inCall.current.has(id) });
    const list = [
      entry(peer.current!.id, latest.current.name),
      ...[...conns.current].map(([c, n]) => entry(c.peer, n)),
    ];
    roster.current = list;
    setMembers(list);
    broadcast({ t: "members", list });
  };

  const receive = (msg: Msg, from: DataConnection) => {
    if (msg.t === "hello" && isHost.current) {
      const expected = passwordRef.current ? passwordHash(passwordRef.current, code) : null;
      if (expected && msg.hash !== expected) {
        from.send({ t: "deny", reason: "كلمة سر الروم غلط." } satisfies Msg);
        from.close();
        return;
      }
      conns.current.set(from, String(msg.name).slice(0, 20));
      const { components, wires } = latest.current;
      from.send({ t: "snapshot", project: { components, wires } } satisfies Msg);
      const assigned = roles[from.peer] ?? "editor";
      from.send({ t: "role", peerId: from.peer, role: assigned } satisfies Msg);
      shareMembers();
    } else if (msg.t === "snapshot" && !isHost.current) {
      const c = msg.project.components.filter(isValid) as C[];
      const w = msg.project.wires as W[];
      shadow.current = { c: toShadow(c), w: toShadow(w) };
      ready.current = true;
      setComponents(c);
      setWires(w);
      setStatus("on");
    } else if (msg.t === "patch") {
      const c = { up: msg.c.up.filter(isValid), del: msg.c.del };
      // Host relays to everyone, sender included, so all screens end in the same order
      if (isHost.current) broadcast({ ...msg, c });
      c.del.forEach((id) => shadow.current.c.delete(id));
      c.up.forEach((i) => shadow.current.c.set(i.id, JSON.stringify(i)));
      msg.w.del.forEach((id) => shadow.current.w.delete(id));
      msg.w.up.forEach((i) => shadow.current.w.set(i.id, JSON.stringify(i)));
      const locked = latest.current.draggingId ? [latest.current.draggingId] : [];
      const split = splitPatch(c, locked);
      setComponents((prev) => applyPatch(prev as Item[], split.now) as C[]);
      setWires((prev) => applyPatch(prev as Item[], msg.w) as W[]);
      if (split.later.up.length > 0 || split.later.del.length > 0) {
        deferred.current = mergeDeferred(deferred.current, split.later);
      }
    } else if (msg.t === "media") {
      setMedia((prev) => ({ ...prev, [from.peer]: { mic: !!msg.mic, cam: !!msg.cam } }));
    } else if (msg.t === "cursor") {
      const id = from.peer;
      const x = Number(msg.x);
      const y = Number(msg.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      setCursors((prev) => ({ ...prev, [id]: { x, y, name: String(msg.name ?? "زميل"), at: Date.now() } }));
    } else if (msg.t === "chat") {
      const m = { name: String(msg.chat.name), text: String(msg.chat.text).slice(0, 500) };
      if (isHost.current) broadcast({ t: "chat", chat: m });
      addChat(m);
    } else if (msg.t === "role") {
      if (msg.peerId === peer.current?.id) setMyRole(msg.role);
      setRoles((current) => ({ ...current, [msg.peerId]: msg.role }));
    } else if (msg.t === "deny") {
      setError(String(msg.reason ?? "الروم رفض الاتصال."));
      leave(String(msg.reason ?? "الروم رفض الاتصال."));
    } else if (msg.t === "members" && !isHost.current) {
      roster.current = msg.list;
      setMembers(msg.list);
    } else if (msg.t === "call" && isHost.current) {
      if (msg.on) inCall.current.add(from.peer);
      else inCall.current.delete(from.peer);
      shareMembers();
    }
  };

  const start = async (host: boolean) => {
    const roomCode = host
      ? Math.random().toString(36).slice(2, 8).toUpperCase()
      : code.trim().toUpperCase();
    if (!name.trim()) return setError("اكتب اسمك الأول.");
    if (!host && roomCode.length !== 6) return setError("كود الروم 6 حروف أو أرقام.");
    setError("");
    setStatus("connecting");
    setChat([]);
    isHost.current = host;
    setAmHost(host);
    const { default: PeerJs } = await import("peerjs");
    const p = host ? new PeerJs(PREFIX + roomCode) : new PeerJs();
    peer.current = p;

    const wire = (conn: DataConnection) => {
      conn.on("data", (data) => receive(data as Msg, conn));
      conn.on("close", () => {
        if (peer.current !== p) return;
        if (!host) {
          // guest: rejoin with backoff before giving up
          attempts.current += 1;
          setConn((c) => nextConnectionState(c, "close"));
          if (attempts.current > 5) return leave("الاتصال اتقطع ومحاولات إعادة الاتصال خلصت.");
          setStatus("connecting");
          window.setTimeout(() => {
            if (peer.current !== p) return;
            const again = p.connect(PREFIX + roomCode, { reliable: true });
            conns.current.set(again, "host");
            wire(again);
            again.on("open", () => {
              attempts.current = 0;
              again.send({
                t: "hello",
                name: latest.current.name,
                hash: passwordRef.current ? passwordHash(passwordRef.current, roomCode) : undefined,
              } satisfies Msg);
              setConn((c) => nextConnectionState(c, "open"));
              setStatus("on");
            });
          }, retryDelay(attempts.current));
          return;
        }
        conns.current.delete(conn);
        inCall.current.delete(conn.peer);
        shareMembers();
      });
    };

    p.on("call", (call) => {
      if (!roster.current.some((m) => m.id === call.peer)) return call.close();
      call.answer(stream.current ?? undefined);
      track(call);
    });

    p.on("error", (e) => {
      if (peer.current !== p) return;
      // A failed dial to one member must not close the room
      if (e.type === "peer-unavailable" && ready.current) return;
      leave(
        e.type === "peer-unavailable"
          ? "مفيش روم بالكود ده."
          : "الاتصال فشل. اتأكد من النت وجرب تاني."
      );
    });

    p.on("open", () => {
      setCode(roomCode);
      if (host) {
        shadow.current = {
          c: toShadow(latest.current.components),
          w: toShadow(latest.current.wires),
        };
        ready.current = true;
        setMembers([{ id: p.id, name: latest.current.name, call: false }]);
        setStatus("on");
        setConn((c) => nextConnectionState(c, "open"));
      } else {
        const conn = p.connect(PREFIX + roomCode, { reliable: true });
        conns.current.set(conn, "host");
        wire(conn);
        conn.on("open", () => {
          conn.send({ t: "hello", name: latest.current.name, hash: passwordRef.current ? passwordHash(passwordRef.current, roomCode) : undefined } satisfies Msg);
          setConn((c) => nextConnectionState(c, "open"));
        });
      }
    });

    if (host) {
      p.on("connection", (conn) => wire(conn));
    }
  };

  const sendChat = () => {
    const text = draft.trim();
    if (!text) return;
    const m = { name, text };
    broadcast({ t: "chat", chat: m });
    if (isHost.current) addChat(m);
    setActivity((log) => logActivity(log, { peerId: "me", name, kind: "chat", detail: text.slice(0, 40) }));
    setDraft("");
  };

  const input = "w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-slate-100";
  const primary = "rounded-lg bg-cyan-500 text-slate-950 font-bold px-3 py-2 text-sm disabled:opacity-50";

  return (
    <>
      <button
        onClick={() => {
          setOpen((o) => !o);
          setUnread(0);
        }}
        className="fixed bottom-4 right-44 z-50 rounded-full bg-cyan-500 text-slate-950 font-bold px-5 py-3 text-sm shadow-xl"
      >
        {status === "on" ? `الروم ${code} (${members.length})` : "اشتغلوا مع بعض"}
        {unread > 0 && !open ? ` · ${unread} جديد` : ""}
      </button>

      {Object.entries(cursors).map(([id, c]) => (
        <div
          key={id}
          className="pointer-events-none fixed z-50 flex items-center gap-1"
          style={{ left: c.x, top: c.y, transform: "translate(-2px, -2px)" }}
        >
          <span className="block w-2.5 h-2.5 rounded-full bg-fuchsia-400 shadow" />
          <span className="rounded bg-fuchsia-500 px-1 text-[9px] font-bold text-white whitespace-nowrap">{c.name}</span>
        </div>
      ))}

      {open && (
        <section
          onKeyDown={(e) => e.stopPropagation()}
          className="fixed top-4 bottom-20 left-4 z-50 w-96 max-w-[calc(100vw-2rem)] overflow-y-auto flex flex-col gap-3 rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 p-4 shadow-2xl select-text"
        >
          {status !== "on" ? (
            <>
              <input className={input} placeholder="اسمك" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} />
              <button className={primary} disabled={status === "connecting"} onClick={() => start(true)}>
                افتح روم بالمشروع الحالي
              </button>
              <input className={input} dir="ltr" placeholder="ABC123" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
              <button className={primary} disabled={status === "connecting"} onClick={() => start(false)}>
                ادخل الروم
              </button>
              <p className="text-xs text-slate-400">الدخول لروم بيستبدل المشروع اللي قدامك بمشروع الروم.</p>
              {status === "connecting" && (
                <button className="text-xs underline" onClick={() => leave()}>جاري الاتصال… إلغاء</button>
              )}
              {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs">
                <button className="underline" onClick={() => navigator.clipboard?.writeText(code)}>
                  انسخ الكود {code}
                </button>
                <button className="text-rose-400" onClick={() => leave()}>اخرج</button>
              </div>
              <p className="text-xs text-slate-400">{members.map((m) => m.name).join("، ")}</p>

              <div className="rounded-lg border border-slate-700 bg-slate-950 p-2 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="opacity-60">حالة الاتصال</span>
                  <span className={conn === "connected" ? "text-emerald-400" : conn === "error" ? "text-rose-400" : "text-amber-400"}>
                    {conn === "connected" ? "متصل" : conn === "connecting" ? "بيتصل" : conn === "reconnecting" ? "بيعيد الاتصال" : conn === "error" ? "خطأ" : "أوفلاين"}
                  </span>
                </div>
                {amHost && (
                  <input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="كلمة سر الروم (اختياري)"
                    className="w-full rounded bg-slate-900 border border-slate-700 px-2 py-1 text-[10px]"
                  />
                )}
                <div className="flex justify-between">
                  <span className="opacity-60">دورك</span>
                  <span>{describeRole(roles["me"] ?? (amHost ? "host" : "editor"))}</span>
                </div>
                {code && (
                  <button
                    className="w-full rounded bg-slate-800 px-2 py-1 font-bold"

                    onClick={() => {
                      const link = inviteLink(code, location.origin, location.pathname);
                      navigator.clipboard?.writeText(link);
                      setActivity((log) => logActivity(log, { peerId: "me", name, kind: "join", detail: "نسخ دعوة" }));
                    }}
                  >
                    نسخ رابط الدعوة
                  </button>
                )}
                {code && (
                  <button
                    className="w-full rounded bg-slate-800 px-2 py-1 font-bold"
                    onClick={() => {
                      const link = inviteLink(code, location.origin, location.pathname);
                      QRCode.toDataURL(link, { errorCorrectionLevel: "M", margin: 1, width: 320 })
                        .then(setInviteQr)
                        .catch(() => setInviteQr(null));
                    }}
                  >
                    كود QR للدعوة
                  </button>
                )}
                {status === "on" && (
                  <button
                    className="w-full rounded bg-emerald-600 px-2 py-1 font-bold"
                    onClick={async () => {
                      const project = makeProject(
                        `روم ${code}`,
                        latest.current.components as unknown as PlacedComponent[],
                        latest.current.wires as unknown as Wire[],
                        "رومات مشتركة"
                      );
                      await projectStore.save(project);
                      setActivity((log) =>
                        logActivity(log, { peerId: "me", name, kind: "join", detail: `حفظ مشترك: ${project.title}` })
                      );
                    }}
                  >
                    حفظ المشروع المشترك
                  </button>
                )}
                {inviteQr && (
                  <div className="flex flex-col items-center gap-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={inviteQr} alt="دعوة الروم" width={132} height={132} className="rounded-lg bg-white p-1" />
                    <span className="text-[10px] opacity-60">امسح الكود للدخول</span>
                  </div>
                )}
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between">
                    <span className="truncate">{m.name}</span>
                    <select
                      value={roles[m.id] ?? "editor"}
                      onChange={(e) => {
                        const role = e.target.value as Role;
                        setRoles((r) => ({ ...r, [m.id]: role }));
                        const conn = [...conns.current.entries()].find(([c]) => c.peer === m.id)?.[0];
                        conn?.send({ t: "role", peerId: m.id, role } satisfies Msg);
                        setActivity((log) => logActivity(log, { peerId: "me", name, kind: "role", detail: `${m.name}: ${describeRole(role)}` }));
                      }}
                      disabled={!amHost}
                      className="bg-slate-900 border border-slate-700 rounded px-1 text-[10px]"
                    >
                      <option value="host">مضيف</option>
                      <option value="editor">محرر</option>
                      <option value="viewer">مشاهد</option>
                    </select>
                  </div>
                ))}
              </div>

              {activity.length > 0 && (
                <div className="rounded-lg border border-slate-700 bg-slate-950 p-2 text-[10px] space-y-0.5 max-h-20 overflow-y-auto">
                  <div className="font-bold text-cyan-400">سجل النشاط</div>
                  {activity.slice(-6).map((entry) => (
                    <div key={entry.id} className="flex justify-between gap-2">
                      <span className="truncate">{entry.name}: {entry.detail}</span>
                      <span className="opacity-50">{new Date(entry.at).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                  ))}
                </div>
              )}
              {!local && (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <button className={primary} onClick={() => joinCall(false)}><Icon name="phone" /> مكالمة صوت</button>
                    <button className={primary} onClick={() => joinCall(true)}><Icon name="video" /> مكالمة فيديو</button>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      className="rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 font-bold"
                      onClick={listDevices}
                    >
                      اختيار المايك
                    </button>
                    <select
                      value={micId}
                      onChange={(e) => setMicId(e.target.value)}
                      className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-2 py-1"
                    >
                      <option value="">الافتراضي</option>
                      {devices
                        .filter((d) => d.kind === "audioinput")
                        .map((d, i) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label || `مايك ${i + 1}`}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              )}
              {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
              <div className="flex-1 min-h-32 overflow-y-auto space-y-1 text-sm">
                {chat.length === 0 && <p className="text-slate-500 text-xs">ابعت أول رسالة.</p>}
                {chat.map((m, i) => (
                  <p key={i} className="break-words">
                    <span className="text-[9px] opacity-50 me-1">
                      {m.at ? new Date(m.at).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) : ""}
                    </span>
                    <b className="text-cyan-400">{m.name}: </b>
                    {m.text}
                  </p>
                ))}
                <div ref={end} />
              </div>
              <div className="flex gap-2">
                <input
                  className={input}
                  placeholder="رسالتك"
                  maxLength={500}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Enter") sendChat();
                  }}
                />
                <button className={primary} onClick={sendChat}>ابعت</button>
              </div>
            </>
          )}
        </section>
      )}

      {!local && status === "on" && members.some((m) => m.call) && (
        <div className="fixed top-20 inset-x-0 mx-auto w-fit z-[55] flex items-center gap-3 rounded-full bg-emerald-600 text-white pr-4 pl-2 py-2 text-sm shadow-xl">
          مكالمة شغالة
          <button className="flex items-center gap-1 rounded-full bg-white text-emerald-700 font-bold px-3 py-1" onClick={() => joinCall(false)}>
            <Icon name="phone" size={14} /> صوت
          </button>
          <button className="flex items-center gap-1 rounded-full bg-white text-emerald-700 font-bold px-3 py-1" onClick={() => joinCall(true)}>
            <Icon name="video" size={14} /> فيديو
          </button>
        </div>
      )}

      {local && (
        <div
          role="dialog"
          aria-label="المكالمة"
          className={`fixed z-[60] flex flex-col bg-slate-950 text-slate-100 ${mini ? "top-20 left-4 w-44 h-60 rounded-2xl overflow-hidden shadow-2xl border border-slate-700" : "inset-0"}`}
        >
          <div className="relative flex-1 min-h-0">
            <div className={`grid h-full gap-1 ${Object.keys(remote).length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
              {Object.entries(remote).map(([id, s]) => {
                const peerMedia = media[id];
                const label = members.find((m) => m.id === id)?.name ?? "";
                return <Video key={id} stream={s} label={label} micOff={peerMedia && !peerMedia.mic} camOff={peerMedia && !peerMedia.cam} />;
              })}
              {Object.keys(remote).length === 0 && <p className="place-self-center text-sm text-slate-400">في انتظار الباقيين…</p>}
            </div>
            <Video
              stream={local}
              label="أنت"
              muted
              className={`absolute! rounded-xl border border-slate-600 shadow-xl ${mini ? "bottom-1 left-1 w-14 h-20" : "top-4 left-4 w-28 h-40 sm:w-44 sm:h-60"}`}
            />
          </div>
          <div className={`flex justify-center ${mini ? "gap-2 p-2" : "gap-4 p-5"}`}>
            {/* eslint-disable-next-line react-hooks/refs */}
            {[
              { label: mini ? "تكبير" : "تصغير", icon: mini ? ("expand" as const) : ("minimize" as const), run: () => setMini(!mini), show: true },
              { label: "المايك", icon: micOn ? ("mic" as const) : ("micOff" as const), run: () => toggle("audio"), show: !mini },
              { label: "الكاميرا", icon: camOn ? ("video" as const) : ("videoOff" as const), run: () => toggle("video"), show: !mini && local.getVideoTracks().length > 0 },
              { label: "إنهاء المكالمة", icon: "hangup" as const, run: endCall, show: true },
            ]
              .filter((b) => b.show)
              .map((b) => (
                <button
                  key={b.label}
                  aria-label={b.label}
                  title={b.label}
                  onClick={b.run}
                  className={`grid place-items-center rounded-full text-white ${mini ? "size-10" : "size-14"} ${b.icon === "hangup" ? "bg-red-600" : "bg-slate-700"}`}
                >
                  <Icon name={b.icon} size={mini ? 18 : 24} />
                </button>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
