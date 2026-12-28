"use client";

import React, { useEffect, useRef, useState } from "react";
import type Peer from "peerjs";
import type { DataConnection } from "peerjs";

type Item = { id: string };
type Patch = { up: Item[]; del: string[] };
type Project = { components: Item[]; wires: Item[] };
type Chat = { name: string; text: string };
type Msg =
  | { t: "hello"; name: string }
  | { t: "snapshot"; project: Project }
  | { t: "patch"; c: Patch; w: Patch }
  | { t: "chat"; chat: Chat }
  | { t: "members"; names: string[] };

type Shadow = Map<string, string>;
const toShadow = (list: Item[]): Shadow => new Map(list.map((i) => [i.id, JSON.stringify(i)]));

function diff(shadow: Shadow, list: Item[]): Patch {
  const ids = new Set(list.map((i) => i.id));
  return {
    up: list.filter((i) => shadow.get(i.id) !== JSON.stringify(i)),
    del: [...shadow.keys()].filter((id) => !ids.has(id)),
  };
}

function apply<T extends Item>(list: T[], p: Patch, skip?: string | null): T[] {
  const map = new Map(list.map((i) => [i.id, i]));
  p.del.forEach((id) => map.delete(id));
  p.up.forEach((i) => {
    if (i.id !== skip) map.set(i.id, i as T);
  });
  return [...map.values()];
}

const PREFIX = "zatouna-room-";

export default function Room<C extends Item, W extends Item>({
  components,
  wires,
  setComponents,
  setWires,
  draggingId,
  isValid,
}: {
  components: C[];
  wires: W[];
  setComponents: React.Dispatch<React.SetStateAction<C[]>>;
  setWires: React.Dispatch<React.SetStateAction<W[]>>;
  draggingId: string | null;
  isValid: (component: unknown) => boolean;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"off" | "connecting" | "on">("off");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [members, setMembers] = useState<string[]>([]);
  const [chat, setChat] = useState<Chat[]>([]);
  const [draft, setDraft] = useState("");
  const [unread, setUnread] = useState(0);

  const peer = useRef<Peer | null>(null);
  const conns = useRef(new Map<DataConnection, string>());
  const isHost = useRef(false);
  const ready = useRef(false);
  const shadow = useRef<{ c: Shadow; w: Shadow }>({ c: new Map(), w: new Map() });
  const latest = useRef({ components, wires, draggingId, open, name });
  const end = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    latest.current = { components, wires, draggingId, open, name };
  });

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

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [chat, open]);

  useEffect(() => () => peer.current?.destroy(), []);

  const leave = (message = "") => {
    ready.current = false;
    const p = peer.current;
    peer.current = null;
    conns.current.clear();
    p?.destroy();
    setStatus("off");
    setMembers([]);
    setError(message);
  };

  const addChat = (m: Chat) => {
    setChat((prev) => [...prev.slice(-199), m]);
    if (!latest.current.open) setUnread((n) => n + 1);
  };

  const shareMembers = () => {
    const names = [latest.current.name, ...conns.current.values()];
    setMembers(names);
    broadcast({ t: "members", names });
  };

  const receive = (msg: Msg, from: DataConnection) => {
    if (msg.t === "hello" && isHost.current) {
      conns.current.set(from, String(msg.name).slice(0, 20));
      const { components, wires } = latest.current;
      from.send({ t: "snapshot", project: { components, wires } } satisfies Msg);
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
      setComponents((prev) => apply(prev, c, latest.current.draggingId));
      setWires((prev) => apply(prev, msg.w));
    } else if (msg.t === "chat") {
      const m = { name: String(msg.chat.name), text: String(msg.chat.text).slice(0, 500) };
      if (isHost.current) broadcast({ t: "chat", chat: m });
      addChat(m);
    } else if (msg.t === "members" && !isHost.current) {
      setMembers(msg.names);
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
    const { default: PeerJs } = await import("peerjs");
    const p = host ? new PeerJs(PREFIX + roomCode) : new PeerJs();
    peer.current = p;

    const wire = (conn: DataConnection) => {
      conn.on("data", (data) => receive(data as Msg, conn));
      conn.on("close", () => {
        if (peer.current !== p) return;
        if (!host) return leave("صاحب الروم قفلها أو الاتصال اتقطع.");
        conns.current.delete(conn);
        shareMembers();
      });
    };

    p.on("error", (e) => {
      if (peer.current !== p) return;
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
        setMembers([latest.current.name]);
        setStatus("on");
      } else {
        const conn = p.connect(PREFIX + roomCode, { reliable: true });
        conns.current.set(conn, "host");
        wire(conn);
        conn.on("open", () => conn.send({ t: "hello", name: latest.current.name } satisfies Msg));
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
        className="fixed bottom-4 left-4 z-50 rounded-full bg-cyan-500 text-slate-950 font-bold px-5 py-3 text-sm shadow-xl"
      >
        {status === "on" ? `الروم ${code} (${members.length})` : "اشتغلوا مع بعض"}
        {unread > 0 && !open ? ` · ${unread} جديد` : ""}
      </button>

      {open && (
        <section
          onKeyDown={(e) => e.stopPropagation()}
          className="fixed bottom-20 left-4 z-50 w-80 max-w-[calc(100vw-2rem)] max-h-[70vh] flex flex-col gap-3 rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 p-4 shadow-2xl select-text"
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
              <p className="text-xs text-slate-400">{members.join("، ")}</p>
              <div className="flex-1 min-h-32 overflow-y-auto space-y-1 text-sm">
                {chat.length === 0 && <p className="text-slate-500 text-xs">ابعت أول رسالة.</p>}
                {chat.map((m, i) => (
                  <p key={i} className="break-words">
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
    </>
  );
}
