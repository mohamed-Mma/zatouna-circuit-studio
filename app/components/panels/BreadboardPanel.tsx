"use client";

// ==========================================
// Breadboard — البريدة
// Plug parts into holes, run jumpers between holes, see the rails.
// ==========================================

import { useMemo, useState } from "react";
import type { PlacedComponent } from "../../data/catalog";
import { COMPONENT_CATALOG } from "../../data/catalog";
import {
  autoPlace,
  boardHoles,
  freeHoles,
  holePosition,
  type BoardKind,
} from "../../engine/breadboard";
import type { BoardWiring } from "../../engine/netlist";

type Props = {
  components: PlacedComponent[];
  wiring: BoardWiring;
  selectedComp: PlacedComponent | null;
  dark: boolean;
  onChange: (wiring: BoardWiring) => void;
  onClose: () => void;
};

const SCALE = 6;


export default function BreadboardPanel({ components, wiring, selectedComp, dark, onChange, onClose }: Props) {
  const kind: BoardKind = wiring.kind;
  const [picked, setPicked] = useState<string[]>([]);
  const [status, setStatus] = useState("");

  const holes = useMemo(() => boardHoles(kind), [kind]);
  const positions = useMemo(() => holes.map((h) => ({ hole: h, pos: holePosition(h) })), [holes]);
  const minX = Math.min(...positions.map((p) => p.pos.x));
  const maxX = Math.max(...positions.map((p) => p.pos.x));
  const minY = Math.min(...positions.map((p) => p.pos.y));
  const maxY = Math.max(...positions.map((p) => p.pos.y));
  const w = (maxX - minX + 6) * SCALE;
  const h = (maxY - minY + 6) * SCALE;
  const px = (p: { x: number; y: number }) => ({ x: (p.x - minX + 3) * SCALE, y: (p.y - minY + 3) * SCALE });

  const placementAt = new Map(wiring.placements.map((p) => [p.holeId, p]));

  const plugSelected = () => {
    if (!selectedComp) {
      setStatus("اختار قطعة من اللوحة الأول");
      return;
    }
    const spec = COMPONENT_CATALOG[selectedComp.kind];
    const dims = { w: spec.width, h: spec.height };
    const offsets = spec.pins.map((pin) => ({
      pinId: pin.id,
      dx: (pin.x - dims.w / 2) * 0.6,
      dy: (pin.y - dims.h / 2) * 0.6,
    }));
    const placed = autoPlace(kind, selectedComp, offsets, wiring.placements.map((p) => p.holeId));
    if (placed.length === 0) {
      setStatus("مفيش فتحات فاضية كفاية");
      return;
    }
    onChange({
      ...wiring,
      placements: [...wiring.placements.filter((p) => p.compId !== selectedComp.id), ...placed],
    });
    setStatus(`اتثبتت «${COMPONENT_CATALOG[selectedComp.kind].nameAr}» في ${placed.length} فتحة`);
  };

  const unplug = (compId: string) => {
    onChange({ ...wiring, placements: wiring.placements.filter((p) => p.compId !== compId) });
    setStatus("اتشالت القطعة من البريدة");
  };

  const toggleHole = (holeId: string) => {
    setPicked((prev) => (prev.includes(holeId) ? prev.filter((x) => x !== holeId) : [...prev, holeId].slice(-2)));
  };

  const addJumper = () => {
    if (picked.length !== 2) {
      setStatus("اختار فتحتين لعمل وصلة");
      return;
    }
    const jumpers = [...(wiring.jumpers ?? []), { id: `J${(wiring.jumpers?.length ?? 0) + 1}`, fromHole: picked[0], toHole: picked[1] }];
    onChange({ ...wiring, jumpers });
    setPicked([]);
    setStatus(`اتضافت وصلة بين ${jumpers[jumpers.length - 1].fromHole} و${jumpers[jumpers.length - 1].toHole}`);
  };

  const placedComps = Array.from(new Set(wiring.placements.map((p) => p.compId)));
  const free = freeHoles(kind, wiring.placements).length;

  return (
    <div className={`absolute inset-0 z-50 flex flex-col ${dark ? "bg-slate-950/95 text-slate-100" : "bg-white/95 text-slate-800"}`}>
      <div className={`flex flex-wrap items-center gap-2 px-3 py-2 border-b ${dark ? "border-slate-800" : "border-slate-200"}`}>
        <span className="text-sm font-bold">البريدة</span>
        <span className={`text-[11px] ${dark ? "text-slate-400" : "text-slate-500"}`}>
          {kind === "breadboard_830" ? "830 نقطة" : "400 نقطة"} · {free} فتحة فاضية · {wiring.placements.length} طرف مركّب ·{" "}
          {wiring.jumpers?.length ?? 0} وصلة
        </span>
        <div className="flex-1" />
        <button onClick={plugSelected} className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cyan-600 text-white border border-cyan-500">
          ثبّت القطعة المحددة
        </button>
        <button onClick={addJumper} className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-600 text-white border border-amber-500">
          وصلة بين الفتحتين
        </button>
        <button onClick={onClose} className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-600 text-white border border-rose-500">
          إغلاق
        </button>
      </div>

      <div className="flex-1 overflow-auto p-4 flex items-start gap-4 justify-center">
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="rounded-xl" style={{ background: dark ? "#0f172a" : "#f1f5f9" }}>
          {positions.map(({ hole, pos }) => {
            const p = px(pos);
            const isRail = hole.kind === "rail";
            const fill = isRail ? (hole.rail === "plus" ? "#ef4444" : "#3b82f6") : dark ? "#334155" : "#cbd5e1";
            const isPicked = picked.includes(hole.id);
            const occupied = placementAt.has(hole.id);
            return (
              <g key={hole.id} onClick={() => toggleHole(hole.id)} style={{ cursor: "pointer" }}>
                <rect
                  x={p.x - 3}
                  y={p.y - 3}
                  width={6}
                  height={6}
                  rx={1.4}
                  fill={isPicked ? "#22d3ee" : fill}
                  stroke={occupied ? "#f59e0b" : "none"}
                  strokeWidth={occupied ? 1.4 : 0}
                />
              </g>
            );
          })}
          {(wiring.jumpers ?? []).map((j) => {
            const a = positions.find((p) => p.hole.id === j.fromHole);
            const b = positions.find((p) => p.hole.id === j.toHole);
            if (!a || !b) return null;
            const pa = px(a.pos);
            const pb = px(b.pos);
            return (
              <line key={j.id} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="#f59e0b" strokeWidth={1.8} opacity={0.85} />
            );
          })}
        </svg>

        <div className={`w-64 shrink-0 space-y-2 text-[11px] ${dark ? "text-slate-300" : "text-slate-600"}`}>
          <div className="font-bold">القطع المركّبة</div>
          {placedComps.length === 0 && <div className="opacity-60">مافيش قطع على البريدة.</div>}
          {placedComps.map((compId) => {
            const comp = components.find((c) => c.id === compId);
            const spec = comp ? COMPONENT_CATALOG[comp.kind] : null;
            const count = wiring.placements.filter((p) => p.compId === compId).length;
            return (
              <div key={compId} className="flex items-center justify-between gap-2">
                <span className="truncate">{spec?.nameAr ?? compId} · {count} طرف</span>
                <button onClick={() => unplug(compId)} className="px-1.5 py-0.5 rounded bg-slate-600 text-white">
                  خلع
                </button>
              </div>
            );
          })}

          <div className="pt-2 space-y-1">
            <div className="font-bold">إزاي بيشتغل</div>
            <p className="leading-relaxed opacity-80">
              الفتحات في نفس العمود متوصلة كهربائياً، وده اللي المحاكاة بتقراه: طرفين في نفس العمود بيبقوا نفس الشبكة من غير سلك.
              الوصلة بين فتحتين بتوصل عمودين. الشرائط الحمراء والزرقاء هي خطوط الطاقة.
            </p>
          </div>

          <div className="pt-2">
            <div className="font-bold">المختار</div>
            <div className="opacity-70">{picked.length ? picked.join(" → ") : "اختار فتحتين للوصلة"}</div>
          </div>

          {status && <div className="text-emerald-500">{status}</div>}
        </div>
      </div>
    </div>
  );
}
