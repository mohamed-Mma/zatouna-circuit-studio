"use client";

import React, { useEffect, useRef, useState } from "react";
import Icon from "./Icons";
import type Peer from "peerjs";
import type { DataConnection, MediaConnection } from "peerjs";

type Item = { id: string };
type Patch = { up: Item[]; del: string[] };
type Project = { components: Item[]; wires: Item[] };
type Chat = { name: string; text: string };
type Msg =
  | { t: "hello"; name: string }
  | { t: "snapshot"; project: Project }
  | { t: "patch"; c: Patch; w: Patch }
  | { t: "chat"; chat: Chat }
  | { t: "call"; on: boolean }
  | { t: "members"; list: Member[] };

type Member = { id: string; name: string; call: boolean };

function Video({ stream, label, muted, className = "" }: { stream: MediaStream; label: string; muted?: boolean; className?: string }) {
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
      <figcaption className="absolute bottom-1 right-2 text-xs bg-slate-950/70 rounded px-1">{label}</figcaption>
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
  const [members, setMembers] = useState<Member[]>([]);
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<Record<string, MediaStream>>({});
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [mini, setMini] = useState(false);
  const [chat, setChat] = useState<Chat[]>([]);
  const [draft, setDraft] = useState("");
  const [unread, setUnread] = useState(0);

  const peer = useRef<Peer | null>(null);
  const conns = useRef(new Map<DataConnection, string>());
  const isHost = useRef(false);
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

  const joinCall = async (video: boolean) => {
    const p = peer.current;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true, video });
      if (peer.current !== p || stream.current) return s.getTracks().forEach((t) => t.stop());
      stream.current = s;
      setMicOn(true);
      setCamOn(video);
      setError("");
      setLocal(s);
      setMini(false);
      setOpen(false);
      announce(true);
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
    setChat((prev) => [...prev.slice(-199), m]);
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
    const { default: PeerJs } = await import("peerjs");
    const p = host ? new PeerJs(PREFIX + roomCode) : new PeerJs();
    peer.current = p;

    const wire = (conn: DataConnection) => {
      conn.on("data", (data) => receive(data as Msg, conn));
      conn.on("close", () => {
        if (peer.current !== p) return;
        if (!host) return leave("صاحب الروم قفلها أو الاتصال اتقطع.");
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
        className="fixed bottom-4 right-44 z-50 rounded-full bg-cyan-500 text-slate-950 font-bold px-5 py-3 text-sm shadow-xl"
      >
        {status === "on" ? `الروم ${code} (${members.length})` : "اشتغلوا مع بعض"}
        {unread > 0 && !open ? ` · ${unread} جديد` : ""}
      </button>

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
              {!local && (
                <div className="flex gap-2">
                  <button className={primary} onClick={() => joinCall(false)}><Icon name="phone" /> مكالمة صوت</button>
                  <button className={primary} onClick={() => joinCall(true)}><Icon name="video" /> مكالمة فيديو</button>
                </div>
              )}
              {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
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
              {Object.entries(remote).map(([id, s]) => (
                <Video key={id} stream={s} label={members.find((m) => m.id === id)?.name ?? ""} />
              ))}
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
